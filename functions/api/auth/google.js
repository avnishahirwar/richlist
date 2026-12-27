import { json, sameOrigin, verifyGoogleCredential, createSession } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (!env.RICHDB || !env.GOOGLE_CLIENT_ID) return json({ error: "Sign-in is not configured yet." }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }

  try {
    const identity = await verifyGoogleCredential(body.credential, env.GOOGLE_CLIENT_ID);
    const now = Math.floor(Date.now() / 1000);
    let user = await env.RICHDB.prepare("SELECT id, email FROM users WHERE google_sub = ? LIMIT 1").bind(identity.googleSub).first();

    if (user) {
      await env.RICHDB.prepare(
        "UPDATE users SET email = ?, full_name = ?, avatar_url = ? WHERE google_sub = ?"
      ).bind(identity.email, identity.fullName, identity.avatarUrl, identity.googleSub).run();
      user = await env.RICHDB.prepare("SELECT id, email FROM users WHERE google_sub = ? LIMIT 1").bind(identity.googleSub).first();
    } else {
      const id = crypto.randomUUID();
      try {
        await env.RICHDB.prepare(
          "INSERT INTO users (id, google_sub, email, full_name, avatar_url, created_at) VALUES (?, ?, ?, ?, ?, ?)"
        ).bind(id, identity.googleSub, identity.email, identity.fullName, identity.avatarUrl, now).run();
      } catch {
        return json({ error: "This email is already linked to another sign-in. Please contact support." }, 409);
      }
      user = { id, email: identity.email };
    }

    const session = await createSession(env.RICHDB, user.id);
    return json({ ok: true, user: { email: user.email } }, 200, { "set-cookie": session.cookie });
  } catch (error) {
    return json({ error: error.message || "Google sign-in could not be completed." }, 401);
  }
}
