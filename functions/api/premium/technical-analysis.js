import { json } from "../../_lib/auth.js";
import { requirePremium } from "../../_lib/premium_access.js";

export async function onRequestGet({ request, env }) {
  const access = await requirePremium(request, env, "PREMIUM_TECH_ANALYSIS_CSV_LIVE");
  if (access.response) return access.response;

  // Historical prices are supplied by the member. The CSV and all calculations
  // remain in the browser, so no third-party market-data feed is redistributed.
  return json({
    status: "ready",
    mode: "user_supplied_csv",
    processing: "browser_only",
    data_sent_to_server: false,
    limits: {
      max_file_bytes: 2097152,
      max_rows: 5000,
      min_rows: 20
    },
    indicators: [
      "SMA 20", "SMA 50", "SMA 200", "EMA 12", "EMA 26",
      "RSI 14", "MACD 12,26,9", "Bollinger Bands 20,2", "ATR 14"
    ]
  });
}
