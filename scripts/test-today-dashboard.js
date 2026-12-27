import assert from "node:assert/strict";
import fs from "node:fs";
import {
  dateKeyInTimeZone, getDailyMovers, getRegionalLeader, getRegionalProfiles
} from "../assets/today-data.js";

const root = new URL("..", import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), "utf8");
const data = JSON.parse(read("data/billionaires.json"));
const published = data.filter(profile => profile.status === "published");
const day = "2026-12-27";

assert.equal(dateKeyInTimeZone("2026-12-27T18:29:00Z", "Asia/Kolkata"), day);
assert.equal(dateKeyInTimeZone("2026-12-27T18:30:00Z", "Asia/Kolkata"), "2026-12-28",
  "The test must cover the India midnight boundary.");
const expected = {
  world: "elon-musk",
  india: "gautam-adani",
  "madhya-pradesh": "vinod-kumar-agarwal",
  bhopal: "dilip-suryavanshi"
};
for (const [region, slug] of Object.entries(expected)) {
  assert.equal(getRegionalLeader(published, region)?.slug, slug,
    region + " should show the currently published regional rank #1.");
  assert.ok(getRegionalProfiles(published, region).length > 0);
}
for (const region of Object.keys(expected)) {
  const movers = getDailyMovers(published, region, day);
  assert.equal(movers.gainers.length, 0, "Do not invent gainers without daily history.");
  assert.equal(movers.losers.length, 0, "Do not invent losers without daily history.");
}
const snapshot = (asOf, value) => ({
  as_of: asOf, value, unit: "billion", currency: "USD",
  source_name: "Same public wealth source", source_url: "https://example.com/wealth"
});
const gain = {
  slug: "test-gain", name: "Test Gain", status: "published", rank_scope: "Global",
  rank_global_2026: 1, compare_eligible: true,
  net_worth_history: [snapshot("2026-12-26T12:00:00Z", 100), snapshot("2026-12-27T12:00:00Z", 110)]
};
const loss = {
  slug: "test-loss", name: "Test Loss", status: "published", rank_scope: "Global",
  rank_global_2026: 2, compare_eligible: true,
  net_worth_history: [snapshot("2026-12-26T12:00:00Z", 50), snapshot("2026-12-27T12:00:00Z", 45)]
};
const joint = {
  slug: "test-family", name: "Test Family Estimate", status: "published",
  rank_scope: "Global", rank_global_2026: 3, compare_eligible: false,
  wealth_scope: "Joint family estimate",
  net_worth_history: [snapshot("2026-12-26T12:00:00Z", 100), snapshot("2026-12-27T12:00:00Z", 150)]
};
const stale = {
  slug: "test-stale", name: "Stale Snapshot", status: "published", rank_scope: "Global",
  rank_global_2026: 4, compare_eligible: true,
  net_worth_history: [snapshot("2026-12-23T12:00:00Z", 100), snapshot("2026-12-27T12:00:00Z", 125)]
};
const mismatchedSource = {
  slug: "test-source", name: "Different Source", status: "published", rank_scope: "Global",
  rank_global_2026: 5, compare_eligible: true,
  net_worth_history: [snapshot("2026-12-26T12:00:00Z", 100), {
    ...snapshot("2026-12-27T12:00:00Z", 120), source_name: "Other source",
    source_url: "https://other.example.com/wealth"
  }]
};
const movers = getDailyMovers([gain, loss, joint, stale, mismatchedSource], "world", day);
assert.equal(movers.gainers.length, 1);
assert.equal(movers.gainers[0].slug, "test-gain");
assert.equal(movers.gainers[0].changePercent, 10);
assert.equal(movers.losers.length, 1);
assert.equal(movers.losers[0].slug, "test-loss");
assert.equal(movers.losers[0].changePercent, -10);
assert.equal(movers.comparedCount, 2);

for (const [file, lang] of [["today.html", "en-IN"], ["hi/today.html", "hi-IN"]]) {
  const html = read(file);
  assert.ok(html.includes('lang="' + lang + '"'));
  assert.ok(html.includes("assets/today.js"));
  for (const id of [
    "world-gains","world-losses","india-gains","india-losses",
    "madhya-pradesh-gains","madhya-pradesh-losses","bhopal-gains","bhopal-losses",
    "leader-world","leader-india","leader-madhya-pradesh","leader-bhopal"
  ]) assert.ok(html.includes('id="' + id + '"'), file + " must include " + id + ".");
}
assert.ok(read("index.html").includes("./today.html"));
assert.ok(read("hi/index.html").includes("./today.html"));
const sitemap = read("sitemap.xml");
assert.ok(sitemap.includes("https://richlist.pages.dev/today.html"));
assert.ok(sitemap.includes("https://richlist.pages.dev/hi/today.html"));

console.log("Today dashboard: regional leaders, source-matched daily movers, English/Hindi pages and sitemap checks passed.");
