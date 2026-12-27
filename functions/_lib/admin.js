import { getSessionUser, json, sameOrigin } from "./auth.js";

export async function adminGuard(request, env, options = {}) {
  const write = options.write === true;
  if (!env.RICHDB || !env.INTELDB) {
    return { response: json({ error: "RICHLIST admin storage is not configured." }, 503) };
  }
  if (write && !sameOrigin(request)) {
    return { response: json({ error: "Request origin is not allowed." }, 403) };
  }

  let user;
  try {
    user = await getSessionUser(request, env);
  } catch {
    return { response: json({ error: "Your RICHLIST session could not be verified." }, 503) };
  }
  if (!user) {
    return { response: json({ error: "Sign in to your RICHLIST admin account first." }, 401) };
  }

  const allowed = String(env.RICHLIST_ADMIN_EMAILS || "")
    .split(",")
    .map(value => value.trim().toLowerCase())
    .filter(Boolean);
  if (!allowed.length) {
    return { response: json({ error: "Admin access is not configured. Set the private RICHLIST_ADMIN_EMAILS Pages variable before use." }, 503) };
  }
  if (!allowed.includes(String(user.email || "").trim().toLowerCase())) {
    return { response: json({ error: "This signed-in account is not authorised for RichList administration." }, 403) };
  }
  return { user, db: env.INTELDB };
}

export async function getActiveRelease(db) {
  return db.prepare(
    "SELECT r.release_id,r.imported_at,r.manifest_json FROM intel_active_release a " +
    "JOIN intel_releases r ON r.release_id=a.release_id " +
    "WHERE a.singleton_id=1 AND r.status='active' LIMIT 1"
  ).first();
}

export function parseStoredJson(value, fallback = {}) {
  try { return JSON.parse(value); } catch { return fallback; }
}

export async function readJsonLimited(request, maxBytes) {
  let raw;
  try { raw = await request.text(); }
  catch { return { error: "Request body could not be read.", status: 400 }; }
  if (new TextEncoder().encode(raw).byteLength > maxBytes) {
    return { error: "Request body is too large.", status: 413 };
  }
  try { return { body: JSON.parse(raw) }; }
  catch { return { error: "Request body must be valid JSON.", status: 400 }; }
}

export function adminResponse(data, status = 200) {
  return json(data, status, { "cache-control": "no-store" });
}
