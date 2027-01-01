import { json, sameOrigin, createSession } from "../../../_lib/auth.js";
import { createPasswordCredential, consumeAuthRateLimit } from "../../../_lib/local_auth.js";
import { isSmtpConfigured, isOtpRecipientAllowed, hmacSha256Hex, constantTimeEqual } from "../../../_lib/email.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (env.EMAIL_OTP_ENABLED !== "true" || !isSmtpConfigured(env)) {
    return json({ error: "Email sign-in is not enabled yet." }, 503);
  }
  if (!env.RICHDB) return json({ error: "Account storage is unavailable." }, 503);

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > 4096) return json({ error: "Request is too large." }, 413);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const code = typeof body.code === "string" ? body.code.trim() : "";
  const fullName = typeof body.fullName === "string" ? body.fullName.trim().slice(0, 120) : "";
  const requestedPassword = env.LOCAL_EMAIL_AUTH_ENABLED === "true" && typeof body.password === "string" ? body.password : "";
  if (email.length > 254 || !EMAIL_RE.test(email) || !/^\d{8}$/.test(code)) {
    return json({ error: "Enter the email address and the 8-digit code." }, 400);
  }
  if (requestedPassword && (requestedPassword.length < 12 || requestedPassword.length > 128)) {
    return json({ error: "To add a password, use 12 to 128 characters. Leave it blank for OTP-only sign-in." }, 400);
  }

  const now = Math.floor(Date.now() / 1000);
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const emailAllowed = await consumeAuthRateLimit(env.RICHDB, "email_otp_verify_email", email, 12, 3600, now);
  const ipAllowed = await consumeAuthRateLimit(env.RICHDB, "email_otp_verify_ip", ip, 30, 3600, now);
  if (!emailAllowed || !ipAllowed) {
    return json({ error: "Too many code attempts. Please wait before trying again." }, 429);
  }

  const token = await env.RICHDB.prepare(
    "SELECT id, token_hash, attempts FROM auth_email_tokens WHERE email = ? COLLATE NOCASE AND purpose = 'email_otp' AND used_at IS NULL AND expires_at > ? ORDER BY created_at DESC LIMIT 1"
  ).bind(email, now).first();
  if (!token || Number(token.attempts || 0) >= 5) {
    return json({ error: "The code is invalid or has expired. Request a new code." }, 401);
  }

  await env.RICHDB.prepare(
    "UPDATE auth_email_tokens SET attempts = attempts + 1 WHERE id = ? AND used_at IS NULL AND attempts < 5"
  ).bind(token.id).run();
  const actualHash = await hmacSha256Hex(env.SMTP_PASSWORD, token.id + ":" + email + ":" + code);
  if (!constantTimeEqual(actualHash, token.token_hash)) {
    return json({ error: "The code is incorrect. Check the code or request a new one." }, 401);
  }

  const used = await env.RICHDB.prepare(
    "UPDATE auth_email_tokens SET used_at = ? WHERE id = ? AND used_at IS NULL AND expires_at > ?"
  ).bind(now, token.id, now).run();
  if (Number(used?.meta?.changes || 0) !== 1) {
    return json({ error: "This code has already been used. Request a new code." }, 409);
  }

  let user = await env.RICHDB.prepare(
    "SELECT id, email, full_name, avatar_url, auth_provider FROM users WHERE email = ? COLLATE NOCASE LIMIT 1"
  ).bind(email).first();

  try {
    if (!user) {
      const id = crypto.randomUUID();
      const provider = requestedPassword ? "email_password" : "email_otp";
      await env.RICHDB.prepare(
        "INSERT INTO users (id, google_sub, email, full_name, avatar_url, created_at, auth_provider) VALUES (?, ?, ?, ?, '', ?, ?)"
      ).bind(id, "email_otp:" + id, email, fullName, now, provider).run();
      if (requestedPassword) {
        const credential = await createPasswordCredential(requestedPassword);
        await env.RICHDB.prepare(
          "INSERT INTO password_credentials (user_id, password_salt, password_hash, password_iterations, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
        ).bind(id, credential.passwordSalt, credential.passwordHash, credential.passwordIterations, now, now).run();
      }
      user = { id, email, full_name: fullName, avatar_url: "", auth_provider: provider };
    } else if (requestedPassword && user.auth_provider === "email_otp") {
      const existingCredential = await env.RICHDB.prepare(
        "SELECT user_id FROM password_credentials WHERE user_id = ? LIMIT 1"
      ).bind(user.id).first();
      if (!existingCredential) {
        const credential = await createPasswordCredential(requestedPassword);
        await env.RICHDB.batch([
          env.RICHDB.prepare(
            "INSERT INTO password_credentials (user_id, password_salt, password_hash, password_iterations, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
          ).bind(user.id, credential.passwordSalt, credential.passwordHash, credential.passwordIterations, now, now),
          env.RICHDB.prepare("UPDATE users SET auth_provider = 'email_password' WHERE id = ?").bind(user.id)
        ]);
        user.auth_provider = "email_password";
      }
    }

    await env.RICHDB.prepare(
      "UPDATE auth_email_tokens SET user_id = ? WHERE id = ?"
    ).bind(user.id, token.id).run();
    const session = await createSession(env.RICHDB, user.id);
    return json({
      ok: true,
      user: { email: user.email, name: user.full_name, provider: user.auth_provider || "email_otp" }
    }, 200, { "set-cookie": session.cookie });
  } catch {
    return json({ error: "Your account could not be created or signed in. Please try again." }, 500);
  }
}
