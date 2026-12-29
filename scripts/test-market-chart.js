import assert from "node:assert/strict";
import fs from "node:fs";

const regions = [
  ["global-top-100.html", "NASDAQ:TSLA", "world"],
  ["india-top-100.html", "NSE:RELIANCE", "india"],
  ["madhya-pradesh-top-100.html", "NSE:DBL", "madhya-pradesh"],
  ["bhopal-top-100.html", "NSE:DBCORP", "bhopal"],
  ["hi/global-top-100.html", "NASDAQ:TSLA", "world"],
  ["hi/india-top-100.html", "NSE:RELIANCE", "india"],
  ["hi/madhya-pradesh-top-100.html", "NSE:DBL", "madhya-pradesh"],
  ["hi/bhopal-top-100.html", "NSE:DBCORP", "bhopal"]
];

for (const [path, symbol] of regions) {
  const html = fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
  assert.ok(html.includes('data-market-chart-panel'), path + " needs the market chart disclosure.");
  assert.ok(html.includes('data-market-symbol="' + symbol + '"'), path + " needs its configured listed-company symbol.");
  assert.ok(html.includes("market-chart.css"), path + " needs responsive chart styles.");
  assert.ok(html.includes("market-chart.js"), path + " needs the lazy-loader.");
  assert.ok(html.includes("not a person") || html.includes("किसी व्यक्ति"), path + " must distinguish market prices from personal wealth.");
  assert.ok(html.includes("tradingview.com/symbols/"), path + " needs a provider fallback link.");
}

const loader = fs.readFileSync(new URL("../assets/market-chart.js", import.meta.url), "utf8");
assert.ok(loader.includes("IntersectionObserver"), "The chart should load lazily.");
assert.ok(loader.includes("customElements.whenDefined"), "The widget must be mounted after its web component is defined.");
assert.ok(loader.includes("tv-advanced-chart.js"), "Use the documented TradingView Advanced Chart web component.");
assert.ok(loader.includes("interval"), "Configure a daily market chart.");
assert.ok(!loader.includes("net_worth_history"), "Market price data must not be written into personal net-worth history.");

console.log("RICHLIST market charts: all eight regional pages have region-matched, disclosed, lazy-loaded TradingView charts.");
