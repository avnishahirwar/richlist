import { json, sameOrigin, getSessionUser } from "../../_lib/auth.js";
import { createPasswordCredential } from "../../_lib/local_auth.js";
import { isSmtpConfigured } from "../../_lib/email.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (env.LOCAL_EMAIL_AUTH_ENABLED !== "true" || !isSmtpConfigured(env)) {
    return json({ error: "Email/password registration is not enabled yet." }, 503);
  }
  if (!env.RICHDB) return json({ error: "Account storage is unavailable." }, 503);

  // Password creation is permitted only after the same account has been verified and signed in by email OTP.
  const sessionUser = await getSessionUser(request, env);
  if (!sessionUser || sessionUser.auth_provider !== "email_otp") {
    return json({ error: "Verify your email with a one-time code before creating a password." }, 403);
  }

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > 4096) return json({ error: "Request is too large." }, 413);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (email !== String(sessionUser.email || "").toLowerCase()) {
    return json({ error: "The verified email does not match this signed-in account." }, 403);
  }
  if (password.length < 12 || password.length > 128) {
    return json({ error: "Use a password between 12 and 128 characters." }, 400);
  }

  const existing = await env.RICHDB.prepare(
    "SELECT user_id FROM password_credentials WHERE user_id = ? LIMIT 1"
  ).bind(sessionUser.id).first();
  if (existing) return json({ error: "A password is already configured for this account. Use sign-in or password recovery." }, 409);

  try {
    const now = Math.floor(Date.now() / 1000);
    const credential = await createPasswordCredential(password);
    await env.RICHDB.batch([
      env.RICHDB.prepare(
        "INSERT INTO password_credentials (user_id, password_salt, password_hash, password_iterations, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
      ).bind(sessionUser.id, credential.passwordSalt, credential.passwordHash, credential.passwordIterations, now, now),
      env.RICHDB.prepare("UPDATE users SET auth_provider = 'email_password' WHERE id = ?").bind(sessionUser.id)
    ]);
    return json({ ok: true, notice: "A password has been added to your verified RICHLIST account." });
  } catch {
    return json({ error: "A password could not be created. Please try again." }, 500);
  }
}
