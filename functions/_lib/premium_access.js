import { json, getSessionUser, getMembership, hasPremiumAccess } from "./auth.js";

export async function requirePremium(request, env, featureFlag) {
  if (env.PREMIUM_FEATURES_LIVE !== "true" || env[featureFlag] !== "true") {
    return { response: json({ error: "This RICHLIST Premium feature is not released. No payment or data change has been made." }, 503) };
  }
  const user = await getSessionUser(request, env);
  if (!user) return { response: json({ error: "Sign in to your RICHLIST account." }, 401) };
  if (!env.RICHDB) return { response: json({ error: "Premium account storage is unavailable." }, 503) };
  const subscription = await getMembership(env.RICHDB, user.id);
  if (!hasPremiumAccess(subscription)) {
    return { response: json({ error: "An active, paid RICHLIST Premium subscription is required." }, 402) };
  }
  return { user, subscription };
}
