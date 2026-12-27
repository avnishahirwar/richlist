import { json, sameOrigin, getSessionUser, getMembership, hasPremiumAccess, razorpayRequest } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const user = await getSessionUser(request, env);
  if (!user) return json({ error: "Sign in before subscribing." }, 401);

  const configured = env.MEMBERSHIP_LAUNCH_ENABLED === "true" &&
    env.PREMIUM_FEATURES_LIVE === "true" &&
    env.RAZORPAY_PLAN_ID && env.RAZORPAY_WEBHOOK_SECRET;
  if (!configured) {
    return json({ error: "RICHLIST Premium checkout is not live yet. No payment has been taken." }, 503);
  }

  const existing = await getMembership(env.RICHDB, user.id);
  if (hasPremiumAccess(existing)) return json({ error: "Your Premium subscription is already active." }, 409);
  if (existing && ["created", "authenticated", "pending"].includes(existing.status)) {
    return json({
      subscriptionId: existing.razorpay_subscription_id,
      keyId: env.RAZORPAY_KEY_ID,
      reused: true
    });
  }

  try {
    const plan = await razorpayRequest(env, "/plans/" + encodeURIComponent(env.RAZORPAY_PLAN_ID));
    const amount = Number(plan.item && plan.item.amount);
    const currency = String(plan.item && plan.item.currency || "").toUpperCase();
    if (plan.period !== "monthly" || Number(plan.interval) !== 1 || amount !== 99900 || currency !== "INR") {
      return json({ error: "The configured Razorpay plan is not the approved ₹999 INR monthly plan. No subscription was created." }, 409);
    }

    const subscription = await razorpayRequest(env, "/subscriptions", "POST", {
      plan_id: env.RAZORPAY_PLAN_ID,
      total_count: 360,
      quantity: 1,
      customer_notify: true,
      notes: {
        richlist_user_id: user.id,
        richlist_user_email: user.email,
        richlist_plan_key: "premium_monthly_inr_999"
      }
    });
    const now = Math.floor(Date.now() / 1000);
    await env.RICHDB.prepare(
      "INSERT INTO subscriptions (id, user_id, razorpay_subscription_id, plan_id, status, current_start, current_end, charge_at, cancel_at_cycle_end, updated_at, last_event_created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0) ON CONFLICT(razorpay_subscription_id) DO UPDATE SET status = excluded.status, current_start = excluded.current_start, current_end = excluded.current_end, charge_at = excluded.charge_at, updated_at = excluded.updated_at"
    ).bind(
      subscription.id,
      user.id,
      subscription.id,
      subscription.plan_id || env.RAZORPAY_PLAN_ID,
      subscription.status || "created",
      subscription.current_start || null,
      subscription.current_end || null,
      subscription.charge_at || null,
      now
    ).run();

    return json({ subscriptionId: subscription.id, keyId: env.RAZORPAY_KEY_ID, reused: false });
  } catch (error) {
    return json({ error: error.message || "Could not start the Razorpay subscription." }, 502);
  }
}
