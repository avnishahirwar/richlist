import assert from "node:assert/strict";
import fs from "node:fs";
import { getComparableSnapshotRows } from "../assets/ranking-snapshot-chart.js";

const profiles = JSON.parse(fs.readFileSync(new URL("../data/billionaires.json", import.meta.url), "utf8"));
const pages = [
  ["global-top-100.html", "world", "./assets/ranking-snapshot-chart.js"],
  ["india-top-100.html", "india", "./assets/ranking-snapshot-chart.js"],
  ["madhya-pradesh-top-100.html", "madhya-pradesh", "./assets/ranking-snapshot-chart.js"],
  ["bhopal-top-100.html", "bhopal", "./assets/ranking-snapshot-chart.js"],
  ["hi/global-top-100.html", "world", "../assets/ranking-snapshot-chart.js"],
  ["hi/india-top-100.html", "india", "../assets/ranking-snapshot-chart.js"],
  ["hi/madhya-pradesh-top-100.html", "madhya-pradesh", "../assets/ranking-snapshot-chart.js"],
  ["hi/bhopal-top-100.html", "bhopal", "../assets/ranking-snapshot-chart.js"]
];

const world = getComparableSnapshotRows(profiles, "world", 10);
const india = getComparableSnapshotRows(profiles, "india", 10);
const mp = getComparableSnapshotRows(profiles, "madhya-pradesh", 100);
const bhopal = getComparableSnapshotRows(profiles, "bhopal", 100);

assert.ok(world.length >= 8, "World chart should show source-backed USD snapshots.");
const liveTopTwenty = profiles.filter(profile => profile.global_realtime_snapshot);
assert.equal(liveTopTwenty.length, 20, "Forbes snapshot should be present for the top twenty profiles.");
assert.equal(liveTopTwenty.find(profile => profile.slug === "elon-musk").global_realtime_snapshot.net_worth_usd_billion, 962.5);
assert.equal(liveTopTwenty.find(profile => profile.slug === "elon-musk").global_realtime_snapshot.as_of_time, "06:30 EST");
assert.equal(getComparableSnapshotRows(profiles, "world", 10)[0].slug, "elon-musk",
  "The world chart must order by the latest available source snapshot.");
assert.equal(getComparableSnapshotRows(profiles, "world", 10)[0].label, "USD 962.5B");
assert.ok(india.length >= 8, "India chart should show source-backed USD snapshots.");
assert.ok(mp.length >= 7, "MP chart should show comparable published estimates only.");
assert.ok(bhopal.length >= 3, "Bhopal chart should show comparable published estimates only.");
assert.equal(mp.filter(row => row.familyGroup && row.name.includes("Anil and Sunil Bansal")).length, 1,
  "The combined Bansal family estimate must appear once, never be double-counted.");
assert.equal(bhopal.filter(row => row.familyGroup && row.name.includes("Anil and Sunil Bansal")).length, 1,
  "Bhopal combined Bansal estimate must appear once.");
assert.ok(!bhopal.some(row => row.slug === "sudhir-agarwal"),
  "An individual without a public personal estimate must not be assigned a numeric value.");
for (const [path, region, script] of pages) {
  const html = fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
  assert.ok(html.includes('data-ranking-snapshot-region="' + region + '"'), path + " needs a region-specific chart.");
  const expectedScriptPath = "/" + script.replace(/^(?:\.\.\/|\.\/)+/, "");
  assert.ok([...html.matchAll(/<script\b[^>]*>/gi)].some(([tag]) => {
    const src = tag.match(/\bsrc=["']([^"']+)["']/i)?.[1];
    return !!src && src.split(/[?#]/, 1)[0] === expectedScriptPath;
  }), path + " needs the chart script.");
  assert.match(html, /ranking-snapshot-panel/);
}
for (const row of [...world, ...india, ...mp, ...bhopal]) {
  assert.ok(Number.isFinite(row.amount) && row.amount > 0);
  assert.ok(row.slug);
  assert.ok(row.label);
}
assert.equal(liveTopTwenty.filter(profile => profile.global_realtime_snapshot.source_url === "https://tollbit.forbes.com/real-time-billionaires/").length, 20);
assert.equal(profiles.filter(profile => Array.isArray(profile.net_worth_history) && profile.net_worth_history.length >= 2).length, 0,
  "A historical line series must not be implied when comparable historic snapshots are absent.");

const chartSource = fs.readFileSync(new URL("../assets/ranking-snapshot-chart.js", import.meta.url), "utf8");
assert.ok(chartSource.includes('displayName + " — संयुक्त अनुमान"'),
  "Hindi family wealth cards must use each profile's own verified Hindi name.");
assert.ok(!chartSource.includes('"बंसल परिवार — संयुक्त अनुमान"'),
  "A family-specific Hindi label must never be reused for unrelated people.");

console.log("RICHLIST snapshot charts: all four regions use source-backed values; family estimates are not double-counted and no synthetic history is plotted.");
