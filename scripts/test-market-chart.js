import assert from "node:assert/strict";
import fs from "node:fs";

const pages = [
  "global-top-100.html",
  "india-top-100.html",
  "madhya-pradesh-top-100.html",
  "bhopal-top-100.html",
  "hi/global-top-100.html",
  "hi/india-top-100.html",
  "hi/madhya-pradesh-top-100.html",
  "hi/bhopal-top-100.html"
];

for (const path of pages) {
  const html = fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
  assert.doesNotMatch(html, /data-market-chart-panel|data-market-chart-host|market-chart-panel/i,
    path + " must not display a listed-company market-price chart.");
  assert.doesNotMatch(html, /market-chart\\.(?:css|js)|tradingview\\.com\\/symbols\\//i,
    path + " must not load or promote an external company market chart.");
  assert.match(html, /ranking-snapshot-chart\\.js/i,
    path + " must retain the RICHLIST person-level wealth snapshot visualization.");
}

const personalProfileScript = fs.readFileSync(new URL("../assets/profile.js", import.meta.url), "utf8");
assert.ok(personalProfileScript.includes("drawWealthChart"), "Person-level estimated net-worth history charts must remain available.");
assert.ok(personalProfileScript.includes("Verified estimated net worth history chart"),
  "The retained profile chart must be explicitly about a person's estimated net worth.");
console.log("RICHLIST chart policy checks passed: company-share charts removed from all eight ranking pages; person-level wealth charts retained.");
