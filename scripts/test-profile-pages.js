import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const BASE_URL = "https://richlist.pages.dev";
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "billionaires.json"), "utf8"));
const sitemap = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
const published = data.filter(profile => profile && profile.status === "published");
const bySlug = new Map();

for (const profile of published) {
  assert.ok(profile.slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(profile.slug), "Published profile needs a valid stable slug.");
  assert.ok(profile.name && Array.isArray(profile.sources) && profile.sources.length > 0, "Published profile needs a name and source evidence: " + profile.slug);
  assert.ok(!bySlug.has(profile.slug), "Duplicate published profile slug: " + profile.slug);
  bySlug.set(profile.slug, profile);

  for (const localePath of [profile.slug + ".html", path.join("hi", profile.slug + ".html")]) {
    const absolute = path.join(ROOT, localePath);
    assert.ok(fs.existsSync(absolute), "Missing published profile page: " + localePath);
    const html = fs.readFileSync(absolute, "utf8");
    assert.ok(html.includes('data-profile-slug="' + profile.slug + '"'), "Profile page slug does not match its data record: " + localePath);
    assert.ok(html.includes('data-prerendered="true"'), "Published profile must be pre-rendered, not a thin client-only placeholder: " + localePath);
  }

  assert.ok(sitemap.includes("<loc>" + BASE_URL + "/" + profile.slug + "</loc>"), "English profile missing from sitemap: " + profile.slug);
  assert.ok(sitemap.includes("<loc>" + BASE_URL + "/hi/" + profile.slug + "</loc>"), "Hindi profile missing from sitemap: " + profile.slug);
}

const directories = [
  { file: "global-top-100.html", label: "World", rank: profile => profile.rank_global_2026 },
  { file: "india-top-100.html", label: "India", rank: profile => profile.rank_scope === "India" ? profile.rank_india_2026 : null },
  { file: "madhya-pradesh-top-100.html", label: "Madhya Pradesh", rank: profile => profile.regional_rankings?.madhya_pradesh_2026 },
  { file: "bhopal-top-100.html", label: "Bhopal", rank: profile => profile.regional_rankings?.bhopal_2026 }
];

const coverage = {};
for (const directory of directories) {
  const filePath = path.join(ROOT, directory.file);
  assert.ok(fs.existsSync(filePath), "Missing ranking directory: " + directory.file);
  const html = fs.readFileSync(filePath, "utf8");
  const rows = [...html.matchAll(/<tr\b[^>]*class="ranking-row"[^>]*>[\s\S]*?<\/tr>/gi)];
  const actual = rows.map(match => {
    const href = match[0].match(/class="person-link"[^>]*href="\.\/([^"#?]+)"/i);
    assert.ok(href, "Ranking row has no profile link in " + directory.file);
    const slug = decodeURIComponent(href[1]).replace(/\.html?$/i, "");
    assert.ok(bySlug.has(slug), "Ranking row links to an unpublished/missing profile: " + directory.label + " / " + slug);
    return slug;
  });
  assert.equal(new Set(actual).size, actual.length, "Duplicate person/profile rows in " + directory.label + " directory.");

  const expected = published
    .filter(profile => Number.isInteger(directory.rank(profile)) && directory.rank(profile) >= 1 && directory.rank(profile) <= 100)
    .map(profile => profile.slug);
  assert.equal(actual.length, expected.length, directory.label + " directory row count does not match reviewed Top 100 data.");
  assert.deepEqual([...actual].sort(), [...expected].sort(), directory.label + " directory does not match the reviewed Top 100 profile set.");

  const coverageMatch = html.match(/(\d+)\s*\/\s*100/);
  assert.ok(coverageMatch, "Directory does not visibly disclose source-reviewed coverage: " + directory.file);
  assert.equal(Number(coverageMatch[1]), actual.length, "Visible coverage counter is stale in " + directory.file);
  coverage[directory.label] = actual.length + "/100";
}

console.log("RICHLIST profile-page and directory consistency checks passed.");
console.log(JSON.stringify({ publishedProfiles: published.length, bilingualPages: published.length * 2, coverage }, null, 2));
