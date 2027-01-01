import { adminGuard, adminResponse, getActiveRelease } from "../../_lib/admin.js";
import { getEffectiveRecords } from "../../_lib/live_overrides.js";

export async function onRequestGet({ request, env }) {
  const access = await adminGuard(request, env);
  if (access.response) return access.response;

  try {
    const release = await getActiveRelease(access.db);
    if (!release) return adminResponse({ error: "No active research release is available." }, 503);

    const [people, companies, countries, ownerships, draftRows, assetRows, eventRows] = await Promise.all([
      getEffectiveRecords(access.db,release.release_id,"person"),
      getEffectiveRecords(access.db,release.release_id,"company"),
      getEffectiveRecords(access.db,release.release_id,"country"),
      getEffectiveRecords(access.db,release.release_id,"ownership"),
      access.db.prepare(
        "SELECT status,COUNT(*) AS total FROM intel_editor_drafts GROUP BY status"
      ).all(),
      access.db.prepare(
        "SELECT permission_status,COUNT(*) AS total FROM intel_assets GROUP BY permission_status"
      ).all(),
      env.RICHDB.prepare(
        "SELECT status,COUNT(*) AS total FROM person_events GROUP BY status"
      ).all()
    ]);

    const records = {
      person: people.records.length,
      company: companies.records.length,
      country: countries.records.length
    };
    const drafts = Object.fromEntries((draftRows.results || []).map(row => [row.status, Number(row.total || 0)]));
    const assets = Object.fromEntries((assetRows.results || []).map(row => [row.permission_status, Number(row.total || 0)]));
    const events = Object.fromEntries((eventRows.results || []).map(row => [row.status, Number(row.total || 0)]));

    const since = Math.floor(Date.now() / 1000) - 24 * 3600;
    let requests24h = 0;
    if (env.API_METRICS_ENABLED === "true") {
      const metric = await access.db.prepare(
        "SELECT SUM(request_count) AS requests FROM intel_api_metrics WHERE minute_start>=?"
      ).bind(since).first().catch(() => null);
      requests24h = Number(metric?.requests || 0);
    }

    return adminResponse({
      generatedAt: new Date().toISOString(),
      release: {
        id: release.release_id,
        importedAt: release.imported_at
      },
      counts: {
        people: records.person || 0,
        companies: records.company || 0,
        countries: records.country || 0,
        ownership: ownerships.records.length
      },
      drafts: {
        open: drafts.draft || 0,
        readyForExport: drafts.ready_for_export || 0,
        rejected: drafts.rejected || 0,
        exported: drafts.exported || 0
      },
      assets: {
        total: Object.values(assets).reduce((sum, count) => sum + count, 0),
        redistributionReady: (assets.verified || 0) + (assets.public_domain || 0),
        restricted: (assets.restricted || 0) + (assets.rejected || 0)
      },
      events: {
        total: Object.values(events).reduce((sum, count) => sum + count, 0),
        published: events.published || 0,
        drafts: events.draft || 0,
        cancelled: events.cancelled || 0
      },
      metrics: {
        collectionEnabled: env.API_METRICS_ENABLED === "true",
        requests24h
      }
    });
  } catch {
    return adminResponse({ error: "Admin overview data is not ready. Confirm the intelligence release, editorial migration 0006 and person-event migration 0007 are applied." }, 503);
  }
}
