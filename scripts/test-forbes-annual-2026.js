import assert from "node:assert/strict";
import fs from "node:fs";

const data=JSON.parse(fs.readFileSync("data/forbes-world-billionaires-2026-top-10.json","utf8"));
assert.equal(data.publisher,"Forbes");
assert.equal(data.published_date,"2026-03-10");
assert.equal(data.valuation_as_of_date,"2026-03-01");
assert.equal(data.billionaires_count,3428);
assert.equal(data.combined_net_worth_usd_trillion,20.1);
assert.equal(data.records.length,10);
assert.deepEqual(data.records.map(x=>x.rank),[1,2,3,4,5,6,7,8,9,10]);
assert.deepEqual(data.records.map(x=>x.net_worth_usd_billion),[839,257,237,224,222,190,171,154,149,148]);
assert.equal(data.records[0].name,"Elon Musk");
assert.equal(data.records[9].name,"Amancio Ortega");
assert.equal(data.records.filter(x=>x.photo_url).length,9);
for(const row of data.records){
  assert.ok(row.slug && row.name && row.name_hi && row.nationality && row.wealth_source);
  if(row.photo_url){
    assert.match(row.photo_url,/^https:\/\/richlist\.pages\.dev\/assets\/library\/people\//);
    assert.ok(row.photo_credit && row.photo_source_url && row.photo_license && row.photo_license_url);
    assert.equal(row.photo_status,"licensed_first_party_asset");
  } else {
    assert.equal(row.name,"Amancio Ortega");
    assert.equal(row.photo_status,"not_available_under_verified_reuse_license");
  }
}
for(const row of data.records){
  assert.ok(!Object.hasOwn(row,"estimated_net_worth"),"Annual rows must not copy current profile wealth.");
  assert.ok(!Object.hasOwn(row,"rank_global_2026"),"Annual rows must not overwrite current global ranks.");
  assert.ok(!Object.hasOwn(row,"as_of_date"),"Annual rows must not reuse current profile valuation dates.");
}
assert.equal(data.valuation_as_of_date,"2026-03-01","Annual valuation date belongs to the annual source dataset.");

for(const path of ["global-top-100.html","hi/global-top-100.html"]){
  const html=fs.readFileSync(path,"utf8");
  assert.equal((html.match(/id="forbes-annual-2026"/g)||[]).length,1,path+" must have exactly one 2026 annual photo section.");
  assert.ok(html.includes('id="forbes-annual-2026-grid"'),path+" must include the card grid.");
  assert.ok(html.includes('/assets/forbes-annual-2026.js'),path+" must load the card renderer.");
  assert.ok(html.includes('href="#forbes-annual-2026"'),path+" must link to the section from the hero.");
  assert.ok(html.includes("en.wikipedia.org/wiki/The_World%27s_Billionaires"),path+" must link to the requested Wikipedia article.");
  assert.ok(html.includes("forbes.com/sites/chasewithorn/2026/03/10/forbes-worlds-billionaires-list-2026-the-top-200/"),path+" must link to Forbes' primary 2026 list.");
}
const styles=fs.readFileSync("styles.css","utf8");
assert.match(styles,/\.forbes-annual-2026-grid\{display:grid;grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
assert.match(styles,/@media\(max-width:760px\)\{\.forbes-annual-2026\{[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
console.log("RICHLIST Forbes 2026 annual photo checks passed: source dates, 10 ranks, 9 reusable portraits, 1 transparent no-photo placeholder, EN/HI cards and responsive layout.");
