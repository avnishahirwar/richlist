import { json, sameOrigin } from "../../../../_lib/auth.js";
import { requirePremium } from "../../../../_lib/premium_access.js";
import { isValidWatchlistId, validateWatchlistName } from "../../../../_lib/watchlists.js";

export async function onRequestPatch({ request, env, params }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const access = await requirePremium(request, env, "PREMIUM_WATCHLISTS_LIVE");
  if (access.response) return access.response;
  const id = params.watchlistId;
  if (!isValidWatchlistId(id)) return json({ error: "Watchlist not found." }, 404);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const name = validateWatchlistName(body?.name);
  if (!name) return json({ error: "Watchlist names must be 2–60 characters." }, 400);
  try {
    const result = await env.RICHDB.prepare(
      "UPDATE premium_watchlists SET name = ?, updated_at = ? WHERE id = ? AND user_id = ?"
    ).bind(name, Math.floor(Date.now() / 1000), id, access.user.id).run();
    if (!result.meta?.changes) return json({ error: "Watchlist not found." }, 404);
    return json({ ok: true, id, name });
  } catch (error) {
    if (/unique|constraint/i.test(String(error?.message || ""))) return json({ error: "You already have a watchlist with that name." }, 409);
    return json({ error: "The watchlist could not be renamed." }, 500);
  }
}

export async function onRequestDelete({ request, env, params }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const access = await requirePremium(request, env, "PREMIUM_WATCHLISTS_LIVE");
  if (access.response) return access.response;
  const id = params.watchlistId;
  if (!isValidWatchlistId(id)) return json({ error: "Watchlist not found." }, 404);
  const result = await env.RICHDB.prepare(
    "DELETE FROM premium_watchlists WHERE id = ? AND user_id = ?"
  ).bind(id, access.user.id).run();
  if (!result.meta?.changes) return json({ error: "Watchlist not found." }, 404);
  return json({ ok: true });
}
