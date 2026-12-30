import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const people = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "billionaires.json"), "utf8"));
const dataset = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "forbes-world-rich-list-2026.json"), "utf8"));
const sitemap = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
const profileRenderer = fs.readFileSync(path.join(ROOT, "assets", "profile.js"), "utf8");
const rankMerge = fs.readFileSync(path.join(ROOT, "assets", "profile-ranking-data.js"), "utf8");
const bySlug = new Map(people.map(profile => [profile.slug, profile]));

assert.equal(dataset.source_url, "https://tollbit.forbes.com/sites/chasewithorn/2026/03/10/forbes-worlds-billionaires-list-2026-the-top-200/");
assert.equal(dataset.valuation_as_of_date, "2026-03-01");
assert.equal(dataset.published_date, "2026-03-10");
assert.equal(dataset.entries.length, 100, "Forbes annual World list must include all 100 listed entries.");
assert.equal(new Set(dataset.entries.map(entry => entry.profile_slug)).size, 100,
  "Each annual list entry must map to a unique RICHLIST profile.");
assert.equal(new Set(dataset.entries.map(entry => entry.rank)).size, 84,
  "Forbes ties must be preserved; the annual source has 84 distinct rank values across 100 entries.");
assert.equal(Math.min(...dataset.entries.map(entry => entry.rank)), 1);
assert.equal(Math.max(...dataset.entries.map(entry => entry.rank)), 100);

for (const entry of dataset.entries) {
  const profile = bySlug.get(entry.profile_slug);
  assert.ok(profile && profile.status === "published", "Annual entry must have a published profile: " + entry.profile_slug);
  assert.equal(profile.rank_global_annual_2026, entry.rank, "Annual source rank mismatch: " + entry.profile_slug);
  assert.equal(profile.global_annual_snapshot.rank, entry.rank);
  assert.equal(profile.global_annual_snapshot.net_worth_value, entry.wealth_value);
  assert.equal(profile.global_annual_snapshot.net_worth_unit, entry.wealth_unit);
  assert.equal(profile.global_annual_snapshot.as_of_date, "2026-03-01");
  assert.equal(profile.global_annual_snapshot.source_url, dataset.source_url);
  if (entry.wealth_scope === "family_or_joint") {
    assert.equal(profile.profile_type, "family_wealth_group");
    assert.equal(profile.compare_eligible, false,
      "A joint/family fortune must not be treated as an individual wealth comparison: " + entry.profile_slug);
    assert.equal(profile.reported_age, null,
      "A representative's age on a family/group line must not be assigned as the profile's age: " + entry.profile_slug);
  } else {
    assert.notEqual(profile.profile_type, "family_wealth_group");
    assert.equal(profile.reported_age, entry.age_reported,
      "Forbes reported individual age must be retained with its own dated source: " + entry.profile_slug);
    assert.equal(profile.reported_age_as_of, "2026-03-01");
  }
  assert.ok(profile.sources.some(source => source.url === dataset.source_url),
    "Every World annual profile must retain the Forbes primary source: " + entry.profile_slug);

  for (const [relative, locale] of [[entry.profile_slug + ".html", "en"], ["hi/" + entry.profile_slug + ".html", "hi"]]) {
    const file = path.join(ROOT, relative);
    assert.ok(fs.existsSync(file), "Missing bilingual annual profile page: " + relative);
    const html = fs.readFileSync(file, "utf8");
    assert.ok(html.includes('data-profile-slug="' + entry.profile_slug + '"'), relative + " data slug mismatch.");
    assert.ok(html.includes('data-locale="' + locale + '"'), relative + " locale mismatch.");
    assert.ok(html.includes('rel="canonical" href="https://richlist.pages.dev/' + (locale === "hi" ? "hi/" : "") + entry.profile_slug + '"'),
      relative + " canonical URL mismatch.");
    assert.ok(/<meta name="robots" content="index,follow">/i.test(html), relative + " must be indexable.");
    assert.ok(html.includes(dataset.source_url), relative + " must include the exact Forbes annual source URL.");
    assert.equal((html.match(/id="profile-sources"/g) || []).length, 1, relative + " must include one source section.");
    assert.ok(html.includes("profile-photo-placeholder"), relative + " must use a neutral placeholder until a licensed image is available.");
    assert.ok(!html.includes("Michael Dell") && !html.includes("michael-dell"),
      relative + " must not leak the template profile identity.");
    const hasCompare = html.includes("data-profile-comparison-link");
    assert.equal(hasCompare, profile.compare_eligible !== false,
      relative + " comparison CTA must reflect individual wealth comparability.");
    assert.ok(html.includes("application/ld+json"), relative + " needs structured data.");
    assert.ok(sitemap.includes("<loc>https://richlist.pages.dev/" + (locale === "hi" ? "hi/" : "") + entry.profile_slug + "</loc>"),
      relative + " must be included in the sitemap.");
  }
}

for (const [relative, locale] of [["global-top-100.html","en"],["hi/global-top-100.html","hi"]]) {
  const html = fs.readFileSync(path.join(ROOT, relative), "utf8");
  const rows = [...html.matchAll(/<tr class="ranking-row"[\s\S]*?<\/tr>/g)].map(match => match[0]);
  assert.equal(rows.length, 100, relative + " must show all 100 annual profiles.");
  const slugs = rows.map(row => row.match(/class="person-link" href="\.\/(?:\.\.\/)?([^"]+)"/)?.[1]);
  assert.deepEqual(slugs, dataset.entries.map(entry => entry.profile_slug),
    relative + " must preserve the official annual list entry order and ties.");
  assert.ok(html.includes(locale === "hi" ? "1 मार्च 2026" : "1 March 2026"),
    relative + " must disclose the annual valuation date.");
  for (const row of rows) {
    const cells = [...row.matchAll(/<td class="([^"]*rank-cell[^"]*)" data-rank-key="([^"]+)" data-rank-value="([^"]*)"[^>]*>([^<]*)<\/td>/g)];
    assert.equal(cells.length, 5, relative + " must show five separate ranking columns.");
    const annualCell = cells.find(cell => cell[2] === "world-annual");
    assert.ok(annualCell, relative + " must show the Forbes annual source rank.");
  }
  const itemListMatch = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(match => { try { return JSON.parse(match[1]); } catch { return null; } })
    .find(value => value && value["@type"] === "ItemList");
  assert.ok(itemListMatch, relative + " must include an ItemList.");
  assert.equal(itemListMatch.numberOfItems, 100);
  assert.deepEqual(itemListMatch.itemListElement.map(item => item.url.split("/").pop()),
    dataset.entries.map(entry => entry.profile_slug),
    relative + " ItemList order must match the displayed annual directory.");
  assert.deepEqual(itemListMatch.itemListElement.map(item => item.position), Array.from({length:100},(_,i)=>i+1));
}

const elon = bySlug.get("elon-musk");
assert.equal(elon.global_annual_snapshot.net_worth_value, 839);
assert.equal(elon.global_annual_snapshot.as_of_date, "2026-03-01");
assert.equal(elon.global_realtime_snapshot.net_worth_usd_billion, 962.5,
  "The December real-time snapshot must remain separate and must not be overwritten by March's annual estimate.");
assert.equal(elon.global_realtime_snapshot.as_of_date, "2026-12-29");
assert.ok(profileRenderer.includes("function renderForbesAnnualSnapshot"),
  "Profile pages must render annual values separately from real-time wealth snapshots.");
assert.ok(profileRenderer.includes("profile.global_annual_snapshot"));
assert.ok(rankMerge.includes('"rank_global_annual_2026"'),
  "The first-party profile API overlay must carry the correct annual rank field.");

console.log("Forbes World annual 2026 checks passed.");
console.log(JSON.stringify({
  annualEntries: dataset.entries.length,
  uniqueRankValues: new Set(dataset.entries.map(entry=>entry.rank)).size,
  newBilingualProfiles: dataset.entries.filter(entry=>entry.rank_global_personal_2026 === null).length,
  valuationDate: dataset.valuation_as_of_date
}, null, 2));
