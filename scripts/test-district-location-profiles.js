import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const records = JSON.parse(readFileSync("data/billionaires.json","utf8"));
const map = JSON.parse(readFileSync("data/location-profiles.json","utf8"));
const bySlug = new Map(records.map(item=>[item.slug,item]));
assert.equal(map.schema_version,1);
assert.equal(map.reviewed_at,"2026-12-30");
assert.match(map.basis,/not a person's residence/i);
assert.match(map.rank_policy,/No district-specific personal wealth rank/i);
assert.equal(map.profiles.length,15,"Bhopal 6 + Indore 6 + Dhar 3 business-location associations");
for(const item of map.profiles) {
  assert.ok(bySlug.has(item.profile_slug),"Unknown profile: "+item.profile_slug);
  assert.ok(["bhopal","indore","dhar"].includes(item.district_slug));
  assert.ok(item.company && item.evidence_en && item.evidence_hi);
  assert.ok(Array.isArray(item.sources) && item.sources.length>0);
  for(const source of item.sources) assert.match(source.url,/^https:\/\//);
}
const unique = new Set(map.profiles.map(x=>x.profile_slug+"|"+x.district_slug));
assert.equal(unique.size,map.profiles.length,"Duplicate profile/district relationship");
const expected = {
  indore:["vinod-kumar-agarwal","anurag-mundhra","dinesh-patidar","nitin-agrawal","sunil-chordia","vimal-todi"],
  dhar:["dinesh-patidar","sunil-chordia","vimal-todi"]
};
for(const [district,slugs] of Object.entries(expected)) {
  for(const lang of ["","hi/"]) {
    const path = lang+district+"-rich-person-profiles.html";
    const html = readFileSync(path,"utf8");
    const rows = [...html.matchAll(/<tr\b[^>]*class="[^"]*ranking-row[^"]*"[^>]*>[\s\S]*?<\/tr>/g)].map(m=>m[0]);
    const rowSlugs = rows.map(row=>row.match(/href=["'](?:\.\/)?(?:hi\/)?([^"'?#]+?)(?:\.html)?["']/)?.[1]).filter(Boolean);
    assert.deepEqual(rowSlugs.sort(),slugs.slice().sort(),path+" row slugs must match reviewed district associations");
    assert.match(html,/Business-location evidence|व्यवसायिक स्थान का प्रमाण/);
    assert.doesNotMatch(html,/data-ranking-snapshot-region=/,"No district chart without district-specific valuations");
    assert.doesNotMatch(html,/regional-unranked-section/,"Do not mix unranked local business leaders into the wealth profiles");
    assert.doesNotMatch(html,/"@type":"ItemList"/,"Do not expose district-level rankings as structured data");
    assert.match(html,/not a district|district-level richest|जिले की संपत्ति रैंकिंग|जिले की आधिकारिक/i);
    assert.match(html,/<meta name="robots" content="index,follow">/);
    for(const row of rows) assert.equal((row.match(/class="rank-cell/g)||[]).length,3,"District pages must show only MP rank and business-location evidence");
  }
}
for(const district of ["bhopal","indore","dhar"]) {
  const entries=map.profiles.filter(x=>x.district_slug===district);
  assert.equal(entries.length,district==="dhar"?3:6);
}
const en=readFileSync("locations.html","utf8"), hi=readFileSync("hi/locations.html","utf8");
for(const path of [
  "https://richlist.pages.dev/indore-rich-person-profiles",
  "https://richlist.pages.dev/hi/indore-rich-person-profiles",
  "https://richlist.pages.dev/dhar-rich-person-profiles",
  "https://richlist.pages.dev/hi/dhar-rich-person-profiles"
]) assert.ok(readFileSync("sitemap.xml","utf8").includes("<loc>"+path+"</loc>"),"Missing sitemap URL "+path);
assert.match(en,/id="geo-bhopal"[\s\S]*?href="\.\/bhopal-top-100\.html"/);
assert.match(en,/id="geo-indore"[\s\S]*?href="\.\/indore-rich-person-profiles\.html"/);
assert.match(en,/id="geo-dhar"[\s\S]*?href="\.\/dhar-rich-person-profiles\.html"/);
assert.match(hi,/id="geo-dhar"[\s\S]*?href="\.\/dhar-rich-person-profiles\.html"/);
console.log("RICHLIST district profile pages: Indore 6, Dhar 3; sourced associations, bilingual pages, MP ranks only, and no district rank or residence claim.");
