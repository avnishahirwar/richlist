import { json, verifyRazorpayWebhook, sha256Hex } from "../../_lib/auth.js";

const APPROVED_AMOUNT_PAISE = 2800;

export async function onRequestPost({ request, env }) {
  if (!env.RAZORPAY_WEBHOOK_SECRET || !env.RICHDB) return json({ error: "Webhook is not configured." }, 503);
  const rawBody = await request.text();
  const signature = request.headers.get("X-Razorpay-Signature") || "";
  const valid = await verifyRazorpayWebhook(rawBody, signature, env.RAZORPAY_WEBHOOK_SECRET);
  if (!valid) return json({ error: "Invalid webhook signature." }, 401);

  let event;
  try { event = JSON.parse(rawBody); } catch { return json({ error: "Invalid JSON payload." }, 400); }
  const entity = event && event.payload && event.payload.subscription && event.payload.subscription.entity;
  if (!entity || !entity.id) return json({ ok: true, ignored: true });

  const payment = event?.payload?.payment?.entity || null;
  const eventId = request.headers.get("x-razorpay-event-id") || await sha256Hex(rawBody);
  const eventType = String(event.event || "unknown").slice(0, 120);
  const status = statusFromEvent(eventType, entity.status);
  const now = Math.floor(Date.now() / 1000);
  const eventCreated = Number(event.created || now);
  const payloadHash = await sha256Hex(rawBody);

  try {
    const pending = await env.RICHDB.prepare(
      "SELECT razorpay_subscription_id, email, full_name, plan_id, payment_verified_at " +
      "FROM pending_subscriptions WHERE razorpay_subscription_id = ? LIMIT 1"
    ).bind(entity.id).first();
    const existing = await env.RICHDB.prepare(
      "SELECT user_id FROM subscriptions WHERE razorpay_subscription_id = ? LIMIT 1"
    ).bind(entity.id).first();

    let userId = existing?.user_id || null;
    let paymentVerified = false;
    let statementsToCreateUser = null;

    if (pending && !pending.payment_verified_at && eventType === "subscription.charged") {
      const capturedFirstCharge = payment &&
        payment.status === "captured" &&
        Number(payment.amount) === APPROVED_AMOUNT_PAISE &&
        String(payment.currency || "").toUpperCase() === "INR" &&
        (!payment.subscription_id || payment.subscription_id === entity.id) &&
        entity.plan_id === pending.plan_id &&
        pending.plan_id === env.RAZORPAY_PLAN_ID;

      if (capturedFirstCharge) {
        const user = await env.RICHDB.prepare(
          "SELECT id FROM users WHERE email = ? COLLATE NOCASE LIMIT 1"
        ).bind(pending.email).first();

        if (user?.id) {
          userId = user.id;
        } else {
          // Keep account insertion in the same atomic D1 batch as its paid subscription entitlement.
          userId = crypto.randomUUID();
          statementsToCreateUser = env.RICHDB.prepare(
            "INSERT OR IGNORE INTO users (id, google_sub, email, full_name, avatar_url, created_at, auth_provider) " +
            "VALUES (?, ?, ?, ?, '', ?, 'email_otp')"
          ).bind(userId, "paid_subscription:" + entity.id, pending.email, pending.full_name || "", now);
        }
        paymentVerified = true;
      } else {
        await env.RICHDB.prepare(
          "UPDATE pending_subscriptions SET status = 'payment_review_required', updated_at = ? " +
          "WHERE razorpay_subscription_id = ? AND payment_verified_at IS NULL"
        ).bind(now, entity.id).run();
      }
    } else if (pending && !pending.payment_verified_at) {
      // Authorisation/activation alone does not create a user or grant an account.
      await env.RICHDB.prepare(
        "UPDATE pending_subscriptions SET status = ?, updated_at = ? " +
        "WHERE razorpay_subscription_id = ? AND payment_verified_at IS NULL"
      ).bind(status, now, entity.id).run();
    }

    if (userId) {
      const statements = [];
      if (statementsToCreateUser) statements.push(statementsToCreateUser);
      statements.push(
        env.RICHDB.prepare(
          "INSERT INTO webhook_events (event_id, event_type, payload_sha256, processed_at) VALUES (?, ?, ?, ?) " +
          "ON CONFLICT(event_id) DO NOTHING"
        ).bind(eventId, eventType, payloadHash, now),
        env.RICHDB.prepare(
          "INSERT INTO subscriptions (id, user_id, razorpay_subscription_id, plan_id, status, current_start, current_end, charge_at, cancel_at_cycle_end, updated_at, last_event_created) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) " +
          "ON CONFLICT(razorpay_subscription_id) DO UPDATE SET plan_id = excluded.plan_id, status = excluded.status, " +
          "current_start = COALESCE(excluded.current_start, subscriptions.current_start), " +
          "current_end = COALESCE(excluded.current_end, subscriptions.current_end), " +
          "charge_at = COALESCE(excluded.charge_at, subscriptions.charge_at), " +
          "cancel_at_cycle_end = excluded.cancel_at_cycle_end, updated_at = excluded.updated_at, " +
          "last_event_created = excluded.last_event_created WHERE excluded.last_event_created > subscriptions.last_event_created"
        ).bind(
          entity.id,
          userId,
          entity.id,
          entity.plan_id || pending?.plan_id || env.RAZORPAY_PLAN_ID || "",
          status,
          entity.current_start || null,
          entity.current_end || null,
          entity.charge_at || null,
          entity.cancel_at_cycle_end ? 1 : 0,
          now,
          eventCreated
        )
      );
      if (paymentVerified) {
        statements.push(env.RICHDB.prepare(
          "UPDATE pending_subscriptions SET payment_verified_at = ?, status = 'active', updated_at = ? " +
          "WHERE razorpay_subscription_id = ? AND payment_verified_at IS NULL"
        ).bind(now, now, entity.id));
      }
      await env.RICHDB.batch(statements);
    } else {
      await env.RICHDB.prepare(
        "INSERT INTO webhook_events (event_id, event_type, payload_sha256, processed_at) VALUES (?, ?, ?, ?) " +
        "ON CONFLICT(event_id) DO NOTHING"
      ).bind(eventId, eventType, payloadHash, now).run();
    }

    return json({ ok: true, accountProvisioned: Boolean(userId), paymentVerified });
  } catch {
    // Return 500 so Razorpay retries after a transient database error; never grant access on a partial failure.
    return json({ error: "Webhook could not be fully recorded. Razorpay may retry the event." }, 500);
  }
}

function statusFromEvent(type, currentStatus) {
  const map = {
    "subscription.authenticated": "authenticated",
    "subscription.activated": "active",
    "subscription.charged": "active",
    "subscription.halted": "halted",
    "subscription.cancelled": "cancelled",
    "subscription.paused": "paused",
    "subscription.resumed": "active",
    "subscription.completed": "completed",
    "subscription.pending": "pending"
  };
  return map[type] || String(currentStatus || "pending").slice(0, 40);
}
