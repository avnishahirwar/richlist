import { adminGuard, adminResponse, getActiveRelease } from "../../_lib/admin.js";
import { buildRankingCoverage } from "../../_lib/ranking-coverage.js";

export async function onRequestGet({ request, env }) {
  const access = await adminGuard(request, env);
  if (access.response) return access.response;

  try {
    const release = await getActiveRelease(access.db);
    if (!release) return adminResponse({ error: "No active research release is available." }, 503);

    const params = new URL(request.url).searchParams;
    const requestedTarget = Number(params.get("target")) || 50;
    const target = Math.max(1, Math.min(50, Math.trunc(requestedTarget)));
    const result = await access.db.prepare(
      "SELECT payload_json FROM intel_records WHERE release_id=? AND record_type='person' AND status='published' ORDER BY name COLLATE NOCASE LIMIT 500"
    ).bind(release.release_id).all();

    const coverage = buildRankingCoverage(result.results || [], target);
    return adminResponse({
      ok: true,
      releaseId: release.release_id,
      importedAt: release.imported_at,
      ...coverage
    });
  } catch {
    return adminResponse({ error: "Ranking coverage is not available. Confirm the active intelligence release." }, 503);
  }
}
