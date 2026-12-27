import { json, verifyRazorpayWebhook, sha256Hex } from "../../_lib/auth.js";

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

  let userId = entity.notes && entity.notes.richlist_user_id;
  if (!userId) {
    const existing = await env.RICHDB.prepare(
      "SELECT user_id FROM subscriptions WHERE razorpay_subscription_id = ? LIMIT 1"
    ).bind(entity.id).first();
    userId = existing && existing.user_id;
  }
  if (!userId) return json({ ok: true, ignored: true });

  const eventId = request.headers.get("x-razorpay-event-id") || await sha256Hex(rawBody);
  const eventType = String(event.event || "unknown").slice(0, 120);
  const status = statusFromEvent(eventType, entity.status);
  const planId = entity.plan_id || env.RAZORPAY_PLAN_ID || "";
  const now = Math.floor(Date.now() / 1000);
  const eventCreated = Number(event.created || now);
  const payloadHash = await sha256Hex(rawBody);

  try {
    await env.RICHDB.batch([
      env.RICHDB.prepare(
        "INSERT INTO webhook_events (event_id, event_type, payload_sha256, processed_at) VALUES (?, ?, ?, ?) ON CONFLICT(event_id) DO NOTHING"
      ).bind(eventId, eventType, payloadHash, now),
      env.RICHDB.prepare(
        "INSERT INTO subscriptions (id, user_id, razorpay_subscription_id, plan_id, status, current_start, current_end, charge_at, cancel_at_cycle_end, updated_at, last_event_created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(razorpay_subscription_id) DO UPDATE SET status = excluded.status, plan_id = excluded.plan_id, current_start = COALESCE(excluded.current_start, subscriptions.current_start), current_end = COALESCE(excluded.current_end, subscriptions.current_end), charge_at = COALESCE(excluded.charge_at, subscriptions.charge_at), cancel_at_cycle_end = excluded.cancel_at_cycle_end, updated_at = excluded.updated_at, last_event_created = excluded.last_event_created WHERE excluded.last_event_created > subscriptions.last_event_created"
      ).bind(
        entity.id,
        userId,
        entity.id,
        planId,
        status,
        entity.current_start || null,
        entity.current_end || null,
        entity.charge_at || null,
        entity.cancel_at_cycle_end ? 1 : 0,
        now,
        eventCreated
      )
    ]);
    return json({ ok: true });
  } catch {
    return json({ error: "Webhook could not be recorded. Razorpay may retry the event." }, 500);
  }
}

function statusFromEvent(type, currentStatus) {
  const map = {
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
