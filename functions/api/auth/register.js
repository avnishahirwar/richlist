import { json, sameOrigin, createSession } from "../../_lib/auth.js";
import { createPasswordCredential, consumeAuthRateLimit } from "../../_lib/local_auth.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (env.LOCAL_EMAIL_AUTH_ENABLED !== "true") return json({ error: "Free email/password registration is not enabled yet." }, 503);
  if (!env.RICHDB) return json({ error: "Account storage is unavailable." }, 503);

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > 4096) return json({ error: "Request is too large." }, 413);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const fullName = typeof body.fullName === "string" ? body.fullName.trim().slice(0, 120) : "";

  if (email.length > 254 || !EMAIL_RE.test(email)) return json({ error: "Enter a valid email address to use as your login ID." }, 400);
  if (password.length < 12 || password.length > 128) return json({ error: "Use a password between 12 and 128 characters." }, 400);

  const now = Math.floor(Date.now() / 1000);
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const signupIpAllowed = await consumeAuthRateLimit(env.RICHDB, "signup_ip", ip, 4, 3600, now);
  const signupEmailAllowed = await consumeAuthRateLimit(env.RICHDB, "signup_email", email, 2, 86400, now);
  if (!signupIpAllowed || !signupEmailAllowed) return json({ error: "Too many account-creation attempts. Please try again later." }, 429);

  try {
    const existing = await env.RICHDB.prepare("SELECT id FROM users WHERE email = ? COLLATE NOCASE LIMIT 1").bind(email).first();
    if (existing) return json({ error: "An account may already exist for this login ID. Try signing in instead." }, 409);

    const id = crypto.randomUUID();
    const credential = await createPasswordCredential(password);
    const user = env.RICHDB.prepare(
      "INSERT INTO users (id, google_sub, email, full_name, avatar_url, created_at, auth_provider) " +
      "VALUES (?, ?, ?, ?, '', ?, 'email_password')"
    ).bind(id, "local:" + id, email, fullName, now);
    const passwordRecord = env.RICHDB.prepare(
      "INSERT INTO password_credentials (user_id, password_salt, password_hash, password_iterations, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(id, credential.passwordSalt, credential.passwordHash, credential.passwordIterations, now, now);

    await env.RICHDB.batch([user, passwordRecord]);
    const session = await createSession(env.RICHDB, id);
    return json({
      ok: true,
      user: { email, name: fullName, provider: "email_password" },
      notice: "No email was sent. Your email address is used only as your login ID."
    }, 201, { "set-cookie": session.cookie });
  } catch (error) {
    if (/unique|constraint/i.test(String(error?.message || ""))) {
      return json({ error: "An account may already exist for this login ID. Try signing in instead." }, 409);
    }
    return json({ error: "Your account could not be created. Please try again." }, 500);
  }
}
