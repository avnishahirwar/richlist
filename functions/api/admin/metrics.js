import { adminGuard, adminResponse } from "../../_lib/admin.js";

export async function onRequestGet({ request, env }) {
  const access = await adminGuard(request, env);
  if (access.response) return access.response;
  const params = new URL(request.url).searchParams;
  const hours = Math.max(1, Math.min(168, Number(params.get("hours")) || 24));
  const since = Math.floor(Date.now() / 1000) - hours * 3600;
  try {
    const [routes, totals] = await Promise.all([
      access.db.prepare(
        "SELECT route_key,method,status_code,SUM(request_count) AS requests," +
        "ROUND(CAST(SUM(total_duration_ms) AS REAL)/MAX(SUM(request_count),1),1) AS avg_ms," +
        "MAX(max_duration_ms) AS max_ms " +
        "FROM intel_api_metrics WHERE minute_start>=? " +
        "GROUP BY route_key,method,status_code ORDER BY requests DESC LIMIT 100"
      ).bind(since).all(),
      access.db.prepare(
        "SELECT SUM(request_count) AS requests,SUM(total_duration_ms) AS total_ms,MAX(max_duration_ms) AS max_ms " +
        "FROM intel_api_metrics WHERE minute_start>=?"
      ).bind(since).first()
    ]);
    return adminResponse({
      hours,
      since,
      summary: {
        requests: Number(totals?.requests || 0),
        averageMs: Number(totals?.requests || 0) > 0
          ? Math.round(Number(totals.total_ms || 0) / Number(totals.requests) * 10) / 10 : 0,
        maxMs: Number(totals?.max_ms || 0)
      },
      routes: routes.results || [],
      privacy: "Aggregated by minute, route group, method and status only. No IP addresses, emails, query strings or user agents are stored."
    });
  } catch {
    return adminResponse({ error: "API metrics are not ready. Apply migration 0006 first." },503);
  }
}
