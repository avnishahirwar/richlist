import { json, sameOrigin, getSessionUser, getMembership, razorpayRequest } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const user = await getSessionUser(request, env);
  if (!user) return json({ error: "Sign in first." }, 401);
  const subscription = await getMembership(env.RICHDB, user.id);
  if (!subscription || !subscription.razorpay_subscription_id) return json({ error: "No subscription was found." }, 404);
  if (subscription.cancel_at_cycle_end) return json({ ok: true, message: "Cancellation is already scheduled." });

  try {
    await razorpayRequest(env, "/subscriptions/" + encodeURIComponent(subscription.razorpay_subscription_id) + "/cancel", "POST", {
      cancel_at_cycle_end: true
    });
    await env.RICHDB.prepare(
      "UPDATE subscriptions SET cancel_at_cycle_end = 1, updated_at = ? WHERE razorpay_subscription_id = ? AND user_id = ?"
    ).bind(Math.floor(Date.now() / 1000), subscription.razorpay_subscription_id, user.id).run();
    return json({ ok: true, message: "Cancellation requested. Premium access remains available until the current paid period ends." });
  } catch (error) {
    return json({ error: error.message || "Could not request cancellation." }, 502);
  }
}
