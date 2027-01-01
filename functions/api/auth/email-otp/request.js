import { json, sameOrigin } from "../../../_lib/auth.js";
import { consumeAuthRateLimit } from "../../../_lib/local_auth.js";
import { isSmtpConfigured, isOtpRecipientAllowed, hmacSha256Hex, sendSmtpEmail } from "../../../_lib/email.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function createOtp() {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return String(10000000 + (values[0] % 90000000));
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (env.EMAIL_OTP_ENABLED !== "true" || !isSmtpConfigured(env)) {
    return json({ error: "Email sign-in is not enabled yet." }, 503);
  }
  if (!env.RICHDB) return json({ error: "Account storage is unavailable." }, 503);

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > 2048) return json({ error: "Request is too large." }, 413);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return json({ error: "Enter a valid email address." }, 400);
  }
  if (!isOtpRecipientAllowed(env, email)) {
    return json({ error: "Email verification is temporarily limited to the configured test mailbox." }, 403);
  }
  const account = await env.RICHDB.prepare(
    "SELECT id FROM users WHERE email = ? COLLATE NOCASE LIMIT 1"
  ).bind(email).first();
  if (!account) {
    return json({ error: "Complete the ₹28/month Premium subscription first. A RICHLIST Account is created only after the first payment is verified." }, 402);
  }

  const now = Math.floor(Date.now() / 1000);
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const emailAllowed = await consumeAuthRateLimit(env.RICHDB, "email_otp_email", email, 3, 3600, now);
  const ipAllowed = await consumeAuthRateLimit(env.RICHDB, "email_otp_ip", ip, 10, 3600, now);
  if (!emailAllowed || !ipAllowed) {
    return json({ error: "Too many email-code requests. Please wait and try again." }, 429);
  }

  const id = crypto.randomUUID();
  const code = createOtp();
  const tokenHash = await hmacSha256Hex(env.SMTP_PASSWORD, id + ":" + email + ":" + code);
  const expiresAt = now + 10 * 60;

  await env.RICHDB.prepare(
    "DELETE FROM auth_email_tokens WHERE expires_at <= ? OR (email = ? COLLATE NOCASE AND purpose = 'email_otp' AND used_at IS NULL)"
  ).bind(now, email).run();

  await env.RICHDB.prepare(
    "INSERT INTO auth_email_tokens (id, user_id, email, purpose, token_hash, attempts, created_at, expires_at) VALUES (?, NULL, ?, 'email_otp', ?, 0, ?, ?)"
  ).bind(id, email, tokenHash, now, expiresAt).run();

  try {
    await sendSmtpEmail(env, {
      to: email,
      subject: "Your RICHLIST sign-in code",
      text: [
        "Your RICHLIST email sign-in code is: " + code,
        "",
        "This code expires in 10 minutes and can be used once.",
        "If you did not request this code, you can ignore this email.",
        "",
        "Never share this code with anyone."
      ].join("\n")
    });
  } catch {
    await env.RICHDB.prepare("DELETE FROM auth_email_tokens WHERE id = ?").bind(id).run();
    return json({ error: "We could not send the email code. Please try again later." }, 503);
  }

  return json({ ok: true, expiresInSeconds: 600, message: "A one-time sign-in code was sent when the address can receive RICHLIST email." });
}
