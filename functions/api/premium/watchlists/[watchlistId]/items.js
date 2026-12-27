import { json, sameOrigin } from "../../../../../_lib/auth.js";
import { requirePremium } from "../../../../../_lib/premium_access.js";
import { isValidWatchlistId, validateWatchlistItem } from "../../../../../_lib/watchlists.js";

async function ownsWatchlist(db, userId, watchlistId) {
  if (!isValidWatchlistId(watchlistId)) return false;
  return Boolean(await db.prepare(
    "SELECT id FROM premium_watchlists WHERE id = ? AND user_id = ? LIMIT 1"
  ).bind(watchlistId, userId).first());
}

async function publishedItem(request, item) {
  const base = new URL(request.url);
  const path = item.itemType === "billionaire" ? "/data/billionaires.json" : "/data/companies.json";
  const response = await fetch(new URL(path, base), { headers: { accept: "application/json" } });
  if (!response.ok) return false;
  const records = await response.json();
  const list = item.itemType === "billionaire" ? records : records;
  return Array.isArray(list) && list.some(record =>
    record && record.slug === item.slug &&
    (item.itemType === "company" || record.status === "published")
  );
}

export async function onRequestGet({ request, env, params }) {
  const access = await requirePremium(request, env, "PREMIUM_WATCHLISTS_LIVE");
  if (access.response) return access.response;
  if (!await ownsWatchlist(env.RICHDB, access.user.id, params.watchlistId)) {
    return json({ error: "Watchlist not found." }, 404);
  }
  const rows = await env.RICHDB.prepare(
    "SELECT item_type, item_slug, note, created_at FROM premium_watchlist_items WHERE watchlist_id = ? ORDER BY created_at DESC"
  ).bind(params.watchlistId).all();
  return json({ ok: true, items: rows.results || [] });
}

export async function onRequestPost({ request, env, params }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const access = await requirePremium(request, env, "PREMIUM_WATCHLISTS_LIVE");
  if (access.response) return access.response;
  if (!await ownsWatchlist(env.RICHDB, access.user.id, params.watchlistId)) {
    return json({ error: "Watchlist not found." }, 404);
  }
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const item = validateWatchlistItem(body);
  if (!item) return json({ error: "Choose a published billionaire or a valid company." }, 400);
  if (!await publishedItem(request, item)) return json({ error: "That research record is not published." }, 404);

  const count = await env.RICHDB.prepare(
    "SELECT COUNT(*) AS count FROM premium_watchlist_items WHERE watchlist_id = ?"
  ).bind(params.watchlistId).first();
  if (Number(count?.count || 0) >= 100) return json({ error: "A watchlist can contain up to 100 records." }, 409);

  try {
    await env.RICHDB.prepare(
      "INSERT INTO premium_watchlist_items (watchlist_id, item_type, item_slug, note, created_at) VALUES (?, ?, ?, ?, ?) "
      + "ON CONFLICT(watchlist_id, item_type, item_slug) DO UPDATE SET note = excluded.note"
    ).bind(params.watchlistId, item.itemType, item.slug, item.note, Math.floor(Date.now() / 1000)).run();
    await env.RICHDB.prepare(
      "UPDATE premium_watchlists SET updated_at = ? WHERE id = ? AND user_id = ?"
    ).bind(Math.floor(Date.now() / 1000), params.watchlistId, access.user.id).run();
    return json({ ok: true, item }, 201);
  } catch {
    return json({ error: "The research record could not be added." }, 500);
  }
}

export async function onRequestDelete({ request, env, params }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const access = await requirePremium(request, env, "PREMIUM_WATCHLISTS_LIVE");
  if (access.response) return access.response;
  if (!await ownsWatchlist(env.RICHDB, access.user.id, params.watchlistId)) {
    return json({ error: "Watchlist not found." }, 404);
  }
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const item = validateWatchlistItem(body);
  if (!item) return json({ error: "A valid watchlist item is required." }, 400);
  await env.RICHDB.prepare(
    "DELETE FROM premium_watchlist_items WHERE watchlist_id = ? AND item_type = ? AND item_slug = ?"
  ).bind(params.watchlistId, item.itemType, item.slug).run();
  await env.RICHDB.prepare(
    "UPDATE premium_watchlists SET updated_at = ? WHERE id = ? AND user_id = ?"
  ).bind(Math.floor(Date.now() / 1000), params.watchlistId, access.user.id).run();
  return json({ ok: true });
}
