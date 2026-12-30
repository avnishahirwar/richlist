import { json, getSessionUser, getMembership, hasPremiumAccess } from "../../_lib/auth.js";

export async function onRequestGet({ request, env }) {
  if (env.PREMIUM_FEATURES_LIVE !== "true") {
    return json({ error: "RICHLIST Premium modules are not released yet. Checkout and Premium access remain disabled." }, 503);
  }
  const user = await getSessionUser(request, env);
  if (!user) return json({ error: "Sign in to view Premium." }, 401);
  const subscription = await getMembership(env.RICHDB, user.id);
  if (!hasPremiumAccess(subscription)) return json({ error: "An active, paid RICHLIST Premium subscription is required." }, 402);

  const researchReady = env.PREMIUM_RESEARCH_LIVE === "true";
  const reportsReady = env.PREMIUM_REPORTS_LIVE === "true";
  const watchlistsReady = env.PREMIUM_WATCHLISTS_LIVE === "true" && Boolean(env.RICHDB);
  return json({
    ok: true,
    membership: { status: subscription.status, currentEnd: subscription.current_end, cancelAtCycleEnd: Boolean(subscription.cancel_at_cycle_end) },
    modules: [
      { id: "comparison", title: "Billionaire Comparison Lab", status: env.PREMIUM_COMPARE_LIVE === "true" ? "available" : "building" },
      { id: "dossiers", title: "Individual wealth research dossiers", status: researchReady ? "available" : "building" },
      { id: "ownership", title: "Individual portfolios and disclosed holdings", status: researchReady ? "available" : "building" },
      { id: "research", title: "Personal wealth research library", status: researchReady ? "available" : "building" },
      { id: "reports", title: "Downloadable research reports", status: reportsReady ? "available" : "building" },
      { id: "technical-analysis", title: "Technical analysis and market indicators", status: env.PREMIUM_TECH_ANALYSIS_LIVE === "true" && env.PREMIUM_MARKET_DATA_LICENSED === "true" ? "available" : "building" },
      { id: "watchlists", title: "Individual research watchlists", status: watchlistsReady ? "available" : "building" }
    ]
  });
}
