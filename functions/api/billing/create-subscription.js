import { json, sameOrigin, getMembership, hasPremiumAccess, razorpayRequest } from "../../_lib/auth.js";
import { consumeAuthRateLimit } from "../../_lib/local_auth.js";

const EMAIL_RE = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/;
const APPROVED_AMOUNT_PAISE = 2800;

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (!env.RICHDB) return json({ error: "Subscription storage is unavailable." }, 503);

  const configured = env.MEMBERSHIP_LAUNCH_ENABLED === "true" &&
    env.PREMIUM_FEATURES_LIVE === "true" &&
    env.RAZORPAY_KEY_ID &&
    env.RAZORPAY_KEY_SECRET &&
    env.RAZORPAY_PLAN_ID &&
    env.RAZORPAY_WEBHOOK_SECRET;
  if (!configured) {
    return json({ error: "RICHLIST's ₹28/month checkout is not live yet. No payment or account has been created." }, 503);
  }

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (Number.isFinite(contentLength) && contentLength > 4096) return json({ error: "Request is too large." }, 413);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const fullName = typeof body.fullName === "string" ? body.fullName.trim().replace(/\\s+/g, " ").slice(0, 120) : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (fullName.length < 2 || fullName.length > 120) return json({ error: "Enter your full name." }, 400);
  if (email.length > 254 || !EMAIL_RE.test(email)) return json({ error: "Enter a valid email address." }, 400);

  const now = Math.floor(Date.now() / 1000);
  const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
  try {
    const emailAllowed = await consumeAuthRateLimit(env.RICHDB, "paid_checkout_email", email, 3, 3600, now);
    const ipAllowed = await consumeAuthRateLimit(env.RICHDB, "paid_checkout_ip", clientIp, 10, 3600, now);
    if (!emailAllowed || !ipAllowed) return json({ error: "Too many checkout attempts. Please try again later." }, 429);
  } catch {
    return json({ error: "Checkout protection is temporarily unavailable. Please retry later." }, 503);
  }

  const existingUser = await env.RICHDB.prepare(
    "SELECT id FROM users WHERE email = ? COLLATE NOCASE LIMIT 1"
  ).bind(email).first();
  if (existingUser) {
    const existingMembership = await getMembership(env.RICHDB, existingUser.id);
    if (hasPremiumAccess(existingMembership)) {
      return json({ error: "This email already has an active RICHLIST Premium subscription. Sign in to your account." }, 409);
    }
  }

  try {
    const pending = await env.RICHDB.prepare(
      "SELECT razorpay_subscription_id, plan_id, status, created_at FROM pending_subscriptions " +
      "WHERE email = ? COLLATE NOCASE AND payment_verified_at IS NULL " +
      "AND status IN ('created','authenticated','pending','active','payment_review_required') " +
      "AND created_at > ? ORDER BY created_at DESC LIMIT 1"
    ).bind(email, now - 30 * 24 * 60 * 60).first();

    if (pending && pending.plan_id === env.RAZORPAY_PLAN_ID) {
      return json({
        subscriptionId: pending.razorpay_subscription_id,
        keyId: env.RAZORPAY_KEY_ID,
        reused: true,
        pricePaise: APPROVED_AMOUNT_PAISE
      });
    }

    const plan = await razorpayRequest(env, "/plans/" + encodeURIComponent(env.RAZORPAY_PLAN_ID));
    const item = plan.item || {};
    const amount = Number(item.amount);
    const currency = String(item.currency || "").toUpperCase();
    const hasSeparateTax = item.tax_inclusive !== true && (
      Number(item.tax_rate || 0) > 0 ||
      Boolean(item.tax_id) ||
      Boolean(item.tax_group_id)
    );
    if (plan.period !== "monthly" || Number(plan.interval) !== 1 ||
        amount !== APPROVED_AMOUNT_PAISE || currency !== "INR" || hasSeparateTax) {
      return json({
        error: "The Razorpay plan must have a final ₹28 INR monthly amount. Separate taxes or additional charges are not accepted."
      }, 409);
    }

    const subscription = await razorpayRequest(env, "/subscriptions", "POST", {
      plan_id: env.RAZORPAY_PLAN_ID,
      total_count: 360,
      quantity: 1,
      customer_notify: true,
      notes: {
        richlist_email: email,
        richlist_full_name: fullName,
        richlist_plan_key: "premium_monthly_inr_28"
      }
    });

    const createdAt = Math.floor(Date.now() / 1000);
    try {
      await env.RICHDB.prepare(
        "INSERT INTO pending_subscriptions (razorpay_subscription_id, email, full_name, plan_id, status, created_at, updated_at) " +
        "VALUES (?, ?, ?, ?, ?, ?, ?) " +
        "ON CONFLICT(razorpay_subscription_id) DO UPDATE SET email=excluded.email, full_name=excluded.full_name, " +
        "plan_id=excluded.plan_id, status=excluded.status, updated_at=excluded.updated_at"
      ).bind(
        subscription.id,
        email,
        fullName,
        subscription.plan_id || env.RAZORPAY_PLAN_ID,
        subscription.status || "created",
        createdAt,
        createdAt
      ).run();
    } catch {
      // Never hand a checkout reference to the browser if its matching pending record was not saved.
      try {
        await razorpayRequest(
          env,
          "/subscriptions/" + encodeURIComponent(subscription.id) + "/cancel",
          "POST",
          { cancel_at_cycle_end: false }
        );
      } catch {}
      return json({ error: "The subscription could not be safely recorded. No RICHLIST account was created; please contact support before retrying." }, 503);
    }

    return json({
      subscriptionId: subscription.id,
      keyId: env.RAZORPAY_KEY_ID,
      reused: false,
      pricePaise: APPROVED_AMOUNT_PAISE
    });
  } catch (error) {
    return json({ error: error.message || "Could not start the ₹28/month subscription." }, 502);
  }
}
