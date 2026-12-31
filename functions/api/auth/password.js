import { json, sameOrigin, createSession } from "../../_lib/auth.js";
import { verifyPasswordCredential, consumeAuthRateLimit } from "../../_lib/local_auth.js";
import { isSmtpConfigured } from "../../_lib/email.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DUMMY_RECORD = {
  password_salt: "00000000000000000000000000000000",
  password_hash: "0000000000000000000000000000000000000000000000000000000000000000",
  password_iterations: 600000
};

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (env.LOCAL_EMAIL_AUTH_ENABLED !== "true" || !isSmtpConfigured(env)) return json({ error: "Free email/password sign-in is not enabled yet." }, 503);
  if (!env.RICHDB) return json({ error: "Account storage is unavailable." }, 503);

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > 4096) return json({ error: "Request is too large." }, 413);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (email.length > 254 || !EMAIL_RE.test(email) || !password || password.length > 128) {
    return json({ error: "Invalid email or password." }, 401);
  }

  const now = Math.floor(Date.now() / 1000);
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const emailAllowed = await consumeAuthRateLimit(env.RICHDB, "login_email", email, 6, 900, now);
  const ipAllowed = await consumeAuthRateLimit(env.RICHDB, "login_ip", ip, 30, 900, now);
  if (!emailAllowed || !ipAllowed) return json({ error: "Too many sign-in attempts. Please wait before trying again." }, 429);

  const user = await env.RICHDB.prepare(
    "SELECT u.id, u.email, u.full_name, u.avatar_url, u.auth_provider, p.password_salt, p.password_hash, p.password_iterations " +
    "FROM users u JOIN password_credentials p ON p.user_id = u.id WHERE u.email = ? COLLATE NOCASE LIMIT 1"
  ).bind(email).first();

  const valid = await verifyPasswordCredential(password, user || DUMMY_RECORD);
  if (!user || !valid || user.auth_provider !== "email_password") return json({ error: "Invalid email or password." }, 401);

  try {
    const session = await createSession(env.RICHDB, user.id);
    return json({
      ok: true,
      user: { email: user.email, name: user.full_name, provider: "email_password" }
    }, 200, { "set-cookie": session.cookie });
  } catch {
    return json({ error: "A secure session could not be created. Please try again." }, 500);
  }
}
