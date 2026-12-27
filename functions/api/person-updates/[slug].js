import { json } from "../../_lib/auth.js";
import { validPersonSlug, normalizeGdeltArticles } from "../../_lib/person_updates.js";

function cleanName(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, 160) : "";
}

export async function onRequestGet({ request, env, params }) {
  const slug = String(params.slug || "");
  const name = cleanName(new URL(request.url).searchParams.get("name"));
  if (!validPersonSlug(slug) || name.length < 2) {
    return json({ error: "A valid person slug and public profile name are required." }, 400);
  }

  let news = [];
  let newsStatus = "available";
  try {
    const query = new URLSearchParams({
      query: '"' + name.replace(/"/g, "") + '"',
      mode: "ArtList",
      format: "json",
      maxrecords: "15",
      timespan: "7d",
      sort: "DateDesc"
    });
    const upstream = await fetch(
      "https://api.gdeltproject.org/api/v2/doc/doc?" + query.toString(),
      {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(12000)
      }
    );
    if (!upstream.ok) throw new Error("News source unavailable.");
    const payload = await upstream.json();
    news = normalizeGdeltArticles(payload, 15);
  } catch {
    newsStatus = "temporarily_unavailable";
  }

  let events = [];
  let eventsStatus = "available";
  if (!env.RICHDB) {
    eventsStatus = "not_configured";
  } else {
    try {
      const now = new Date().toISOString();
      const result = await env.RICHDB.prepare(
        "SELECT event_id,title,description,starts_at,ends_at,time_zone,venue,location,event_url,source_name,source_url,verified_at " +
        "FROM person_events WHERE person_slug=? AND status='published' AND starts_at>=? " +
        "ORDER BY starts_at ASC LIMIT 20"
      ).bind(slug, now).all();
      events = (result.results || []).map(row => ({
        id: row.event_id,
        title: row.title,
        description: row.description,
        startsAt: row.starts_at,
        endsAt: row.ends_at,
        timeZone: row.time_zone || "UTC",
        venue: row.venue,
        location: row.location,
        eventUrl: row.event_url,
        sourceName: row.source_name,
        sourceUrl: row.source_url,
        verifiedAt: row.verified_at
      }));
    } catch {
      eventsStatus = "not_configured";
    }
  }

  return json({
    slug,
    name,
    checkedAt: new Date().toISOString(),
    newsStatus,
    newsSource: {
      name: "GDELT DOC 2.0",
      url: "https://www.gdeltproject.org/",
      window: "Last 7 days"
    },
    news,
    eventsStatus,
    events
  }, 200, { "cache-control": "public, max-age=180, s-maxage=180, stale-while-revalidate=300" });
}
