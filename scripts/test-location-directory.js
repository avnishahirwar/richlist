import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const stateEn = read("../india-regional-directory.html");
const stateHi = read("../hi/india-regional-directory.html");
const districtEn = read("../madhya-pradesh-districts.html");
const districtHi = read("../hi/madhya-pradesh-districts.html");
const sitemap = read("../sitemap.xml");
const home = read("../index.html");
const hiHome = read("../hi/index.html");

const count = (html, regex) => [...html.matchAll(regex)].length;
for (const html of [stateEn, stateHi]) {
  assert.equal(count(html, /data-location-card data-kind="state"/g), 28, "28 states must be listed");
  assert.equal(count(html, /data-location-card data-kind="ut"/g), 8, "8 Union Territories must be listed");
  assert.equal(count(html, /data-location-card/g), 36, "36 unique state/UT cards must be listed");
}
for (const html of [districtEn, districtHi]) {
  assert.equal(count(html, /data-district-card/g), 55, "55 MP districts must be listed");
  assert.match(html, /mpdistricts\.nic\.in/);
}
for (const path of [
  "india-regional-directory.html",
  "hi/india-regional-directory.html",
  "madhya-pradesh-districts.html",
  "hi/madhya-pradesh-districts.html"
]) assert.ok(sitemap.includes("https://richlist.pages.dev/" + path), "missing sitemap route: " + path);
assert.match(home, /india-regional-directory\.html/);
assert.match(hiHome, /india-regional-directory\.html/);
assert.match(stateEn, /igod\.gov\.in\/sg\/states/);
assert.match(districtEn, /igod\.gov\.in\/sg\/MP\/E042\/organizations/);
console.log("Location directory checks passed: 28 states, 8 UTs, 55 MP districts; bilingual routes, sources and sitemap verified.");
