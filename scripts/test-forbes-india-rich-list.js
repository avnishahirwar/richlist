import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceUrl = "https://www.forbesindia.com/lists/rich-list-2026";
const people = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "billionaires.json"), "utf8"));
const snapshot = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "forbes-india-rich-list-2026.json"), "utf8"));
assert.equal(snapshot.source_url, sourceUrl);
assert.equal(snapshot.valuation_as_of_date, "2026-09-11");
assert.equal(snapshot.entries.length, 100, "Forbes India source snapshot must contain all 100 rows.");
assert.deepEqual(snapshot.entries.map(item => item.rank), Array.from({length:100}, (_,i)=>i+1),
  "Forbes positions must be contiguous from 1 to 100.");
assert.equal(new Set(snapshot.entries.map(item => item.profile_slug)).size, 100,
  "Each Forbes entry must map to a unique RICHLIST profile.");
const bySlug = new Map(people.map(profile => [profile.slug, profile]));
const hasDatedIndividualWealth = (profile, rankField) => {
  const scope = String(profile?.wealth_scope || "").toLowerCase();
  return Boolean(profile && Number.isInteger(profile[rankField]) && profile[rankField] > 0 &&
    String(profile.estimated_net_worth || "").trim() &&
    /^\\d{4}-\\d{2}-\\d{2}$/.test(String(profile.as_of_date || "")) &&
    profile.compare_eligible !== false &&
    !/family|group|joint|combined/.test(scope) &&
    Array.isArray(profile.sources) &&
    profile.sources.some(source => String(source.url || "").startsWith("https://")));
};
const topIndiaPersonalProfiles = snapshot.entries
  .map(entry => bySlug.get(entry.profile_slug))
  .filter(profile => hasDatedIndividualWealth(profile, "rank_india_personal_2026"))
  .sort((a, b) => a.rank_india_personal_2026 - b.rank_india_personal_2026 || a.name.localeCompare(b.name))
  .slice(0, 50);
assert.equal(topIndiaPersonalProfiles.length, 50,
  "India Top 50 must be filled only with individually attributable, dated and source-backed profiles.");
for (const entry of snapshot.entries) {
  const profile = bySlug.get(entry.profile_slug);
  assert.ok(profile && profile.status === "published", "Each rank must link to a published profile: " + entry.rank);
  assert.equal(profile.rank_india_2026, entry.rank);
  assert.equal(profile.rank_scope, "India");
  assert.notEqual(profile.name_hi, profile.name, "Hindi India profile must have a localized name: " + entry.profile_slug);
  assert.ok(profile.sources.some(source => source.url === sourceUrl),
    "Profile must retain Forbes source attribution: " + entry.profile_slug);
  assert.ok(profile.historical_events?.some(event =>
    event.date === snapshot.published_date &&
    event.title === "Listed in Forbes India's 100 Richest 2026" &&
    event.sources?.some(source => source.url === sourceUrl)
  ), "Every profile must show the dated Forbes India 2026 public-listing event: " + entry.profile_slug);
  assert.ok(profile.media_mentions?.some(mention =>
    mention.url === sourceUrl && mention.mention_type === "ranking"
  ), "Every profile must link the Forbes India 2026 media/ranking source: " + entry.profile_slug);
  if (entry.wealth_scope === "listed_person" && profile.profile_type !== "family_wealth_group" &&
      Number.isInteger(Number(entry.age_as_published))) {
    const verifiedDob = profile.date_of_birth_status === "verified" &&
      /^\d{4}-\d{2}-\d{2}$/.test(String(profile.date_of_birth || "")) &&
      profile.date_of_birth_source?.url?.startsWith("https://");
    const sourcedAge = Number.isInteger(Number(profile.reported_age)) &&
      /^\d{4}-\d{2}-\d{2}$/.test(String(profile.reported_age_as_of || "")) &&
      profile.reported_age_source?.url?.startsWith("https://");
    assert.ok(verifiedDob || sourcedAge,
      "Every individually listed person with a published Forbes age must have a verified DOB or a dated sourced age: " + entry.profile_slug);
  }
  if (entry.wealth_scope === "family_or_joint") {
    assert.equal(profile.compare_eligible, false,
      "Combined family fortunes cannot enter personal wealth comparisons: " + entry.profile_slug);
  }
}
const ranked = people.filter(profile => profile.status === "published" &&
  profile.rank_scope === "India" && Number.isInteger(profile.rank_india_2026) &&
  profile.rank_india_2026 >= 1 && profile.rank_india_2026 <= 100);
assert.equal(ranked.length, 100, "RICHLIST must publish exactly 100 India-ranked profiles.");

for (const [relative, locale] of [["india-top-100.html","en"],["hi/india-top-100.html","hi"]]) {
  const html = fs.readFileSync(path.join(ROOT, relative), "utf8");
  const rows = html.split('<tr class="ranking-row"').slice(1)
    .map(chunk => '<tr class="ranking-row"' + chunk.split("</tr>")[0] + "</tr>");
  assert.equal(rows.length, 50, relative + " must visibly contain the top 50 individually ranked profiles.");
  assert.ok(html.includes("Forbes India — India’s 100 Richest 2026"), relative + " must cite the underlying source list.");
  const slugs = rows.map(row => {
    const marker = 'class="person-link" href="./';
    const start = row.indexOf(marker);
    assert.ok(start >= 0, relative + " row must link to a profile.");
    const valueStart = start + marker.length;
    const end = row.indexOf('"', valueStart);
    return row.slice(valueStart, end).replace(/\.html?$/i, "");
  });
  const expectedSlugs = topIndiaPersonalProfiles.map(profile => profile.slug);
  assert.deepEqual(slugs, expectedSlugs,
    relative + " must show the 50 highest individually attributable personal-wealth ranks, not family/group fortunes.");
  for (const row of rows) {
    const slug = row.match(/class="person-link" href="\.\/([^"#?]+)"/)?.[1]?.replace(/\.html?$/i, "");
    const profile = bySlug.get(slug);
    assert.ok(profile, relative + " row must retain its source-linked profile.");
    assert.ok(hasDatedIndividualWealth(profile, "rank_india_personal_2026"),
      relative + " must not show family/group or undated personal wealth: " + slug);
    assert.ok(row.includes('data-rank-key="india" data-rank-value="' + profile.rank_india_personal_2026 + '"'),
      relative + " must display the verified personal India rank: " + slug);
    assert.equal(profile.rank_india_2026, snapshot.entries.find(entry => entry.profile_slug === slug)?.rank,
      "The Forbes publisher rank remains a separate source field: " + slug);
  }
  assert.equal(new Set(slugs).size, 50);
  assert.ok(rows.every(row => row.includes("ranking-gender") && row.includes("ranking-location") && row.includes("ranking-industry")),
    relative + " must expose stable gender/location/industry cells for localization.");
  const schemas = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .map(match => { try { return JSON.parse(match[1]); } catch { return null; } });
  const itemList = schemas.find(schema => schema && schema["@type"] === "ItemList");
  assert.ok(itemList, relative + " must retain an ItemList JSON-LD schema.");
  assert.equal(itemList.numberOfItems, 50);
  assert.equal(itemList.itemListElement.length, 50);
  assert.deepEqual(itemList.itemListElement.map(item => item.position), Array.from({length:50}, (_,i) => i+1));
  if (locale === "hi") {
    assert.deepEqual(itemList.itemListElement.map(item => item.name), topIndiaPersonalProfiles.map(profile => profile.name_hi),
      "Hindi ItemList must use localized names in strict personal-rank order.");
  }
}
for (const entry of snapshot.entries) {
  assert.ok(fs.existsSync(path.join(ROOT, entry.profile_slug + ".html")));
  assert.ok(fs.existsSync(path.join(ROOT, "hi", entry.profile_slug + ".html")));
  const page = fs.readFileSync(path.join(ROOT, entry.profile_slug + ".html"), "utf8");
  assert.ok(page.includes(sourceUrl), "English profile must cite Forbes: " + entry.profile_slug);
  assert.ok(page.includes('data-profile-slug="' + entry.profile_slug + '"'));
}
const sitemap = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
for (const entry of snapshot.entries) {
  assert.ok(sitemap.includes("<loc>https://richlist.pages.dev/" + entry.profile_slug + "</loc>"));
  assert.ok(sitemap.includes("<loc>https://richlist.pages.dev/hi/" + entry.profile_slug + "</loc>"));
}
const rankingScript = fs.readFileSync(path.join(ROOT, "assets", "ranking-directory.js"), "utf8");
assert.ok(rankingScript.includes("data/forbes-india-rich-list-2026.json"),
  "India age filters must read the dated Forbes source snapshot.");
assert.ok(rankingScript.includes(".ranking-gender") && rankingScript.includes(".ranking-industry") &&
  rankingScript.includes(".ranking-location"),
  "Hindi localization must use explicit table cell classes.");

const rankingScriptForAge = fs.readFileSync(path.join(ROOT, "assets", "ranking-directory.js"), "utf8");
assert.ok(rankingScriptForAge.includes("const reportedAge=forbesEntry.age_filter_value;"),
  "Forbes age snapshot must preserve null as undisclosed instead of converting it to zero.");
assert.ok(!rankingScriptForAge.includes("const reportedAge=Number(forbesEntry.age_filter_value);"),
  "Number(null) must not fabricate a zero-year age for a family wealth profile.");


const hindiDirectory = fs.readFileSync(path.join(ROOT, "hi", "india-top-100.html"), "utf8");
for (const profile of topIndiaPersonalProfiles) {
  assert.ok(hindiDirectory.includes(">" + profile.name_hi + "</a>"),
    "Hindi directory must render each displayed profile's localized name: " + profile.slug);
}

const profileTemplate = fs.readFileSync(path.join(ROOT, "profile.html"), "utf8");
for (const sectionId of ["profile-photo-placeholder", "profile-education", "profile-family", "profile-achievements", "profile-social", "profile-sources"]) {
  assert.ok(profileTemplate.includes('id="' + sectionId + '"'), "Every profile must expose the " + sectionId + " section.");
}
const profileRenderer = fs.readFileSync(path.join(ROOT, "assets", "profile.js"), "utf8");
for (const requiredSection of ["renderHistoricalTimeline(profile)", "renderMediaMentions(profile)", "renderVehicleCollection(profile)", "renderPersonalAssets(profile)", "addSocialProfiles(", "Car Collection & Luxury Vehicles", "mansions & luxury properties"]) {
  assert.ok(profileRenderer.includes(requiredSection), "Profile renderer must support " + requiredSection + ".");
}
const ageEligible = snapshot.entries.filter(entry =>
  entry.wealth_scope === "listed_person" && Number.isInteger(Number(entry.age_as_published)) &&
  bySlug.get(entry.profile_slug)?.profile_type !== "family_wealth_group"
);
assert.equal(ageEligible.length, 60, "The 2026 Forbes list supplies an individual age for 60 individually listed entries.");

console.log("Forbes India Rich List 2026 full-coverage checks passed.");
console.log(JSON.stringify({ranks:snapshot.entries.length,publishedIndiaProfiles:ranked.length,bilingualPages:snapshot.entries.length*2},null,2));
