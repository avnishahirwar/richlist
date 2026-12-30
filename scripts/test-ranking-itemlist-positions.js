import assert from "node:assert/strict";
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
    const bloombergPanel = html.match(/<section class="ranking-snapshot-panel bloomberg-publisher-panel"[\s\S]*?<\/section>/i);
    assert.ok(bloombergPanel, relativePath + " must surface the Bloomberg publisher source inside the World ranking page.");
    const panelHtml = bloombergPanel[0];
    assert.match(panelHtml, /href="https:\/\/www\.bloomberg\.com\/billionaires\//i,
      relativePath + " must link directly to Bloomberg’s official public index.");
    assert.match(panelHtml, /href="\.\/bloomberg-index\.html"/i,
      relativePath + " must link to RICHLIST’s source notes and matched profiles.");
    assert.equal((panelHtml.match(/href="https:\/\/www\.bloomberg\.com\/billionaires\//gi) || []).length, 1,
      relativePath + " must expose one direct official Bloomberg link, not duplicate source entries.");
    assert.doesNotMatch(panelHtml, /<iframe\b|<embed\b|<img\b|<script\b/i,
      relativePath + " must link out instead of framing or mirroring Bloomberg content.");
  }
  totalItems += rowCount;
}
console.log("RICHLIST regional ItemList schema checks passed for " + pages.length +
  " English/Hindi ranking pages and " + totalItems + " visible profile rows.");