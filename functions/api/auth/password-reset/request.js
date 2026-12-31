import { json, sameOrigin, sha256Hex } from "../../../_lib/auth.js";
import { consumeAuthRateLimit } from "../../../_lib/local_auth.js";
import { isSmtpConfigured, sendSmtpEmail } from "../../../_lib/email.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (env.LOCAL_EMAIL_AUTH_ENABLED !== "true" || env.PASSWORD_RESET_ENABLED !== "true" || !isSmtpConfigured(env)) {
    return json({ error: "Password recovery is not enabled yet." }, 503);
  }
  if (!env.RICHDB) return json({ error: "Account storage is unavailable." }, 503);

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > 2048) return json({ error: "Request is too large." }, 413);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !EMAIL_RE.test(email)) return json({ error: "Enter a valid email address." }, 400);

  const now = Math.floor(Date.now() / 1000);
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const emailAllowed = await consumeAuthRateLimit(env.RICHDB, "password_reset_email", email, 3, 3600, now);
  const ipAllowed = await consumeAuthRateLimit(env.RICHDB, "password_reset_ip", ip, 10, 3600, now);
  if (!emailAllowed || !ipAllowed) {
    return json({ error: "Too many recovery requests. Please wait and try again." }, 429);
  }

  // Return the same result whether or not an account exists to avoid email enumeration.
  const user = await env.RICHDB.prepare(
    "SELECT u.id, u.email FROM users u JOIN password_credentials p ON p.user_id = u.id WHERE u.email = ? COLLATE NOCASE AND u.auth_provider = 'email_password' LIMIT 1"
  ).bind(email).first();
  if (user) {
    const token = randomToken();
    const tokenHash = await sha256Hex(token);
    const id = crypto.randomUUID();
    const expiresAt = now + 30 * 60;
    await env.RICHDB.prepare(
      "DELETE FROM auth_email_tokens WHERE expires_at <= ? OR (user_id = ? AND purpose = 'password_reset' AND used_at IS NULL)"
    ).bind(now, user.id).run();
    await env.RICHDB.prepare(
      "INSERT INTO auth_email_tokens (id, user_id, email, purpose, token_hash, attempts, created_at, expires_at) VALUES (?, ?, ?, 'password_reset', ?, 0, ?, ?)"
    ).bind(id, user.id, user.email, tokenHash, now, expiresAt).run();

    const resetUrl = new URL("/reset-password.html?token=" + encodeURIComponent(token), request.url).toString();
    try {
      await sendSmtpEmail(env, {
        to: user.email,
        subject: "Reset your RICHLIST password",
        text: [
          "A password reset was requested for your RICHLIST account.",
          "",
          "Use this one-time link within 30 minutes:",
          resetUrl,
          "",
          "If you did not request this change, ignore this email. Your password will not change.",
          "Do not share this link with anyone."
        ].join("\n")
      });
    } catch {
      await env.RICHDB.prepare("DELETE FROM auth_email_tokens WHERE id = ?").bind(id).run();
      // Keep the response identical for known and unknown addresses.
    }
  }

  return json({ ok: true, message: "If an email/password account exists for this address, a recovery link has been sent." });
}
