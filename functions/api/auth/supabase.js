import { json, sameOrigin, createSession } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (!env.RICHDB || !env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) {
    return json({ error: "RICHLIST sign-in is not configured yet." }, 503);
  }

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const accessToken = typeof body.accessToken === "string" ? body.accessToken : "";
  if (!accessToken || accessToken.length > 12000) {
    return json({ error: "A valid sign-in session is required." }, 401);
  }

  let response;
  try {
    response = await fetch(env.SUPABASE_URL.replace(/\/$/, "") + "/auth/v1/user", {
      headers: {
        apikey: env.SUPABASE_PUBLISHABLE_KEY,
        authorization: "Bearer " + accessToken,
        accept: "application/json"
      }
    });
  } catch {
    return json({ error: "The sign-in provider could not be reached. Please try again." }, 502);
  }
  if (!response.ok) {
    return json({ error: "Your sign-in session could not be verified. Please sign in again." }, 401);
  }

  const identity = await response.json();
  const email = String(identity.email || "").trim().toLowerCase();
  const confirmed = Boolean(identity.email_confirmed_at || identity.confirmed_at);
  if (!identity.id || !email || !confirmed) {
    return json({
      error: "A confirmed email address is required for a RICHLIST account. Verify your email with your sign-in provider and try again."
    }, 403);
  }

  const provider = String(
    identity.app_metadata?.provider ||
    identity.identities?.[0]?.provider ||
    "email"
  ).slice(0, 40);
  const identityKey = "supabase:" + String(identity.id);
  const fullName = String(
    identity.user_metadata?.full_name ||
    identity.user_metadata?.name ||
    identity.user_metadata?.preferred_username ||
    ""
  ).slice(0, 160);
  const avatarUrl = String(
    identity.user_metadata?.avatar_url ||
    identity.user_metadata?.picture ||
    ""
  ).slice(0, 1000);
  const now = Math.floor(Date.now() / 1000);

  try {
    let user = await env.RICHDB.prepare(
      "SELECT id FROM users WHERE google_sub = ? LIMIT 1"
    ).bind(identityKey).first();

    if (!user) {
      // Supabase has verified the email. Reuse the existing RICHLIST account when a member
      // changes their login provider, without allowing unverified-email account takeover.
      user = await env.RICHDB.prepare(
        "SELECT id, auth_provider FROM users WHERE email = ? COLLATE NOCASE LIMIT 1"
      ).bind(email).first();
      if (user && user.auth_provider === "email_password") {
        return json({
          error: "This login ID already has a RICHLIST password account. Sign in with that password; account linking is not enabled yet."
        }, 409);
      }
    }

    if (user) {
      await env.RICHDB.prepare(
        "UPDATE users SET google_sub = ?, email = ?, full_name = ?, avatar_url = ?, auth_provider = ? WHERE id = ?"
      ).bind(identityKey, email, fullName, avatarUrl, provider, user.id).run();
    } else {
      const id = crypto.randomUUID();
      await env.RICHDB.prepare(
        "INSERT INTO users (id, google_sub, email, full_name, avatar_url, created_at, auth_provider) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).bind(id, identityKey, email, fullName, avatarUrl, now, provider).run();
      user = { id };
    }

    const session = await createSession(env.RICHDB, user.id);
    return json(
      { ok: true, user: { email, name: fullName, provider } },
      200,
      { "set-cookie": session.cookie }
    );
  } catch {
    return json({ error: "Your RICHLIST account could not be saved. Please retry or contact support." }, 500);
  }
}
