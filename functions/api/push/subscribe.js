import { json, sameOrigin, getSessionUser, sha256Hex } from "../../_lib/auth.js";

const ALLOWED_PUSH_HOSTS = new Set([
  "fcm.googleapis.com",
  "android.googleapis.com",
  "updates.push.services.mozilla.com",
  "push.services.mozilla.com",
  "web.push.apple.com"
]);

function validEndpoint(value) {
  if (typeof value !== "string" || value.length < 40 || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname) return null;
    const host = url.hostname.toLowerCase();
    const allowed = ALLOWED_PUSH_HOSTS.has(host) ||
      host.endsWith(".push.apple.com") ||
      host.endsWith(".push.services.mozilla.com");
    return allowed ? { endpoint: url.href, host } : null;
  } catch {
    return null;
  }
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const user = await getSessionUser(request, env);
  if (!user) return json({ error: "Sign in to enable background alerts." }, 401);

  let body;
  try { body = await request.json(); }
  catch { return json({ error: "A valid push subscription is required." }, 400); }

  const details = validEndpoint(body?.subscription?.endpoint);
  if (!details) return json({ error: "This browser's push service is not supported by RICHLIST yet." }, 400);

  const endpointHash = await sha256Hex(details.endpoint);
  const now = Math.floor(Date.now() / 1000);
  await env.RICHDB.prepare(
    "INSERT INTO push_subscriptions (endpoint_hash,user_id,endpoint,endpoint_host,created_at,updated_at) " +
    "VALUES (?,?,?,?,?,?) ON CONFLICT(endpoint_hash) DO UPDATE SET " +
    "user_id=excluded.user_id,endpoint=excluded.endpoint,endpoint_host=excluded.endpoint_host,updated_at=excluded.updated_at"
  ).bind(endpointHash, user.id, details.endpoint, details.host, now, now).run();

  return json({ ok: true, registered: true });
}

export async function onRequestDelete({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const user = await getSessionUser(request, env);
  if (!user) return json({ error: "Sign in to manage background alerts." }, 401);

  let body;
  try { body = await request.json(); }
  catch { return json({ error: "A valid push endpoint is required." }, 400); }

  const details = validEndpoint(body?.endpoint);
  if (!details) return json({ error: "A valid supported push endpoint is required." }, 400);
  const endpointHash = await sha256Hex(details.endpoint);

  await env.RICHDB.prepare(
    "DELETE FROM push_subscriptions WHERE endpoint_hash=? AND user_id=?"
  ).bind(endpointHash, user.id).run();

  return json({ ok: true, removed: true });
}
