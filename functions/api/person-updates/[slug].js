import { json } from "../../_lib/auth.js";
import {
  validPersonSlug,
  normalizeGdeltArticles,
  normalizeNewsCatcherArticles
} from "../../_lib/person_updates.js";

const GDELT_CACHE_TTL_MS = 15 * 60 * 1000;
const NEWSCATCHER_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const GDELT_REQUEST_LEASE_MS = 15 * 1000;
const NEWSCATCHER_REQUEST_INTERVAL_MS = 1200;
const GDELT_SUCCESS_INTERVAL_MS = 6 * 1000;
const GDELT_FAILURE_BACKOFF_MS = 30 * 1000;
const UPSTREAM_RATE_LIMIT_BACKOFF_MS = 60 * 1000;

const NEWS_SOURCES = {
  gdelt: {
    name: "GDELT DOC 2.0",
    url: "https://www.gdeltproject.org/",
    window: "Last 7 days"
  },
  newscatcher: {
    name: "NewsCatcher",
    url: "https://www.newscatcherapi.com/",
    window: "Last 7 days"
  }
};

function cleanName(value) {
  return typeof value === "string" ? value.trim().replace(/\\s+/g, " ").slice(0, 160) : "";
}

function parseCachedPayload(row, name) {
  if (!row || row.person_name !== name || typeof row.articles_json !== "string") return null;
  try {
    const parsed = JSON.parse(row.articles_json);
    // Preserve compatibility with the earlier GDELT-only array cache.
    if (Array.isArray(parsed)) return { provider: "gdelt", articles: parsed };
    if (parsed && typeof parsed === "object" &&
        ["gdelt", "newscatcher"].includes(parsed.provider) &&
        Array.isArray(parsed.articles)) {
      return { provider: parsed.provider, articles: parsed.articles };
    }
    return null;
  } catch {
    return null;
  }
}

function cachedResponse(row, cached, stale = false) {
  if (!row || !cached) return null;
  return {
    news: cached.articles,
    newsStatus: "available",
    newsStale: stale,
    provider: cached.provider,
    newsCachedAt: Number.isFinite(Number(row.cached_at))
      ? new Date(Number(row.cached_at)).toISOString()
      : null
  };
}

async function updateProviderState(db, provider, nextAllowedAt, status) {
  try {
    await db.prepare(
      "UPDATE person_news_api_state SET next_allowed_at=?,last_status=?,updated_at=? WHERE source=?"
    ).bind(nextAllowedAt, status, Date.now(), provider).run();
  } catch {
    // Keep the news response available even if telemetry writes fail.
  }
}

async function claimProviderRequest(db, provider, now, intervalMs) {
  await db.prepare(
    "INSERT OR IGNORE INTO person_news_api_state (source,next_allowed_at,last_attempt_at,last_status,updated_at) " +
    "VALUES (?,0,NULL,'ready',0)"
  ).bind(provider).run();

  // D1's guarded UPDATE is an atomic cross-request lease claim.
  return db.prepare(
    "UPDATE person_news_api_state SET next_allowed_at=?,last_attempt_at=?,last_status='inflight',updated_at=? " +
    "WHERE source=? AND next_allowed_at<=? RETURNING source"
  ).bind(now + intervalMs, now, now, provider, now).first();
}

async function saveNewsCache(db, slug, name, provider, articles, cachedAt) {
  const ttl = provider === "newscatcher" ? NEWSCATCHER_CACHE_TTL_MS : GDELT_CACHE_TTL_MS;
  try {
    await db.prepare(
      "INSERT INTO person_news_cache (person_slug,person_name,articles_json,cached_at,expires_at) " +
      "VALUES (?,?,?,?,?) ON CONFLICT(person_slug) DO UPDATE SET " +
      "person_name=excluded.person_name,articles_json=excluded.articles_json," +
      "cached_at=excluded.cached_at,expires_at=excluded.expires_at"
    ).bind(
      slug,
      name,
      JSON.stringify({ provider, articles }),
      cachedAt,
      cachedAt + ttl
    ).run();
  } catch {
    // The fresh result is returned even when persistence is temporarily unavailable.
  }
}

async function fetchNewsCatcher(db, slug, name, apiKey) {
  const now = Date.now();
  try {
    const claim = await claimProviderRequest(
      db,
      "newscatcher",
      now,
      NEWSCATCHER_REQUEST_INTERVAL_MS
    );
    if (!claim) {
      return { ok: false, retryAfterSeconds: 2, reason: "rate_limited" };
    }

    const upstream = await fetch("https://api.newscatcherapi.com/news-api/search", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        accept: "application/json"
      },
      body: JSON.stringify({
        q: name + " news",
        effort: "low",
        limit: 10,
        search_window: "7d",
        sort_by: "published_at",
        collapse: "diverse",
        content_type: "news"
      }),
      signal: AbortSignal.timeout(15000)
    });

    if (!upstream.ok) {
      const retryMs = upstream.status === 429
        ? UPSTREAM_RATE_LIMIT_BACKOFF_MS
        : upstream.status === 401 || upstream.status === 403
          ? 60 * 60 * 1000
          : GDELT_FAILURE_BACKOFF_MS;
      await updateProviderState(db, "newscatcher", Date.now() + retryMs, "http_" + upstream.status);
      return { ok: false, retryAfterSeconds: Math.ceil(retryMs / 1000), reason: "upstream_error" };
    }

    const payload = await upstream.json();
    const articles = normalizeNewsCatcherArticles(payload, 10);
    if (!Array.isArray(payload?.results)) {
      await updateProviderState(db, Date.now() + GDELT_FAILURE_BACKOFF_MS, "invalid_payload");
      return { ok: false, retryAfterSeconds: Math.ceil(GDELT_FAILURE_BACKOFF_MS / 1000), reason: "invalid_payload" };
    }

    const fetchedAt = Date.now();
    await saveNewsCache(db, slug, name, "newscatcher", articles, fetchedAt);
    await updateProviderState(db, fetchedAt + NEWSCATCHER_REQUEST_INTERVAL_MS, "ok");
    return {
      ok: true,
      news: articles,
      newsStatus: "available",
      newsStale: false,
      provider: "newscatcher",
      newsCachedAt: new Date(fetchedAt).toISOString()
    };
  } catch {
    const retryMs = GDELT_FAILURE_BACKOFF_MS;
    await updateProviderState(db, Date.now() + retryMs, "request_failed");
    return { ok: false, retryAfterSeconds: Math.ceil(retryMs / 1000), reason: "request_failed" };
  }
}

async function fetchGdelt(db, slug, name) {
  const now = Date.now();
  try {
    const claim = await claimProviderRequest(db, "gdelt", now, GDELT_REQUEST_LEASE_MS);
    if (!claim) {
      return { ok: false, retryAfterSeconds: Math.ceil(GDELT_REQUEST_LEASE_MS / 1000), reason: "rate_limited" };
    }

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
        ? UPSTREAM_RATE_LIMIT_BACKOFF_MS
        : GDELT_FAILURE_BACKOFF_MS;
      await updateProviderState(db, "gdelt", Date.now() + retryMs, "http_" + upstream.status);
      return { ok: false, retryAfterSeconds: Math.ceil(retryMs / 1000), reason: "upstream_error" };
    }

    const contentType = upstream.headers.get("content-type") || "";
    if (!contentType.toLowerCase().includes("json")) {
      await updateProviderState(db, "gdelt", Date.now() + GDELT_FAILURE_BACKOFF_MS, "invalid_content_type");
      return { ok: false, retryAfterSeconds: Math.ceil(GDELT_FAILURE_BACKOFF_MS / 1000), reason: "invalid_payload" };
    }

    const payload = await upstream.json();
    const articles = normalizeGdeltArticles(payload, 15);
    const fetchedAt = Date.now();
    await saveNewsCache(db, slug, name, "gdelt", articles, fetchedAt);
    await updateProviderState(db, fetchedAt + GDELT_SUCCESS_INTERVAL_MS, "ok");

    return {
      ok: true,
      news: articles,
      newsStatus: "available",
      newsStale: false,
      provider: "gdelt",
      newsCachedAt: new Date(fetchedAt).toISOString()
    };
  } catch {
    const retryMs = GDELT_FAILURE_BACKOFF_MS;
    await updateProviderState(db, "gdelt", Date.now() + retryMs, "request_failed");
    return { ok: false, retryAfterSeconds: Math.ceil(retryMs / 1000), reason: "request_failed" };
  }
}

async function getPersonNews(db, slug, name, newscatcherApiKey) {
  const now = Date.now();
  let cacheRow = null;
  try {
    cacheRow = await db.prepare(
      "SELECT person_name,articles_json,cached_at,expires_at FROM person_news_cache WHERE person_slug=?"
    ).bind(slug).first();
  } catch {
    return { news: [], newsStatus: "not_configured", newsStale: false, provider: newscatcherApiKey ? "newscatcher" : "gdelt" };
  }

  const cached = parseCachedPayload(cacheRow, name);
  const preferredProvider = newscatcherApiKey ? "newscatcher" : "gdelt";
  const cacheIsFresh = cached && Number(cacheRow.expires_at) > now;
  if (cacheIsFresh && cached.provider === preferredProvider) {
    return cachedResponse(cacheRow, cached, false);
  }

  const staleCached = cached ? cachedResponse(cacheRow, cached, true) : null;
  const errors = [];
  let newscatcherFailure = null;

  if (newscatcherApiKey) {
    const result = await fetchNewsCatcher(db, slug, name, newscatcherApiKey);
    if (result.ok) return result;
    newscatcherFailure = result;
    errors.push(result);
  }

  const gdelt = await fetchGdelt(db, slug, name);
  if (gdelt.ok) return gdelt;
  errors.push(gdelt);

  if (staleCached) {
    return {
      ...staleCached,
      retryAfterSeconds: Math.max(...errors.map(item => item.retryAfterSeconds || 0), 0)
    };
  }

  const lastFailure = errors[errors.length - 1] || newscatcherFailure;
  return {
    news: [],
    newsStatus: "temporarily_unavailable",
    newsStale: false,
    provider: preferredProvider,
    newsCachedAt: null,
    retryAfterSeconds: lastFailure?.retryAfterSeconds || null
  };
}

export async function onRequestGet({ request, env, params }) {
  const slug = String(params.slug || "");
  const name = cleanName(new URL(request.url).searchParams.get("name"));
  if (!validPersonSlug(slug) || name.length < 2) {
    return json({ error: "A valid person slug and public profile name are required." }, 400);
  }

  const newsResult = env.RICHDB
    ? await getPersonNews(env.RICHDB, slug, name, env.NEWSCATCHER_API_KEY || "")
    : { news: [], newsStatus: "not_configured", newsStale: false, provider: env.NEWSCATCHER_API_KEY ? "newscatcher" : "gdelt" };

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

  const newsSource = NEWS_SOURCES[newsResult.provider] || NEWS_SOURCES.gdelt;
  return json({
    slug,
    name,
    checkedAt: new Date().toISOString(),
    newsStatus: newsResult.newsStatus,
    newsStale: newsResult.newsStale,
    newsCachedAt: newsResult.newsCachedAt || null,
    retryAfterSeconds: newsResult.retryAfterSeconds || null,
    newsSource,
    news: newsResult.news,
    eventsStatus,
    events
  }, 200, { "cache-control": "public, max-age=180, s-maxage=180, stale-while-revalidate=300" });
}
