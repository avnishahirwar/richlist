import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const records=JSON.parse(readFileSync("data/billionaires.json","utf8"));
const map=JSON.parse(readFileSync("data/location-profiles.json","utf8"));
const bySlug=new Map(records.map(item=>[item.slug,item]));
assert.equal(map.schema_version,1);
assert.equal(map.reviewed_at,"2026-12-30");
assert.match(map.basis,/not a person's residence/i);
assert.match(map.rank_policy,/No district-specific personal wealth rank/i);
assert.equal(map.profiles.length,16);
for(const item of map.profiles){
  assert.ok(bySlug.has(item.profile_slug),"Unknown profile: "+item.profile_slug);
  assert.ok(["bhopal","indore","dhar","dewas"].includes(item.district_slug));
  assert.ok(item.company && item.evidence_en);
  assert.ok(Array.isArray(item.sources)&&item.sources.length>0);
  for(const source of item.sources)assert.match(source.url,/^https:\/\//);
}
assert.equal(new Set(map.profiles.map(x=>x.profile_slug+"|"+x.district_slug)).size,map.profiles.length);
const expected={indore:["vinod-kumar-agarwal","anurag-mundhra","dinesh-patidar","nitin-agrawal","sunil-chordia","vimal-todi"],dhar:["dinesh-patidar","sunil-chordia","vimal-todi"]};
for(const [district,slugs] of Object.entries(expected)){
  const file=district+"-rich-person-profiles.html";
  const html=readFileSync(file,"utf8");
  const rows=[...html.matchAll(/<tr\b[^>]*class="[^"]*ranking-row[^"]*"[^>]*>[\s\S]*?<\/tr>/g)].map(match=>match[0]);
  const rowSlugs=rows.map(row=>row.match(/href=["'](?:\.\/)?([a-z0-9-]+)(?:\.html)?["']/)?.[1]).filter(Boolean);
  assert.deepEqual(rowSlugs.sort(),slugs.slice().sort(),file+" row slugs must match reviewed district associations");
  assert.match(html,/Business-location evidence/);
  assert.doesNotMatch(html,/data-ranking-snapshot-region=/);
  assert.doesNotMatch(html,/regional-unranked-section/);
  assert.doesNotMatch(html,/"@type":"ItemList"/);
  assert.match(html,/district-level richest|not a district/i);
  assert.match(html,/<meta name="robots" content="index,follow">/);
  for(const row of rows)assert.equal((row.match(/class="rank-cell/g)||[]).length,3);
}
for(const district of ["bhopal","indore","dhar","dewas"]){
  const entries=map.profiles.filter(item=>item.district_slug===district);
  assert.equal(entries.length,district==="dhar"?3:district==="dewas"?1:6);
}
const dewas=readFileSync("dewas-rich-person-profiles.html","utf8");
assert.match(dewas,/suresh-singh-bhadoria\.html/);
assert.match(dewas,/not ranked/i);
assert.match(dewas,/personal net worth/i);
assert.doesNotMatch(dewas,/data-ranking-snapshot-region=/);
assert.match(dewas,/amaltasuniversity\.in\/leadership\/founder-chairman/);
assert.match(dewas,/ugc\.gov\.in/);
const consolidated=JSON.parse(readFileSync("data/regional-richest.json","utf8"));
assert.equal(consolidated.states.length,28);
assert.equal(consolidated.districts.length,55);
assert.equal(consolidated.districts.filter(row=>row.person).length,3);
assert.equal(consolidated.districts.filter(row=>row.status==="leader").length,2);
assert.equal(consolidated.districts.filter(row=>row.status==="candidate").length,1);
assert.equal(consolidated.districts.filter(row=>row.status==="pending").length,52);
for(const row of consolidated.districts){
  assert.ok(row.person?row.person.sources?.length>0:row.status==="pending");
  if(row.person)assert.ok(row.person.name&&row.person.basis_en);
}
const districts=readFileSync("madhya-pradesh-districts.html","utf8");
const sitemap=readFileSync("sitemap.xml","utf8");
for(const url of ["https://richlist.pages.dev/indore-rich-person-profiles","https://richlist.pages.dev/dhar-rich-person-profiles","https://richlist.pages.dev/dewas-rich-person-profiles"])assert.ok(sitemap.includes("<loc>"+url+"</loc>"),"Missing sitemap URL "+url);
assert.doesNotMatch(sitemap,/\/hi\//);
assert.equal((districts.match(/data-person-count="1"/g)||[]).length,3);
assert.match(districts,/data-status="candidate"/);
assert.match(districts,/Dinesh Patidar/);
assert.match(districts,/Vinod Kumar Agarwal/);
assert.match(districts,/Dilip Suryavanshi/);
assert.doesNotMatch(districts,/Suresh Singh Bhadoria/);
console.log("District source-profile dataset and English-only consolidated location directory checks passed.");
