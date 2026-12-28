import { adminGuard, adminResponse } from "../../_lib/admin.js";

export async function onRequestGet({ request, env }) {
  const access = await adminGuard(request, env);
  if (access.response) return access.response;

  const params = new URL(request.url).searchParams;
  const limit = Math.max(1, Math.min(100, Number(params.get("limit")) || 50));
  try {
    const [adminRows, revisionRows] = await Promise.all([
      access.db.prepare(
        "SELECT audit_id AS id,actor_email AS actor,action,entity_type,entity_key,reason,created_at,'admin_audit' AS source " +
        "FROM intel_admin_audit ORDER BY created_at DESC LIMIT ?"
      ).bind(limit).all(),
      access.db.prepare(
        "SELECT r.revision_id AS id,r.actor_email AS actor,r.action,d.record_type AS entity_type," +
        "d.record_key AS entity_key,r.reason,r.created_at,'editor_revision' AS source " +
        "FROM intel_editor_revisions r JOIN intel_editor_drafts d ON d.draft_id=r.draft_id " +
        "ORDER BY r.created_at DESC LIMIT ?"
      ).bind(limit).all()
    ]);
    let profileClaimRows = [];
    try {
      const audit = await env.RICHDB.prepare(
        "SELECT a.event_id AS id,COALESCE(u.email,'Deleted account') AS actor,a.action," +
        "CASE WHEN a.suggestion_id IS NULL THEN 'profile_claim' ELSE 'profile_suggestion' END AS entity_type," +
        "a.entity_key,a.summary AS reason,datetime(a.created_at,'unixepoch') AS created_at," +
        "'profile_claim_audit' AS source " +
        "FROM profile_claim_audit a LEFT JOIN users u ON u.id=a.actor_user_id " +
        "ORDER BY a.created_at DESC LIMIT ?"
      ).bind(limit).all();
      profileClaimRows = audit.results || [];
    } catch {
      // The core editorial audit remains available before profile-claim migration 0010 is applied.
    }
    const data = [...(adminRows.results || []), ...(revisionRows.results || []), ...profileClaimRows]
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .slice(0, limit);
    return adminResponse({ data, count: data.length, limit });
  } catch {
    return adminResponse({ error: "Audit history is not ready. Apply the editorial migration 0006 first." }, 503);
  }
}
