import { json } from "../../_lib/auth.js";

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  if (origin && origin !== url.origin) return json({ error: "Request origin is not allowed." }, 403);
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return json({ error: "Request origin is not allowed." }, 403);
  }
  if (!env.RICHDB) return json({ error: "Subscription status is unavailable." }, 503);

  const subscriptionId = String(url.searchParams.get("subscription_id") || "");
  if (!/^sub_[A-Za-z0-9]+$/.test(subscriptionId)) {
    return json({ error: "A valid subscription reference is required." }, 400);
  }

  const row = await env.RICHDB.prepare(
    "SELECT p.status, p.payment_verified_at, s.user_id " +
    "FROM pending_subscriptions p LEFT JOIN subscriptions s " +
    "ON s.razorpay_subscription_id = p.razorpay_subscription_id " +
    "WHERE p.razorpay_subscription_id = ? LIMIT 1"
  ).bind(subscriptionId).first();

  if (!row) return json({ error: "The subscription reference was not found." }, 404);
  const paymentVerified = Boolean(row.payment_verified_at && row.user_id);
  return json({
    ok: true,
    paymentVerified,
    accountReady: paymentVerified,
    status: String(row.status || "pending")
  });
}
