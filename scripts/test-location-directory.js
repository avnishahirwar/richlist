import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const en=readFileSync("locations.html","utf8"),hi=readFileSync("hi/locations.html","utf8");
const de=readFileSync("madhya-pradesh-districts.html","utf8"),dh=readFileSync("hi/madhya-pradesh-districts.html","utf8");
const data=JSON.parse(readFileSync("data/regional-richest.json","utf8"));
const sitemap=readFileSync("sitemap.xml","utf8"),home=readFileSync("index.html","utf8"),hiHome=readFileSync("hi/index.html","utf8");
const script=readFileSync("assets/locations.js","utf8"),css=readFileSync("assets/locations.css","utf8");
assert.equal(data.states.length,28,"Exactly 28 states are included; union territories are excluded");
assert.equal(data.districts.length,55,"All 55 Madhya Pradesh districts are included");
assert.equal(data.districts.filter(r=>r.status==="leader").length,2,"Only Bhopal and Indore are source-reported local leaders");
assert.equal(data.districts.filter(r=>r.status==="candidate").length,1,"Dhar is a business-location candidate only");
assert.equal(data.districts.filter(r=>r.status==="pending").length,52,"Other districts remain unverified");
for(const r of data.districts) {
 assert.ok(r.person ? r.person.sources?.length>0 : r.status==="pending","District person/source consistency: "+r.slug);
}

assert.equal(data.states.filter(r=>r.status==="leader").length,10,"Ten states have a source-reported 2026 leader");
assert.equal(data.states.filter(r=>r.status==="origin").length,3,"Origin-only names must be explicit");
assert.equal(data.states.filter(r=>r.status==="candidate").length,2,"Candidates must not be reported as #1");
assert.equal(data.states.filter(r=>r.status==="pending").length,13,"Thirteen states remain unverified");
for(const r of [...data.states,...data.districts]) {
 assert.ok(["leader","origin","candidate","pending"].includes(r.status),"Unexpected regional status for "+r.slug);
 if(r.person) {
  assert.ok(r.person.name && r.person.sources?.length,"Every selected person needs a source");
  assert.ok(r.person.basis_en && r.person.basis_hi,"Every selected person needs a geography/evidence note");
  assert.ok(r.status!=="pending","Pending regions cannot carry a selected person");
 }
}

for(const [label,html] of [["English state directory",en],["Hindi state directory",hi]]) {
 assert.equal((html.match(/data-type="state"/g)||[]).length,28,label+" contains 28 states");
 assert.equal((html.match(/data-type="ut"/g)||[]).length,0,label+" excludes union territories");
 assert.equal((html.match(/data-type="district"/g)||[]).length,0,label+" excludes districts");
 assert.equal((html.match(/data-person-count="1"/g)||[]).length,data.states.filter(r=>r.person).length,label+" contains one or zero people per state");
 assert.ok(!/href="\.\/(?:hi\/)?[a-z0-9-]+\.html"/.test(html.slice(html.indexOf('<section class="geo-section" id="india-states">'),html.indexOf('<section class="location-sources"'))),label+" must not link person profile pages");
 assert.match(html,/madhya-pradesh-districts\.html/);
 assert.match(html,/<link rel="canonical" href="https:\/\/richlist\.pages\.dev\/(hi\/)?locations">/);
}
for(const [label,html] of [["English MP directory",de],["Hindi MP directory",dh]]) {
 assert.equal((html.match(/data-type="district"/g)||[]).length,55,label+" contains 55 districts");
 assert.equal((html.match(/data-person-count="1"/g)||[]).length,data.districts.filter(r=>r.person).length,label+" has at most one person per district");
 assert.equal((html.match(/data-person-count="0"/g)||[]).length,data.districts.filter(r=>!r.person).length,label+" shows unknown districts explicitly");
 assert.equal((html.match(/data-type="state"|data-type="ut"/g)||[]).length,0,label+" excludes states/UTs");
 assert.match(html,/mppcb\.mp\.gov\.in/);
 assert.match(html,/<link rel="canonical" href="https:\/\/richlist\.pages\.dev\/(hi\/)?madhya-pradesh-districts">/);
}
for(const slug of ["bhopal","indore","dhar","dewas","maihar","mauganj","pandhurna"])assert.ok(de.includes('data-slug="'+slug+'"'),"Missing MP district "+slug);
assert.equal(data.states.find(r=>r.slug==="madhya-pradesh").person.name,"Vinod Kumar Agarwal");
assert.equal(data.districts.find(r=>r.slug==="indore").person.name,"Vinod Kumar Agarwal");
assert.equal(data.districts.find(r=>r.slug==="bhopal").person.name,"Dilip Suryavanshi");
assert.equal(data.districts.find(r=>r.slug==="dhar").status,"candidate");
assert.equal(data.districts.filter(r=>r.person).length,3,"Only Bhopal, Indore and one clearly labelled Dhar candidate have names");
for(const card of [...de.matchAll(/<article class="geo-card[\s\S]*?<\/article>/g)].map(x=>x[0])) {
 assert.ok((card.match(/data-person-count="1"/g)||[]).length+(card.match(/data-person-count="0"/g)||[]).length===1,"One person maximum in each district card");
 assert.doesNotMatch(card,/href="\.\/(?:hi\/)?[a-z0-9-]+\.html"/,"Directory cards must not open individual profile pages");
}
assert.match(de,/href="\.\/hi\/madhya-pradesh-districts\.html">हिन्दी/);
assert.match(dh,/href="\.\.\/madhya-pradesh-districts\.html">English/);
assert.match(sitemap,/<loc>https:\/\/richlist\.pages\.dev\/locations<\/loc>/);
assert.match(sitemap,/<loc>https:\/\/richlist\.pages\.dev\/hi\/locations<\/loc>/);
assert.match(sitemap,/<loc>https:\/\/richlist\.pages\.dev\/madhya-pradesh-districts<\/loc>/);
assert.match(sitemap,/<loc>https:\/\/richlist\.pages\.dev\/hi\/madhya-pradesh-districts<\/loc>/);
assert.match(home,/href="\.\/locations\.html">Richest by Indian State/);
assert.match(home,/href="\.\/madhya-pradesh-districts\.html"/);
assert.match(hiHome,/href="\.\/locations\.html">भारतीय राज्य/);
assert.match(hiHome,/href="\.\/madhya-pradesh-districts\.html"/);
for (const [label, html] of [["English home",home],["Hindi home",hiHome],["English state directory",en],["Hindi state directory",hi],["English district directory",de],["Hindi district directory",dh]]) {
 assert.doesNotMatch(html, /href=["'][^"']*countries\.html["']/, label + " must not link to the removed 195-country webpage.");
}
assert.match(script,/location-search/);assert.match(css,/regional-person-name/);
console.log("RICHLIST one-person-per-region: 28 Indian states; 55 MP districts; one or zero people per card, status/evidence labels, no individual profile links, bilingual routes and sitemap pass.");
