import { json } from "../../_lib/auth.js";
import { validPersonSlug, normalizeGdeltArticles } from "../../_lib/person_updates.js";

const NEWS_CACHE_TTL_MS = 15 * 60 * 1000;
const GDELT_REQUEST_LEASE_MS = 15 * 1000;
const GDELT_SUCCESS_INTERVAL_MS = 6 * 1000;
const GDELT_FAILURE_BACKOFF_MS = 30 * 1000;
const GDELT_RATE_LIMIT_BACKOFF_MS = 60 * 1000;

function cleanName(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, 160) : "";
}

function readCachedArticles(row, name) {
  if (!row || row.person_name !== name || typeof row.articles_json !== "string") return null;
  try {
    const value = JSON.parse(row.articles_json);
    return Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

async function updateGdeltState(db, nextAllowedAt, status) {
  try {
    await db.prepare(
      "UPDATE person_news_api_state SET next_allowed_at=?,last_status=?,updated_at=? WHERE source='gdelt'"
    ).bind(nextAllowedAt, status, Date.now()).run();
  } catch {
    // A news response should not be discarded only because the telemetry update failed.
  }
}

async function getPersonNews(db, slug, name) {
  const now = Date.now();
  let cacheRow = null;
  try {
    cacheRow = await db.prepare(
      "SELECT person_name,articles_json,cached_at,expires_at FROM person_news_cache WHERE person_slug=?"
    ).bind(slug).first();
  } catch {
    return { news: [], newsStatus: "not_configured", newsStale: false };
  }

  const cachedArticles = readCachedArticles(cacheRow, name);
  if (cachedArticles && Number(cacheRow.expires_at) > now) {
    return {
      news: cachedArticles,
      newsStatus: "available",
      newsStale: false,
      newsCachedAt: new Date(Number(cacheRow.cached_at)).toISOString()
    };
  }

  try {
    await db.prepare(
      "INSERT OR IGNORE INTO person_news_api_state (source,next_allowed_at,last_attempt_at,last_status,updated_at) " +
      "VALUES ('gdelt',0,NULL,'ready',0)"
    ).run();

    // Atomic shared lease: only one profile request can call GDELT at a time.
    const claim = await db.prepare(
      "UPDATE person_news_api_state SET next_allowed_at=?,last_attempt_at=?,last_status='inflight',updated_at=? " +
      "WHERE source='gdelt' AND next_allowed_at<=? RETURNING source"
    ).bind(now + GDELT_REQUEST_LEASE_MS, now, now, now).first();

    if (!claim) {
      return {
        news: cachedArticles || [],
        newsStatus: cachedArticles ? "available" : "temporarily_unavailable",
        newsStale: Boolean(cachedArticles),
        newsCachedAt: cachedArticles ? new Date(Number(cacheRow.cached_at)).toISOString() : null,
        retryAfterSeconds: Math.ceil(GDELT_REQUEST_LEASE_MS / 1000)
      };
    }
  } catch {
    return {
      news: cachedArticles || [],
      newsStatus: cachedArticles ? "available" : "temporarily_unavailable",
      newsStale: Boolean(cachedArticles),
      newsCachedAt: cachedArticles ? new Date(Number(cacheRow.cached_at)).toISOString() : null
    };
  }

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
        signal: AbortSignal.timeout(9000)
      }
    );

    if (!upstream.ok) {
      const retryMs = upstream.status === 429
        ? GDELT_RATE_LIMIT_BACKOFF_MS
        : GDELT_FAILURE_BACKOFF_MS;
      await updateGdeltState(db, Date.now() + retryMs, "http_" + upstream.status);
      return {
        news: cachedArticles || [],
        newsStatus: cachedArticles ? "available" : "temporarily_unavailable",
        newsStale: Boolean(cachedArticles),
        newsCachedAt: cachedArticles ? new Date(Number(cacheRow.cached_at)).toISOString() : null,
        retryAfterSeconds: Math.ceil(retryMs / 1000)
      };
    }

    const contentType = upstream.headers.get("content-type") || "";
    if (!contentType.toLowerCase().includes("json")) {
      await updateGdeltState(db, Date.now() + GDELT_FAILURE_BACKOFF_MS, "invalid_content_type");
      return {
        news: cachedArticles || [],
        newsStatus: cachedArticles ? "available" : "temporarily_unavailable",
        newsStale: Boolean(cachedArticles),
        newsCachedAt: cachedArticles ? new Date(Number(cacheRow.cached_at)).toISOString() : null,
        retryAfterSeconds: Math.ceil(GDELT_FAILURE_BACKOFF_MS / 1000)
      };
    }

    const payload = await upstream.json();
    const articles = normalizeGdeltArticles(payload, 15);
    const fetchedAt = Date.now();

    try {
      await db.prepare(
        "INSERT INTO person_news_cache (person_slug,person_name,articles_json,cached_at,expires_at) " +
        "VALUES (?,?,?,?,?) ON CONFLICT(person_slug) DO UPDATE SET " +
        "person_name=excluded.person_name,articles_json=excluded.articles_json," +
        "cached_at=excluded.cached_at,expires_at=excluded.expires_at"
      ).bind(slug, name, JSON.stringify(articles), fetchedAt, fetchedAt + NEWS_CACHE_TTL_MS).run();
    } catch {
      // Return the fresh response even when persistence is temporarily unavailable.
    }

    await updateGdeltState(db, fetchedAt + GDELT_SUCCESS_INTERVAL_MS, "ok");
    return {
      news: articles,
      newsStatus: "available",
      newsStale: false,
      newsCachedAt: new Date(fetchedAt).toISOString()
    };
  } catch {
    const retryMs = GDELT_FAILURE_BACKOFF_MS;
    await updateGdeltState(db, Date.now() + retryMs, "request_failed");
    return {
      news: cachedArticles || [],
      newsStatus: cachedArticles ? "available" : "temporarily_unavailable",
      newsStale: Boolean(cachedArticles),
      newsCachedAt: cachedArticles ? new Date(Number(cacheRow.cached_at)).toISOString() : null,
      retryAfterSeconds: Math.ceil(retryMs / 1000)
    };
  }
}

export async function onRequestGet({ request, env, params }) {
  const slug = String(params.slug || "");
  const name = cleanName(new URL(request.url).searchParams.get("name"));
  if (!validPersonSlug(slug) || name.length < 2) {
    return json({ error: "A valid person slug and public profile name are required." }, 400);
  }

  const newsResult = env.RICHDB
    ? await getPersonNews(env.RICHDB, slug, name)
    : { news: [], newsStatus: "not_configured", newsStale: false };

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
    newsStatus: newsResult.newsStatus,
    newsStale: newsResult.newsStale,
    newsCachedAt: newsResult.newsCachedAt || null,
    retryAfterSeconds: newsResult.retryAfterSeconds || null,
    newsSource: {
      name: "GDELT DOC 2.0",
      url: "https://www.gdeltproject.org/",
      window: "Last 7 days"
    },
    news: newsResult.news,
    eventsStatus,
    events
  }, 200, { "cache-control": "public, max-age=180, s-maxage=180, stale-while-revalidate=300" });
}
