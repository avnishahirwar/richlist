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
  assert.ok(html.includes('src="' + script + '"'), path + " needs the chart script.");
  assert.match(html, /ranking-snapshot-panel/);
}
for (const row of [...world, ...india, ...mp, ...bhopal]) {
  assert.ok(Number.isFinite(row.amount) && row.amount > 0);
  assert.ok(row.slug);
  assert.ok(row.label);
}
assert.equal(profiles.filter(profile => Array.isArray(profile.net_worth_history) && profile.net_worth_history.length >= 2).length, 0,
  "A historical line series must not be implied when comparable historic snapshots are absent.");
console.log("RICHLIST snapshot charts: all four regions use source-backed values; family estimates are not double-counted and no synthetic history is plotted.");
