import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(path,"utf8");
const html = read("locations.html");
const districts = read("madhya-pradesh-districts.html");
const home = read("index.html");
const data = JSON.parse(read("data/regional-richest.json"));
const sitemap = read("sitemap.xml");
const script = read("assets/locations.js");
const css = read("assets/locations.css");
assert.equal(data.states.length,28,"Exactly 28 Indian states are included; union territories are excluded.");
assert.equal(data.districts.length,55,"All 55 Madhya Pradesh districts are included.");
assert.equal(data.districts.filter(r=>r.status==="leader").length,2);
assert.equal(data.districts.filter(r=>r.status==="candidate").length,1);
assert.equal(data.districts.filter(r=>r.status==="pending").length,52);
assert.equal(data.states.filter(r=>r.status==="leader").length,10);
assert.equal(data.states.filter(r=>r.status==="origin").length,3);
assert.equal(data.states.filter(r=>r.status==="candidate").length,2);
assert.equal(data.states.filter(r=>r.status==="pending").length,13);
for (const row of [...data.states,...data.districts]) {
  assert.ok(["leader","origin","candidate","pending"].includes(row.status));
  if (row.person) {
    assert.ok(row.person.name && row.person.sources?.length);
    assert.ok(row.person.basis_en);
    assert.ok(row.status!=="pending");
  }
}
assert.equal((html.match(/data-type="state"/g)||[]).length,28);
assert.equal((html.match(/data-type="ut"/g)||[]).length,0);
assert.equal((html.match(/data-type="district"/g)||[]).length,0);
assert.equal((html.match(/data-person-count="1"/g)||[]).length,data.states.filter(r=>r.person).length);
assert.match(html,/<link rel="canonical" href="https:\/\/richlist\.pages\.dev\/locations">/);
assert.equal((districts.match(/data-type="district"/g)||[]).length,55);
assert.equal((districts.match(/data-person-count="1"/g)||[]).length,data.districts.filter(r=>r.person).length);
assert.equal((districts.match(/data-person-count="0"/g)||[]).length,data.districts.filter(r=>!r.person).length);
assert.match(districts,/<link rel="canonical" href="https:\/\/richlist\.pages\.dev\/madhya-pradesh-districts">/);
for(const slug of ["bhopal","indore","dhar","dewas","maihar","mauganj","pandhurna"]) assert.ok(districts.includes('data-slug="'+slug+'"'));
assert.equal(data.states.find(r=>r.slug==="madhya-pradesh").person.name,"Vinod Kumar Agarwal");
assert.equal(data.districts.find(r=>r.slug==="indore").person.name,"Vinod Kumar Agarwal");
assert.equal(data.districts.find(r=>r.slug==="bhopal").person.name,"Dilip Suryavanshi");
assert.equal(data.districts.find(r=>r.slug==="dhar").status,"candidate");
assert.equal(data.districts.filter(r=>r.person).length,3);
for(const card of [...districts.matchAll(/<article class="geo-card[\s\S]*?<\/article>/g)].map(match=>match[0])) {
  assert.equal((card.match(/data-person-count="1"/g)||[]).length+(card.match(/data-person-count="0"/g)||[]).length,1);
  assert.doesNotMatch(card,/href="\.\/[a-z0-9-]+\.html"/);
}
assert.match(sitemap,/<loc>https:\/\/richlist\.pages\.dev\/locations<\/loc>/);
assert.match(sitemap,/<loc>https:\/\/richlist\.pages\.dev\/madhya-pradesh-districts<\/loc>/);
assert.doesNotMatch(sitemap,/\/hi\//);
assert.match(home,/href="\.\/locations\.html">Richest by Indian State/);
assert.match(home,/href="\.\/madhya-pradesh-districts\.html"/);
assert.doesNotMatch(html,/हिन्दी|हिंदी/);
assert.doesNotMatch(districts,/हिन्दी|हिंदी/);
assert.match(script,/location-search/);
assert.match(css,/regional-person-name/);
console.log("RICHLIST English-only one-person-per-region directories passed: 28 states and 55 MP districts.");
