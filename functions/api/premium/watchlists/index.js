import { json, sameOrigin } from "../../../../_lib/auth.js";
import { requirePremium } from "../../../../_lib/premium_access.js";
import { validateWatchlistName } from "../../../../_lib/watchlists.js";

export async function onRequestGet({ request, env }) {
  const access = await requirePremium(request, env, "PREMIUM_WATCHLISTS_LIVE");
  if (access.response) return access.response;

  const rows = await env.RICHDB.prepare(
    "SELECT w.id, w.name, w.description, w.created_at, w.updated_at, " +
    "(SELECT COUNT(*) FROM premium_watchlist_items i WHERE i.watchlist_id = w.id) AS item_count " +
    "FROM premium_watchlists w WHERE w.user_id = ? ORDER BY w.updated_at DESC"
  ).bind(access.user.id).all();
  return json({ ok: true, watchlists: rows.results || [] });
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const access = await requirePremium(request, env, "PREMIUM_WATCHLISTS_LIVE");
  if (access.response) return access.response;

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const name = validateWatchlistName(body?.name);
  const description = typeof body?.description === "string" ? body.description.trim().slice(0, 160) : "";
  if (!name) return json({ error: "Watchlist names must be 2–60 characters." }, 400);

  const current = await env.RICHDB.prepare(
    "SELECT COUNT(*) AS count FROM premium_watchlists WHERE user_id = ?"
  ).bind(access.user.id).first();
  if (Number(current?.count || 0) >= 20) return json({ error: "A maximum of 20 personal watchlists is allowed." }, 409);

  const id = crypto.randomUUID();
  const now = Math.floor(Date.now() / 1000);
  try {
    await env.RICHDB.prepare(
      "INSERT INTO premium_watchlists (id, user_id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(id, access.user.id, name, description, now, now).run();
    return json({ ok: true, watchlist: { id, name, description, created_at: now, updated_at: now, item_count: 0 } }, 201);
  } catch (error) {
    if (/unique|constraint/i.test(String(error?.message || ""))) return json({ error: "You already have a watchlist with that name." }, 409);
    return json({ error: "The watchlist could not be created." }, 500);
  }
}
