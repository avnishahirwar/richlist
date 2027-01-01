import { json, sameOrigin, verifyGoogleCredential, createSession } from "../../_lib/auth.js";
import { consumeAuthRateLimit } from "../../_lib/local_auth.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (!env.RICHDB || !env.GOOGLE_CLIENT_ID) return json({ error: "Sign-in is not configured yet." }, 503);
  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (Number.isFinite(contentLength) && contentLength > 16000) {
    return json({ error: "Google credential request is too large." }, 413);
  }

  // Rate-limit by a one-way hash of the edge client IP; the IP itself is never stored.
  const now = Math.floor(Date.now() / 1000);
  const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
  try {
    const allowed = await consumeAuthRateLimit(env.RICHDB, "google_signin_ip", clientIp, 20, 300, now);
    if (!allowed) return json({ error: "Too many Google sign-in attempts. Please try again in a few minutes." }, 429);
  } catch {
    return json({ error: "Sign-in protection is temporarily unavailable. Please try again." }, 503);
  }

  let rawBody;
  try { rawBody = await request.text(); } catch { return json({ error: "Invalid request body." }, 400); }
  if (rawBody.length > 16000) return json({ error: "Google credential request is too large." }, 413);

  let body;
  try { body = JSON.parse(rawBody); } catch { return json({ error: "Invalid request body." }, 400); }

  try {
    const identity = await verifyGoogleCredential(body.credential, env.GOOGLE_CLIENT_ID);
    let user = await env.RICHDB.prepare("SELECT id, email FROM users WHERE google_sub = ? LIMIT 1").bind(identity.googleSub).first();

    if (user) {
      await env.RICHDB.prepare(
        "UPDATE users SET email = ?, full_name = ?, avatar_url = ?, auth_provider = ? WHERE google_sub = ?"
      ).bind(identity.email, identity.fullName, identity.avatarUrl, "google", identity.googleSub).run();
      user = await env.RICHDB.prepare("SELECT id, email FROM users WHERE google_sub = ? LIMIT 1").bind(identity.googleSub).first();
    } else {
      user = await env.RICHDB.prepare(
        "SELECT id, email FROM users WHERE email = ? COLLATE NOCASE LIMIT 1"
      ).bind(identity.email).first();
      if (!user) {
        return json({ error: "Complete the ₹28/month Premium subscription first. A RICHLIST Account is created only after the first payment is verified." }, 402);
      }
      try {
        await env.RICHDB.prepare(
          "UPDATE users SET google_sub = ?, email = ?, full_name = ?, avatar_url = ?, auth_provider = ? WHERE id = ?"
        ).bind(identity.googleSub, identity.email, identity.fullName, identity.avatarUrl, "google", user.id).run();
      } catch {
        return json({ error: "This email or Google identity is already linked to another account." }, 409);
      }
    }

    const session = await createSession(env.RICHDB, user.id);
    return json({ ok: true, user: { email: user.email, provider: "google" } }, 200, { "set-cookie": session.cookie });
  } catch (error) {
    return json({ error: error.message || "Google sign-in could not be completed." }, 401);
  }
}
