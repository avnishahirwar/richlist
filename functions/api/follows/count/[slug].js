import { json } from "../../../_lib/auth.js";

export async function onRequestGet({ params, env }) {
  const slug = params.slug;
  if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return json({ error: "Invalid profile slug." }, 400);
  }

  const count = await env.RICHDB.prepare(
    "SELECT COUNT(*) AS follower_count FROM follows WHERE billionaire_slug = ?"
  ).bind(slug).first();

  return json(
    { slug, followerCount: Number(count?.follower_count || 0) },
    200,
    { "cache-control": "public, max-age=30, s-maxage=30" }
  );
}
