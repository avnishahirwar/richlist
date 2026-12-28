const SITE_ORIGIN = "https://richlist.pages.dev";
const GDELT_REFRESH_URL = SITE_ORIGIN + "/api/person-updates/";
const PUSH_HOSTS = new Set([
  "fcm.googleapis.com",
  "android.googleapis.com",
  "updates.push.services.mozilla.com",
  "push.services.mozilla.com",
  "web.push.apple.com"
]);
const PUSH_HOST_SUFFIXES = [".push.apple.com", ".push.services.mozilla.com", ".notify.windows.com"];

function base64Url(value) {
  const bytes = value instanceof Uint8Array ? value : new TextEncoder().encode(String(value));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function safePushEndpoint(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (!PUSH_HOSTS.has(host) && !PUSH_HOST_SUFFIXES.some(suffix => host.endsWith(suffix))) return null;
    return url;
  } catch {
    return null;
  }
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(value)));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function vapidAuthorization(origin, env, tokenCache) {
  if (tokenCache.has(origin)) return tokenCache.get(origin);
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const claims = base64Url(JSON.stringify({
    aud: origin,
    exp: now + 12 * 60 * 60,
    sub: env.VAPID_SUBJECT
  }));
  const unsigned = header + "." + claims;
  const jwk = JSON.parse(env.VAPID_PRIVATE_JWK);
  const privateKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
  const signature = new Uint8Array(await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    new TextEncoder().encode(unsigned)
  ));
  const jwt = unsigned + "." + base64Url(signature);
  const authorization = "vapid t=" + jwt + ", k=" + env.VAPID_PUBLIC_KEY;
  tokenCache.set(origin, authorization);
  return authorization;
}

async function sendPush(endpointValue, env, tokenCache) {
  const endpoint = safePushEndpoint(endpointValue);
  if (!endpoint) return { ok: false, expired: true };
  try {
    const authorization = await vapidAuthorization(endpoint.origin, env, tokenCache);
    // Empty Web Push messages are intentional. The service worker fetches the
    // signed-in user's latest aggregate feed and builds a private notification.
    const response = await fetch(endpoint.toString(), {
      method: "POST",
      headers: {
        Authorization: authorization,
        TTL: "300",
        Urgency: "normal"
      },
      body: ""
    });
    if (response.status === 404 || response.status === 410) return { ok: false, expired: true };
    return { ok: response.ok || response.status === 201 || response.status === 202, expired: false };
  } catch {
    return { ok: false, expired: false };
  }
}

function unpackArticles(value) {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    if (Array.isArray(parsed)) return parsed;
    return Array.isArray(parsed?.articles) ? parsed.articles : [];
  } catch {
    return [];
  }
}

async function getNextNewsSlug(db) {
  const cursor = await db.prepare(
    "SELECT last_slug FROM push_scheduler_state WHERE state_key='news_cursor' LIMIT 1"
  ).first();
  const lastSlug = cursor?.last_slug || "";
  let row = await db.prepare(
    "SELECT DISTINCT f.billionaire_slug AS slug FROM follows f " +
    "JOIN follow_alert_preferences p ON p.user_id=f.user_id AND p.billionaire_slug=f.billionaire_slug " +
    "WHERE p.push_enabled=1 AND p.news_enabled=1 AND f.billionaire_slug>? " +
    "ORDER BY f.billionaire_slug LIMIT 1"
  ).bind(lastSlug).first();
  if (!row) {
    row = await db.prepare(
      "SELECT DISTINCT f.billionaire_slug AS slug FROM follows f " +
      "JOIN follow_alert_preferences p ON p.user_id=f.user_id AND p.billionaire_slug=f.billionaire_slug " +
      "WHERE p.push_enabled=1 AND p.news_enabled=1 ORDER BY f.billionaire_slug LIMIT 1"
    ).first();
  }
  if (row?.slug) {
    await db.prepare(
      "UPDATE push_scheduler_state SET last_slug=?,updated_at=? WHERE state_key='news_cursor'"
    ).bind(row.slug, Math.floor(Date.now() / 1000)).run();
  }
  return row?.slug || null;
}

async function sendToFollowers(db, slug, itemType, items, env, tokenCache, budget) {
  if (!Array.isArray(items) || !items.length) return 0;
  const preferenceColumn = itemType === "news" ? "news_enabled" : "events_enabled";
  const rows = await db.prepare(
    "SELECT f.user_id,s.endpoint_hash,s.endpoint FROM follows f " +
    "JOIN follow_alert_preferences p ON p.user_id=f.user_id AND p.billionaire_slug=f.billionaire_slug " +
    "JOIN push_subscriptions s ON s.user_id=f.user_id " +
    "WHERE f.billionaire_slug=? AND p.push_enabled=1 AND p." + preferenceColumn + "=1"
  ).bind(slug).all();

  const grouped = new Map();
  for (const row of rows.results || []) {
    if (!grouped.has(row.user_id)) grouped.set(row.user_id, []);
    grouped.get(row.user_id).push(row);
  }

  let deliveries = 0;
  for (const [userId, subscriptions] of grouped) {
    const hashes = await Promise.all(items.map(item => sha256Hex(item.id)));
    const placeholders = hashes.map(() => "?").join(",");
    const existingRows = hashes.length
      ? await db.prepare(
          "SELECT item_id FROM push_alert_log WHERE user_id=? AND item_type=? AND item_id IN (" + placeholders + ")"
        ).bind(userId, itemType, ...hashes).all()
      : { results: [] };
    const existing = new Set((existingRows.results || []).map(row => row.item_id));
    const pending = hashes.filter(itemHash => !existing.has(itemHash));
    if (!pending.length || budget.remaining <= 0) continue;

    const selected = subscriptions.slice(0, budget.remaining);
    budget.remaining -= selected.length;
    const results = await Promise.all(selected.map(async subscription => {
      const result = await sendPush(subscription.endpoint, env, tokenCache);
      if (result.expired) {
        await db.prepare(
          "DELETE FROM push_subscriptions WHERE endpoint_hash=?"
        ).bind(subscription.endpoint_hash).run();
      }
      return result;
    }));
    const delivered = results.some(result => result.ok);
    if (!delivered) continue;

    const now = Math.floor(Date.now() / 1000);
    await Promise.all(pending.map(item => db.prepare(
      "INSERT OR IGNORE INTO push_alert_log (user_id,person_slug,item_type,item_id,delivered_at) VALUES (?,?,?,?,?)"
    ).bind(userId, slug, itemType, item.itemHash, now).run()));
    deliveries++;
  }
  return deliveries;
}

async function processRecentEvents(db, env, tokenCache, budget) {
  const now = new Date().toISOString();
  const cutoff = Math.floor(Date.now() / 1000) - 180;
  const result = await db.prepare(
    "SELECT event_id,person_slug,title FROM person_events " +
    "WHERE status='published' AND starts_at>=? AND updated_at>=? " +
    "ORDER BY updated_at DESC LIMIT 10"
  ).bind(now, cutoff).all();

  let deliveries = 0;
  const bySlug = new Map();
  for (const row of result.results || []) {
    if (!bySlug.has(row.person_slug)) bySlug.set(row.person_slug, []);
    bySlug.get(row.person_slug).push({ id: row.event_id, title: row.title });
  }
  for (const [slug, items] of bySlug) {
    deliveries += await sendToFollowers(db, slug, "event", items, env, tokenCache, budget);
    if (budget.remaining <= 0) break;
  }
  return deliveries;
}

async function refreshOneFollowedPerson(db, env, tokenCache, budget) {
  if (budget.remaining <= 0) return 0;
  const slug = await getNextNewsSlug(db);
  if (!slug) return 0;

  const before = await db.prepare(
    "SELECT articles_json FROM person_news_cache WHERE person_slug=? LIMIT 1"
  ).bind(slug).first();
  if (!before) {
    // Let the normal profile page create the first news cache. This avoids
    // sending a burst of historical headlines as "new" when push is enabled.
    return 0;
  }

  const directoryResponse = await fetch(SITE_ORIGIN + "/data/billionaires.json", {
    cf: { cacheTtl: 3600, cacheEverything: true }
  });
  if (!directoryResponse.ok) return 0;
  const profiles = await directoryResponse.json();
  const profile = Array.isArray(profiles)
    ? profiles.find(item => item?.slug === slug && item?.status === "published")
    : null;
  if (!profile?.name) return 0;

  const url = GDELT_REFRESH_URL + encodeURIComponent(slug) +
    "?name=" + encodeURIComponent(profile.name) +
    "&push-cron=" + Math.floor(Date.now() / 60000);
  const response = await fetch(url, {
    cache: "no-store",
    headers: { accept: "application/json", "cache-control": "no-cache" },
    cf: { cacheTtl: 0, cacheEverything: false }
  });
  if (!response.ok) return 0;
  const data = await response.json();
  if (data.newsStatus !== "available" || !Array.isArray(data.news)) return 0;

  const oldIds = new Set(unpackArticles(before.articles_json).map(item => String(item.id || item.url || "")).filter(Boolean));
  const fresh = data.news.filter(item => {
    const id = String(item.id || item.url || "");
    return id && !oldIds.has(id) && /^https:\/\//i.test(item.url || "");
  }).slice(0, 5);
  if (!fresh.length) return 0;

  return await sendToFollowers(
    db,
    slug,
    "news",
    fresh.map(item => ({ id: String(item.id || item.url), title: item.title })),
    env,
    tokenCache,
    budget
  );
}

export default {
  async fetch() {
    return new Response("RICHLIST background alert worker", { status: 200 });
  },

  async scheduled(controller, env) {
    if (!env.RICHDB || !env.VAPID_PRIVATE_JWK || !env.VAPID_PUBLIC_KEY || !env.VAPID_SUBJECT) {
      throw new Error("RICHLIST background push is missing a required binding or VAPID secret.");
    }
    const tokenCache = new Map();
    // Bound each Cron invocation to remain well below the Free subrequest quota.
    const budget = { remaining: 20 };
    const eventDeliveries = await processRecentEvents(env.RICHDB, env, tokenCache, budget);
    const newsDeliveries = await refreshOneFollowedPerson(env.RICHDB, env, tokenCache, budget);
    console.log(JSON.stringify({
      checkedAt: new Date(controller.scheduledTime).toISOString(),
      eventDeliveryGroups: eventDeliveries,
      newsDeliveryGroups: newsDeliveries,
      pushEndpointBudgetRemaining: budget.remaining
    }));
  }
};
