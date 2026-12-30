import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const records = JSON.parse(readFileSync("data/billionaires.json","utf8"));
const map = JSON.parse(readFileSync("data/location-profiles.json","utf8"));
const bySlug = new Map(records.map(item=>[item.slug,item]));
assert.equal(map.schema_version,1);
assert.equal(map.reviewed_at,"2026-12-30");
assert.match(map.basis,/not a person's residence/i);
assert.match(map.rank_policy,/No district-specific personal wealth rank/i);
assert.equal(map.profiles.length,16,"Bhopal 6 + Indore 6 + Dhar 3 + Dewas 1 business-location associations");
for(const item of map.profiles) {
  assert.ok(bySlug.has(item.profile_slug),"Unknown profile: "+item.profile_slug);
  assert.ok(["bhopal","indore","dhar","dewas"].includes(item.district_slug));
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
for(const district of ["bhopal","indore","dhar","dewas"]) {
  const entries=map.profiles.filter(x=>x.district_slug===district);
  assert.equal(entries.length,district==="dhar"?3:district==="dewas"?1:6);
}
for(const lang of ["","hi/"]) {
  const path=lang+"dewas-rich-person-profiles.html";
  const html=readFileSync(path,"utf8");
  assert.match(html,/suresh-singh-bhadoria\.html/);
  assert.match(html,/not ranked|रैंक नहीं/i);
  assert.match(html,/personal net worth|व्यक्तिगत नेट-वर्थ|व्यक्तिगत संपत्ति/i);
  assert.doesNotMatch(html,/data-ranking-snapshot-region=/);
  assert.match(html,/amaltasuniversity\.in\/leadership\/founder-chairman/);
  assert.match(html,/ugc\.gov\.in/);
}
const consolidated=JSON.parse(readFileSync("data/regional-richest.json","utf8"));
assert.equal(consolidated.states.length,28);
assert.equal(consolidated.districts.length,55);
assert.equal(consolidated.districts.filter(r=>r.person).length,55);
assert.equal(consolidated.districts.filter(r=>r.status==="leader").length,2);
assert.equal(consolidated.districts.filter(r=>r.status==="candidate").length,53);
assert.equal(consolidated.districts.filter(r=>r.status==="pending").length,0);
for(const r of consolidated.districts) {
 assert.ok(r.person ? r.person.sources?.length>0 : r.status==="pending");
 if(r.person) assert.ok(r.person.name && r.person.basis_en && r.person.basis_hi);
}
const en=readFileSync("madhya-pradesh-districts.html","utf8"), hi=readFileSync("hi/madhya-pradesh-districts.html","utf8");
for(const path of [
  "https://richlist.pages.dev/indore-rich-person-profiles",
  "https://richlist.pages.dev/hi/indore-rich-person-profiles",
  "https://richlist.pages.dev/dhar-rich-person-profiles",
  "https://richlist.pages.dev/hi/dhar-rich-person-profiles",
  "https://richlist.pages.dev/dewas-rich-person-profiles",
  "https://richlist.pages.dev/hi/dewas-rich-person-profiles"
]) assert.ok(readFileSync("sitemap.xml","utf8").includes("<loc>"+path+"</loc>"),"Missing sitemap URL "+path);
assert.equal((en.match(/data-person-count="1"/g)||[]).length,55);
assert.equal((en.match(/data-status="candidate"/g)||[]).length,53);
assert.match(en,/Neena Vikram Verma/);
assert.match(en,/Vinod Kumar Agarwal/);
assert.match(en,/Dilip Suryavanshi/);
assert.doesNotMatch(en,/regional-person-name[^<]*Suresh Singh Bhadoria/);
console.log("District research associations remain preserved; consolidated directory exposes one affidavit/wealth record for each of the 55 districts.");
