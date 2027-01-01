import { json } from "../../_lib/auth.js";
import { requirePremium } from "../../_lib/premium_access.js";

function safeHttpsUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname ? url.href : null;
  } catch {
    return null;
  }
}

function readCachedArticles(row) {
  if (!row || typeof row.articles_json !== "string") return [];
  try {
    const payload = JSON.parse(row.articles_json);
    const source = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.articles)
        ? payload.articles
        : [];
    const seen = new Set();
    return source.slice(0, 20).flatMap(item => {
      const url = safeHttpsUrl(item?.url);
      const title = typeof item?.title === "string" ? item.title.trim().slice(0, 300) : "";
      if (!url || title.length < 8 || seen.has(url)) return [];
      seen.add(url);
      return [{
        id: String(item.id || url).slice(0, 220),
        title,
        url,
        publishedAt: item.publishedAt || null,
        indexedAt: item.indexedAt || null,
        sourceName: typeof item.sourceName === "string" ? item.sourceName.slice(0, 120) : "",
        domain: typeof item.domain === "string" ? item.domain.slice(0, 120) : ""
      }];
    });
  } catch {
    return [];
  }
}

export async function onRequestGet({ request, env }) {
  const access = await requirePremium(request, env, "PREMIUM_FOLLOWS_LIVE");
  if (access.response) return access.response;
  const user = access.user;
  if (!env.RICHDB) {
    return json({ error: "The RICHLIST updates database is not configured." }, 503);
  }

  try {
    const followedResult = await env.RICHDB.prepare(
      "SELECT f.billionaire_slug AS slug,f.created_at AS followed_at," +
      "COALESCE(p.news_enabled,1) AS news_enabled," +
      "COALESCE(p.events_enabled,1) AS events_enabled," +
      "COALESCE(p.browser_enabled,0) AS browser_enabled," +
      "COALESCE(p.push_enabled,0) AS push_enabled " +
      "FROM follows f LEFT JOIN follow_alert_preferences p " +
      "ON p.user_id=f.user_id AND p.billionaire_slug=f.billionaire_slug " +
      "WHERE f.user_id=? ORDER BY f.created_at DESC LIMIT 100"
    ).bind(user.id).all();

    const followedRows = followedResult.results || [];
    if (!followedRows.length) {
      return json({ checkedAt: new Date().toISOString(), follows: [] });
    }

    const slugs = followedRows.map(row => row.slug);
    const placeholders = slugs.map(() => "?").join(",");
    const now = Date.now();
    const nowIso = new Date(now).toISOString();

    const [cacheResult, eventResult] = await Promise.all([
      env.RICHDB.prepare(
        "SELECT person_slug,person_name,articles_json,cached_at,expires_at " +
        "FROM person_news_cache WHERE person_slug IN (" + placeholders + ")"
      ).bind(...slugs).all(),
      env.RICHDB.prepare(
        "SELECT event_id,person_slug,title,description,starts_at,ends_at,time_zone," +
        "venue,location,event_url,source_name,source_url,verified_at " +
        "FROM person_events WHERE person_slug IN (" + placeholders + ") " +
        "AND status='published' AND starts_at>=? ORDER BY starts_at ASC LIMIT 200"
      ).bind(...slugs, nowIso).all()
    ]);

    const caches = new Map((cacheResult.results || []).map(row => [row.person_slug, row]));
    const eventsBySlug = new Map();
    for (const row of eventResult.results || []) {
      if (Date.parse(row.starts_at) < now) continue;
      const eventUrl = safeHttpsUrl(row.event_url);
      const sourceUrl = safeHttpsUrl(row.source_url);
      if (!eventUrl || !sourceUrl) continue;
      const event = {
        id: row.event_id,
        title: row.title,
        description: row.description,
        startsAt: row.starts_at,
        endsAt: row.ends_at,
        timeZone: row.time_zone || "UTC",
        venue: row.venue,
        location: row.location,
        eventUrl,
        sourceName: row.source_name,
        sourceUrl,
        verifiedAt: row.verified_at
      };
      if (!eventsBySlug.has(row.person_slug)) eventsBySlug.set(row.person_slug, []);
      eventsBySlug.get(row.person_slug).push(event);
    }

    const follows = followedRows.map(row => {
      const cached = caches.get(row.slug);
      const news = readCachedArticles(cached);
      return {
        slug: row.slug,
        followedAt: Number(row.followed_at) || null,
        preferences: {
          newsEnabled: row.news_enabled === 1,
          eventsEnabled: row.events_enabled === 1,
          browserEnabled: row.browser_enabled === 1,
          pushEnabled: row.push_enabled === 1
        },
        newsStatus: cached ? (news.length ? "available" : "empty") : "not_cached",
        newsStale: cached ? Number(cached.expires_at) <= now : false,
        newsCachedAt: cached && Number.isFinite(Number(cached.cached_at))
          ? new Date(Number(cached.cached_at)).toISOString()
          : null,
        newsProvider: cached
          ? (() => {
              try {
                const parsed = JSON.parse(cached.articles_json);
                return Array.isArray(parsed) ? "gdelt" : parsed?.provider || "news index";
              } catch {
                return "news index";
              }
            })()
          : null,
        news,
        events: eventsBySlug.get(row.slug) || []
      };
    });

    return json({
      checkedAt: new Date().toISOString(),
      follows
    }, 200, { "cache-control": "private, no-store" });
  } catch {
    return json({ error: "Your followed updates could not be loaded. Please try again later." }, 503);
  }
}
