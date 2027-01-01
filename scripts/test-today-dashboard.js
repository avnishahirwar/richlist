import assert from "node:assert/strict";
import fs from "node:fs";
import {
  dateKeyInTimeZone, getDailyMovers, getRegionalLeader, getRegionalProfiles, getTopMover
} from "../assets/today-data.js";

const root = new URL("..", import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), "utf8");
const data = JSON.parse(read("data/billionaires.json"));
const published = data.filter(profile => profile.status === "published");
const day = "2026-12-27";

const orderedMovers = [
  { slug: "top-mover", changePercent: 8 },
  { slug: "second-mover", changePercent: 4 },
  { slug: "third-mover", changePercent: 1 }
];
assert.deepEqual(getTopMover(orderedMovers), [orderedMovers[0]],
  "Each Today gains/losses panel must render exactly the leading mover.");
assert.deepEqual(getTopMover([]), [], "Empty regional mover lists must remain empty.");
assert.deepEqual(orderedMovers.length, 3,
  "Limiting the display must not mutate or truncate the underlying mover list.");
const todayClient = read("assets/today.js");
assert.ok(todayClient.includes("getTopMover(movers).forEach"),
  "Today dashboard rendering must use the one-person display selector.");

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
    "madhya-pradesh-gains","madhya-pradesh-losses","bhopal-gains","bhopal-losses"
  ]) assert.ok(html.includes('id="' + id + '"'), file + " must include " + id + ".");
  assert.ok(!html.includes('today-leaders-section'), file + " must not render the Rich Person per-region section.");
  assert.ok(!html.includes('today-leader-card'), file + " must not render regional leader cards.");
  assert.ok(html.includes('class="menu-toggle"'), file + " must keep the visible Menu control.");
  assert.ok(html.includes('aria-controls="today-nav"'), file + " Menu must control the primary navigation.");
  assert.ok(html.includes('<nav id="today-nav"'), file + " must keep the primary navigation.");
}
assert.ok(read("index.html").includes("./today.html"));
assert.ok(read("hi/index.html").includes("./today.html"));
const sitemap = read("sitemap.xml");
assert.ok(sitemap.includes("https://richlist.pages.dev/today"));
assert.ok(sitemap.includes("https://richlist.pages.dev/hi/today"));


const moverSnapshot = JSON.parse(read("data/today-movers.json"));
assert.equal(moverSnapshot.snapshot_date, day);
assert.equal(moverSnapshot.timezone, "Asia/Kolkata");
assert.equal(moverSnapshot.regions.world.gainers.length, 5);
assert.ok(moverSnapshot.overview_hi.includes("कुल नेट-वर्थ"));
assert.ok(moverSnapshot.regions.india.metric_label_hi.includes("कुल नेट-वर्थ नहीं"));
assert.ok(moverSnapshot.regions.india.empty_note_gains_hi.includes("सत्यापित दैनिक बढ़त"));
assert.ok(moverSnapshot.overview_hi.includes("25 दिसंबर"));
assert.equal(moverSnapshot.regions.world.losers.length, 5);
assert.equal(moverSnapshot.regions.india.gainers.length, 0);
assert.equal(moverSnapshot.regions.india.losers.length, 2);
assert.equal(moverSnapshot.regions["madhya-pradesh"].gainers.length, 0);
assert.equal(moverSnapshot.regions["madhya-pradesh"].losers.length, 2);
assert.equal(moverSnapshot.regions.bhopal.gainers.length, 0);
assert.equal(moverSnapshot.regions.bhopal.losers.length, 2);

const worldGain = moverSnapshot.regions.world.gainers[0];
assert.equal(worldGain.name, "He Xiangjian & family");
assert.equal(worldGain.display_value, "+$416.9M");
assert.equal(worldGain.change_percent, 1.04);
assert.ok(moverSnapshot.regions.world.source_links.every(link => /^https:\/\//.test(link.url)));

const priceChange = 352.55 - 354.15;
const holdings = [
  { slug: "dilip-suryavanshi", shares: 55107987, reportedValue: -8.81727792 },
  { slug: "devendra-jain", shares: 35559072, reportedValue: -5.68945152 }
];
for (const holding of holdings) {
  const record = moverSnapshot.regions.india.losers.find(item => item.slug === holding.slug);
  assert.ok(record, holding.slug + " must have a listed-share estimate.");
  const computed = holding.shares * priceChange / 10000000;
  assert.ok(Math.abs(computed - holding.reportedValue) < 0.000001);
  assert.equal(record.change_percent, -0.45);
  assert.match(record.measure_label, /listed-share holding value/i);
  assert.match(record.note, /assumes the quantity was unchanged/i);
  assert.ok(record.source_links.length >= 2);
}
assert.ok(moverSnapshot.regions.india.metric_label.includes("not total net worth"));
assert.ok(moverSnapshot.regions.world.metric_label.includes("Daily net-worth change"));
assert.ok(moverSnapshot.regions.india.losers.every(item => item.source_links.length >= 2));
assert.ok(moverSnapshot.regions.world.losers.every(item => item.display_value.startsWith("-$")));

console.log("Today dashboard: sourced World daily movers, listed-shareholding estimates, English/Hindi routes and persistent navigation safeguards passed.");
