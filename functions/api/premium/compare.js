import {
  json,
  sameOrigin,
  getSessionUser,
  getMembership,
  hasPremiumAccess
} from "../../_lib/auth.js";
import { buildComparison } from "../../_lib/premium_compare.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) {
    return json({ error: "Request origin is not allowed." }, 403);
  }

  if (env.PREMIUM_FEATURES_LIVE !== "true" || env.PREMIUM_COMPARE_LIVE !== "true") {
    return json({
      error: "The Premium Comparison Lab is not released yet. Checkout and paid access remain disabled."
    }, 503);
  }

  const user = await getSessionUser(request, env);
  if (!user) {
    return json({ error: "Sign in to use Premium research tools." }, 401);
  }

  const subscription = await getMembership(env.RICHDB, user.id);
  if (!hasPremiumAccess(subscription)) {
    return json({ error: "An active, paid RICHLIST Premium subscription is required." }, 402);
  }

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > 4096) {
    return json({ error: "Request is too large." }, 413);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid comparison request." }, 400);
  }

  try {
    const dataUrl = new URL("/data/billionaires.json", request.url);
    const dataResponse = await fetch(dataUrl, {
      headers: { accept: "application/json" }
    });
    if (!dataResponse.ok) {
      return json({ error: "Published research data is temporarily unavailable." }, 503);
    }

    const records = await dataResponse.json();
    const comparison = buildComparison(records, body?.slugs);
    return json({ ok: true, ...comparison });
  } catch (error) {
    return json({ error: error.message || "Could not build this comparison." }, 400);
  }
}
