import { json, sameOrigin } from "../../_lib/auth.js";
import { requirePremium } from "../../_lib/premium_access.js";

function validSlug(value) {
  return typeof value === "string" &&
    value.length >= 2 &&
    value.length <= 100 &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

export async function onRequestGet({ request, env }) {
  const access = await requirePremium(request, env, "PREMIUM_FOLLOWS_LIVE");
  if (access.response) return access.response;

  const rows = await env.RICHDB.prepare(
    "SELECT billionaire_slug, created_at FROM follows WHERE user_id = ? ORDER BY created_at DESC"
  ).bind(access.user.id).all();

  return json({
    follows: (rows.results || []).map(row => ({
      slug: row.billionaire_slug,
      followedAt: row.created_at
    }))
  }, 200, { "cache-control": "private, no-store" });
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const access = await requirePremium(request, env, "PREMIUM_FOLLOWS_LIVE");
  if (access.response) return access.response;

  let body;
  try { body = await request.json(); } catch {
    return json({ error: "Invalid request body." }, 400);
  }

  const slug = body.slug;
  const action = body.action;
  if (!validSlug(slug) || !["follow", "unfollow"].includes(action)) {
    return json({ error: "A valid profile and follow action are required." }, 400);
  }

  if (action === "follow") {
    await env.RICHDB.prepare(
      "INSERT INTO follows (user_id, billionaire_slug, created_at) VALUES (?, ?, ?) ON CONFLICT(user_id, billionaire_slug) DO NOTHING"
    ).bind(access.user.id, slug, Math.floor(Date.now() / 1000)).run();
  } else {
    await env.RICHDB.prepare(
      "DELETE FROM follows WHERE user_id = ? AND billionaire_slug = ?"
    ).bind(access.user.id, slug).run();
  }

  const count = await env.RICHDB.prepare(
    "SELECT COUNT(*) AS follower_count FROM follows WHERE billionaire_slug = ?"
  ).bind(slug).first();

  return json({
    ok: true,
    following: action === "follow",
    followerCount: Number(count?.follower_count || 0)
  });
}
