import { json } from "../_lib/auth.js";

export async function onRequestGet({ env }) {
  const premiumReady = env.PREMIUM_FEATURES_LIVE === "true";
  const checkoutConfigured = Boolean(
    env.GOOGLE_CLIENT_ID &&
    env.RAZORPAY_KEY_ID &&
    env.RAZORPAY_KEY_SECRET &&
    env.RAZORPAY_PLAN_ID &&
    env.RAZORPAY_WEBHOOK_SECRET
  );
  return json({
    googleClientId: env.GOOGLE_CLIENT_ID || "",
    razorpayKeyId: env.RAZORPAY_KEY_ID || "",
    subscriptionEnabled: env.MEMBERSHIP_LAUNCH_ENABLED === "true" && premiumReady && checkoutConfigured,
    premiumFeaturesLive: premiumReady,
    pricePaise: 99900,
    currency: "INR",
    interval: "monthly"
  });
}
