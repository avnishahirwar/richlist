import { json, getSessionUser, getMembership, hasPremiumAccess } from "../../_lib/auth.js";

export async function onRequestGet({ request, env }) {
  if (env.PREMIUM_FEATURES_LIVE !== "true") {
    return json({ error: "RICHLIST Premium research modules are not released yet." }, 503);
  }
  const user = await getSessionUser(request, env);
  if (!user) return json({ error: "Sign in to view Premium." }, 401);
  const subscription = await getMembership(env.RICHDB, user.id);
  if (!hasPremiumAccess(subscription)) return json({ error: "An active, paid RICHLIST Premium subscription is required." }, 402);

  return json({
    ok: true,
    membership: {
      status: subscription.status,
      currentEnd: subscription.current_end,
      cancelAtCycleEnd: Boolean(subscription.cancel_at_cycle_end)
    },
    modules: [
      { id: "dossiers", title: "Extended billionaire dossiers", status: "available" },
      { id: "ownership", title: "Company ownership intelligence", status: "available" },
      { id: "rankings", title: "Advanced rankings and comparisons", status: "available" },
      { id: "research", title: "Downloadable research reports", status: "available" },
      { id: "watchlists", title: "Personal research watchlists", status: "available" }
    ]
  });
}
