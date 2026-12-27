import {
  json,
  getSessionUser,
  getMembership,
  hasPremiumAccess
} from "../../_lib/auth.js";

export async function onRequestGet({ request, env }) {
  if (env.PREMIUM_FEATURES_LIVE !== "true") {
    return json({
      error: "RICHLIST Premium modules are not released yet. Checkout and Premium access remain disabled."
    }, 503);
  }

  const user = await getSessionUser(request, env);
  if (!user) {
    return json({ error: "Sign in to view Premium." }, 401);
  }

  const subscription = await getMembership(env.RICHDB, user.id);
  if (!hasPremiumAccess(subscription)) {
    return json({ error: "An active, paid RICHLIST Premium subscription is required." }, 402);
  }

  const comparisonReady = env.PREMIUM_COMPARE_LIVE === "true";
  return json({
    ok: true,
    membership: {
      status: subscription.status,
      currentEnd: subscription.current_end,
      cancelAtCycleEnd: Boolean(subscription.cancel_at_cycle_end)
    },
    modules: [
      {
        id: "comparison",
        title: "Billionaire Comparison Lab",
        status: comparisonReady ? "available" : "building"
      },
      { id: "dossiers", title: "Extended billionaire research dossiers", status: "building" },
      { id: "ownership", title: "Company ownership intelligence", status: "building" },
      { id: "research", title: "Downloadable research reports", status: "building" },
      { id: "watchlists", title: "Personal research watchlists", status: "building" }
    ]
  });
}
