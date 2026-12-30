import assert from "node:assert/strict";
import { buildWorldMovers } from "../assets/world-intelligence.js";
import fs from "node:fs";
import path from "node:path";
const root = process.cwd();
const people = JSON.parse(fs.readFileSync(path.join(root, "data/billionaires.json"), "utf8"));
const peopleBySlug = new Map(people.map(person => [person.slug, person]));
const allowedGenders = new Set(["Male", "Female", "Not publicly disclosed"]);
assert.ok(people.length > 0, "The published profile dataset must not be empty.");
for (const person of people) {
  assert.ok(person.slug, "Every published person must have a stable profile slug.");
  assert.ok(allowedGenders.has(person.gender),
    person.slug + " must have a verified gender value or explicitly use Not publicly disclosed.");
}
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
let totalItems = 0;
for (const relativePath of pages) {
  const filePath = path.join(root, relativePath);
  assert.ok(fs.existsSync(filePath), relativePath + " must exist.");
  const html = fs.readFileSync(filePath, "utf8");
  const rowCount = (html.match(/class="ranking-row"/g) || []).length;
  assert.ok(rowCount > 0, relativePath + " must contain visible ranking rows.");
  assert.match(html, /<link rel="canonical" href="https:\/\/richlist\.pages\.dev\//i,
    relativePath + " must have a canonical URL.");
  assert.match(html, /<meta name="description" content="[^"]{40,}"/i,
    relativePath + " must have a useful meta description.");
  const genderSelect = html.match(/<select id="ranking-gender"[^>]*>([\s\S]*?)<\/select>/i);
  assert.ok(genderSelect, relativePath + " must expose the gender filter.");
  const genderOptions = [...genderSelect[1].matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/gi)]
    .map(match => ({
      value: (match[1].match(/\bvalue="([^"]*)"/i) || [])[1],
      label: match[2].replace(/<[^>]*>/g, "").trim()
    }));
  const isHindi = relativePath.startsWith("hi/");
  const expectedGenderOptions = isHindi
    ? [
        { value: "", label: "सभी जेंडर" },
        { value: "Male", label: "पुरुष" },
        { value: "Female", label: "महिला" },
        { value: "Not publicly disclosed", label: "सार्वजनिक रूप से उपलब्ध नहीं" }
      ]
    : [
        { value: "", label: "All genders" },
        { value: "Male", label: "Male" },
        { value: "Female", label: "Female" },
        { value: "Not publicly disclosed", label: "Not publicly disclosed" }
      ];
  assert.deepEqual(genderOptions, expectedGenderOptions,
    relativePath + " must offer all verified gender filter values with localized labels.");
  const rowTags = [...html.matchAll(/<tr\b([^>]*)class="ranking-row"([^>]*)>([\s\S]*?)<\/tr>/gi)];
  assert.equal(rowTags.length, rowCount, relativePath + " must keep one gender data record per ranking row.");
  for (const rowMatch of rowTags) {
    const attributes = rowMatch[1] + " " + rowMatch[2];
    const rowGender = (attributes.match(/\bdata-gender="([^"]+)"/i) || [])[1];
    const href = (rowMatch[3].match(/<a\b[^>]*class="person-link"[^>]*href="([^"]+)"/i) || [])[1];
    assert.ok(rowGender, relativePath + " every ranking row must provide a gender filter value.");
    assert.ok(href, relativePath + " every ranking row must link to its profile.");
    const slug = href.split(/[?#]/)[0].split("/").pop().replace(/\.html$/i, "");
    const person = peopleBySlug.get(slug);
    assert.ok(person, relativePath + " ranking row must link to a published profile: " + slug);
    assert.ok(allowedGenders.has(rowGender), relativePath + " row must not infer an unverified gender: " + slug);
    assert.equal(rowGender, person.gender,
      relativePath + " row gender must match the profile record: " + slug);
  }
  const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)]
    .map(match => JSON.parse(match[1]));
  const lists = schemas.filter(schema => schema && schema["@type"] === "ItemList");
  assert.equal(lists.length, 1, relativePath + " must have exactly one ItemList schema.");
  const list = lists[0];
  assert.equal(list.numberOfItems, rowCount,
    relativePath + " ItemList.numberOfItems must match visible ranking rows.");
  assert.equal(list.itemListElement.length, rowCount,
    relativePath + " ItemList entries must match visible ranking rows.");
  const urls = new Set();
  list.itemListElement.forEach((item, index) => {
    assert.equal(item.position, index + 1,
      relativePath + " must use contiguous ItemList positions, not external source ranks.");
    assert.match(item.url, /^https:\/\/richlist\.pages\.dev\//,
      relativePath + " ItemList entries must link to first-party profile pages.");
    assert.ok(!urls.has(item.url), relativePath + " must not duplicate a profile URL.");
    urls.add(item.url);
  });
  const layoutStart = html.indexOf('<div class="ranking-layout">');
  const adSlot = html.indexOf('<aside class="ad-slot"');
  assert.ok(layoutStart >= 0 && adSlot > layoutStart,
    relativePath + " must place its reserved ad slot beside the ranking content, not before it.");
  if (relativePath.endsWith("global-top-100.html")) {
    assert.match(html, /<select id="ranking-country"/i,
      relativePath + " must expose a country filter.");
    assert.match(html, /<select id="ranking-industry"/i,
      relativePath + " must expose an industry filter.");
    assert.match(html, /<option value="daily-gain">/i,
      relativePath + " must allow sorting by daily personal-wealth gain.");
    assert.match(html, /<option value="daily-loss">/i,
      relativePath + " must allow sorting by daily personal-wealth decline.");
    assert.match(html, /data-world-wealth-movers/i,
      relativePath + " must show the personal wealth movers panel.");
    assert.match(html, /world-intelligence\.js/i,
      relativePath + " must load the first-party wealth-movers module.");
    assert.match(html, /world-intelligence\.css/i,
      relativePath + " must load the first-party movers styles.");
    assert.doesNotMatch(html, /bloomberg-publisher-panel|bloomberg-index\.html|https:\/\/www\.bloomberg\.com\/billionaires\//i,
      relativePath + " must not promote another publisher or expose a publisher promotional landing page.");
  }
  totalItems += rowCount;
}

// Additional global candidates are displayed separately from ranked profile data.
const normaliseCandidateName = value => String(value || "").normalize("NFKD")
  .replace(/[\\u0300-\\u036f]/g, "").toLowerCase()
  .replace(/&\\s*family|family/g, "").replace(/[^a-z0-9]/g, "");
const existingPersonNames = new Set(people.map(person => normaliseCandidateName(person.name)));
for (const [relativePath, expectedCount] of [["global-top-100.html", 47], ["hi/global-top-100.html", 47]]) {
  const html = fs.readFileSync(path.join(root, relativePath), "utf8");
  const section = html.match(/<!-- RICHLIST ADDITIONAL GLOBAL PROFILES START -->([\\s\\S]*?)<!-- RICHLIST ADDITIONAL GLOBAL PROFILES END -->/);
  assert.ok(section, relativePath + " must include the additional global profile section.");
  const names = [...section[1].matchAll(/<article class="additional-profile-item"><strong>(.*?)<\\/strong>/g)]
    .map(match => match[1].replace(/&amp;/g, "&").trim());
  assert.equal(names.length, expectedCount, relativePath + " must include every deduplicated screenshot candidate.");
  const normalized = names.map(normaliseCandidateName);
  assert.equal(new Set(normalized).size, normalized.length, relativePath + " must not repeat a candidate.");
  for (const name of normalized) {
    assert.ok(!existingPersonNames.has(name), relativePath + " must not duplicate an existing RICHLIST profile: " + name);
  }
  assert.match(section[1], /Unranked/i, relativePath + " must label new candidates as unranked.");
  assert.doesNotMatch(section[1], /USD\\s*[\\d,.]+|\\$\\s*[\\d,.]+|#\\s*\\d+|\\b\\d+\\s*years?\\b/i,
    relativePath + " must not invent ranking, net-worth or age data for pending candidates.");
}

const moverSnapshot = buildWorldMovers(people, 5);
assert.ok(moverSnapshot.availableCount > 0, "The mover panel must use source-backed daily personal-wealth records.");
assert.ok(moverSnapshot.asOfDate, "The mover panel must show its snapshot date.");
assert.ok(moverSnapshot.gainers.every(row => row.changeUsdMillion > 0 && row.changePercent > 0),
  "Gainers must have positive dollar and percentage movement.");
assert.ok(moverSnapshot.decliners.every(row => row.changeUsdMillion < 0 && row.changePercent < 0),
  "Decliners must have negative dollar and percentage movement.");
assert.ok([...moverSnapshot.gainers, ...moverSnapshot.decliners].every(row => row.asOfDate === moverSnapshot.asOfDate),
  "Movers must use one comparable snapshot date.");
assert.equal(new Set([...moverSnapshot.gainers, ...moverSnapshot.decliners].map(row => row.slug)).size,
  moverSnapshot.gainers.length + moverSnapshot.decliners.length,
  "The daily movers panel must not duplicate a profile.");
console.log("RICHLIST regional ItemList and personal wealth mover checks passed for " + pages.length +
  " English/Hindi ranking pages, " + totalItems + " visible profile rows and " + moverSnapshot.availableCount + " dated movements.");