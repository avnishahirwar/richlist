import { json, sameOrigin, getSessionUser } from "../../_lib/auth.js";

function validSlug(value) {
  return typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

async function getFollowedUser(request, env, slug) {
  const user = await getSessionUser(request, env);
  if (!user) return { response: json({ error: "Sign in to manage alerts for followed people." }, 401) };
  const followed = await env.RICHDB.prepare(
    "SELECT 1 AS followed FROM follows WHERE user_id=? AND billionaire_slug=? LIMIT 1"
  ).bind(user.id, slug).first();
  if (!followed) return { response: json({ error: "Follow this person before changing alert preferences." }, 403) };
  return { user };
}

function shape(row) {
  return {
    newsEnabled: row ? row.news_enabled === 1 : true,
    eventsEnabled: row ? row.events_enabled === 1 : true,
    browserEnabled: row ? row.browser_enabled === 1 : false,
    pushEnabled: row ? row.push_enabled === 1 : false
  };
}

export async function onRequestGet({ request, env }) {
  const slug = new URL(request.url).searchParams.get("slug") || "";
  if (!validSlug(slug)) return json({ error: "A valid person slug is required." }, 400);
  const access = await getFollowedUser(request, env, slug);
  if (access.response) return access.response;

  const row = await env.RICHDB.prepare(
    "SELECT news_enabled,events_enabled,browser_enabled,push_enabled " +
    "FROM follow_alert_preferences WHERE user_id=? AND billionaire_slug=? LIMIT 1"
  ).bind(access.user.id, slug).first();

  return json({ slug, preferences: shape(row) });
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const user = await getSessionUser(request, env);
  if (!user) return json({ error: "Sign in to manage alerts for followed people." }, 401);

  let body;
  try { body = await request.json(); }
  catch { return json({ error: "A valid JSON request body is required." }, 400); }

  const slug = body?.slug;
  const values = [body?.newsEnabled, body?.eventsEnabled, body?.browserEnabled];
  const pushEnabled = typeof body?.pushEnabled === "boolean" ? body.pushEnabled : null;
  if (!validSlug(slug) || values.some(value => typeof value !== "boolean")) {
    return json({ error: "A valid person slug and three boolean alert preferences are required." }, 400);
  }

  const followed = await env.RICHDB.prepare(
    "SELECT 1 AS followed FROM follows WHERE user_id=? AND billionaire_slug=? LIMIT 1"
  ).bind(user.id, slug).first();
  if (!followed) return json({ error: "Follow this person before changing alert preferences." }, 403);

  // Older clients omit pushEnabled; preserve the stored choice during rollout.
  const previous = await env.RICHDB.prepare(
    "SELECT push_enabled FROM follow_alert_preferences WHERE user_id=? AND billionaire_slug=? LIMIT 1"
  ).bind(user.id, slug).first();
  const pushValue = pushEnabled === null ? Number(previous?.push_enabled || 0) : (pushEnabled ? 1 : 0);
  const now = Math.floor(Date.now() / 1000);
  await env.RICHDB.prepare(
    "INSERT INTO follow_alert_preferences " +
    "(user_id,billionaire_slug,news_enabled,events_enabled,browser_enabled,push_enabled,updated_at) " +
    "VALUES (?,?,?,?,?,?,?) ON CONFLICT(user_id,billionaire_slug) DO UPDATE SET " +
    "news_enabled=excluded.news_enabled,events_enabled=excluded.events_enabled," +
    "browser_enabled=excluded.browser_enabled,push_enabled=excluded.push_enabled,updated_at=excluded.updated_at"
  ).bind(user.id, slug, values[0] ? 1 : 0, values[1] ? 1 : 0, values[2] ? 1 : 0, pushValue, now).run();

  return json({
    ok: true,
    slug,
    preferences: {
      newsEnabled: values[0],
      eventsEnabled: values[1],
      browserEnabled: values[2],
      pushEnabled: pushValue === 1
    }
  });
}
