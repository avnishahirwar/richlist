import { json, sameOrigin, createSession, sha256Hex } from "../../../_lib/auth.js";
import { createPasswordCredential } from "../../../_lib/local_auth.js";
import { isSmtpConfigured } from "../../../_lib/email.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (env.LOCAL_EMAIL_AUTH_ENABLED !== "true" || env.PASSWORD_RESET_ENABLED !== "true" || !isSmtpConfigured(env)) {
    return json({ error: "Password recovery is not enabled yet." }, 503);
  }
  if (!env.RICHDB) return json({ error: "Account storage is unavailable." }, 503);

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > 4096) return json({ error: "Request is too large." }, 413);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const token = typeof body.token === "string" ? body.token.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[a-f0-9]{64}$/i.test(token)) return json({ error: "This recovery link is invalid or has expired." }, 400);
  if (password.length < 12 || password.length > 128) {
    return json({ error: "Use a new password between 12 and 128 characters." }, 400);
  }

  const now = Math.floor(Date.now() / 1000);
  const tokenHash = await sha256Hex(token);
  const record = await env.RICHDB.prepare(
    "SELECT id, user_id FROM auth_email_tokens WHERE token_hash = ? AND purpose = 'password_reset' AND used_at IS NULL AND expires_at > ? LIMIT 1"
  ).bind(tokenHash, now).first();
  if (!record?.user_id) return json({ error: "This recovery link is invalid or has expired." }, 400);

  // Claim the token first so concurrent requests cannot both reset the same account.
  const claimed = await env.RICHDB.prepare(
    "UPDATE auth_email_tokens SET used_at = ? WHERE id = ? AND used_at IS NULL AND expires_at > ?"
  ).bind(now, record.id, now).run();
  if (Number(claimed?.meta?.changes || 0) !== 1) {
    return json({ error: "This recovery link has already been used or is no longer valid." }, 409);
  }

  const credential = await createPasswordCredential(password);
  const updated = await env.RICHDB.prepare(
    "UPDATE password_credentials SET password_salt = ?, password_hash = ?, password_iterations = ?, updated_at = ? WHERE user_id = ?"
  ).bind(credential.passwordSalt, credential.passwordHash, credential.passwordIterations, now, record.user_id).run();
  if (Number(updated?.meta?.changes || 0) !== 1) {
    return json({ error: "This account no longer has a recoverable password." }, 409);
  }
  await env.RICHDB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(record.user_id).run();

  const session = await createSession(env.RICHDB, record.user_id);
  return json({ ok: true, message: "Your password has been updated." }, 200, { "set-cookie": session.cookie });
}
