import { json } from "../../_lib/auth.js";
import { requirePremium } from "../../_lib/premium_access.js";

export async function onRequestGet({ request, env }) {
  const access = await requirePremium(request, env, "PREMIUM_TECH_ANALYSIS_LIVE");
  if (access.response) return access.response;

  if (env.PREMIUM_MARKET_DATA_LICENSED !== "true") {
    return json({
      error: "Technical analysis is not available until a market-data source permits the intended display and member use.",
      status: "awaiting_licensed_data"
    }, 503);
  }

  return json({
    error: "The licensed technical-analysis data integration has not been released.",
    status: "building"
  }, 503);
}
