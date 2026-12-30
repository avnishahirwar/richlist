import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const en=readFileSync("locations.html","utf8"),hi=readFileSync("hi/locations.html","utf8");
const de=readFileSync("madhya-pradesh-districts.html","utf8"),dh=readFileSync("hi/madhya-pradesh-districts.html","utf8");
const data=JSON.parse(readFileSync("data/regional-richest.json","utf8"));
const sitemap=readFileSync("sitemap.xml","utf8"),home=readFileSync("index.html","utf8"),hiHome=readFileSync("hi/index.html","utf8");
const countries=readFileSync("countries.html","utf8"),hiCountries=readFileSync("hi/countries.html","utf8");
const script=readFileSync("assets/locations.js","utf8"),css=readFileSync("assets/locations.css","utf8");
assert.equal(data.states.length,28);
assert.equal(data.states.filter(r=>r.person).length,28,"Each of India's 28 states has one person");
assert.equal(data.states.filter(r=>r.status==="leader").length,10);
assert.equal(data.states.filter(r=>r.status==="origin").length,3);
assert.equal(data.states.filter(r=>r.status==="candidate").length,15);
assert.equal(data.states.filter(r=>r.status==="pending").length,0);
assert.equal(data.districts.length,55);
assert.equal(data.districts.filter(r=>r.person).length,55,"Each MP district has one person");
assert.equal(data.districts.filter(r=>r.status==="leader").length,2);
assert.equal(data.districts.filter(r=>r.status==="candidate").length,53);
assert.equal(data.districts.filter(r=>r.status==="pending").length,0);
for(const [label,html] of [["English states",en],["Hindi states",hi]]) {
 assert.equal((html.match(/data-type="state"/g)||[]).length,28);
 assert.equal((html.match(/data-type="ut"/g)||[]).length,0);
 assert.equal((html.match(/data-type="district"/g)||[]).length,0);
 assert.equal((html.match(/data-person-count="1"/g)||[]).length,28);
 assert.equal((html.match(/data-person-count="0"/g)||[]).length,0);
 assert.match(html,/madhya-pradesh-districts\.html/);
 assert.match(html,/<link rel="canonical" href="https:\/\/richlist\.pages\.dev\/(hi\/)?locations">/);
}
for(const [label,html] of [["English districts",de],["Hindi districts",dh]]) {
 assert.equal((html.match(/data-type="district"/g)||[]).length,55);
 assert.equal((html.match(/data-person-count="1"/g)||[]).length,55);
 assert.equal((html.match(/data-person-count="0"/g)||[]).length,0);
 assert.equal((html.match(/data-status="candidate"/g)||[]).length,53);
 assert.match(html,/myneta\.info/);
 assert.match(html,/<link rel="canonical" href="https:\/\/richlist\.pages\.dev\/(hi\/)?madhya-pradesh-districts">/);
 assert.match(html,/not personal net worth|not a ranking of every district resident|निजी नेट-वर्थ|सभी निवासियों की संपत्ति ranking/i);
}
for(const slug of ["bhopal","indore","dhar","dewas","maihar","mauganj","pandhurna"])assert.ok(de.includes('data-slug="'+slug+'"'),"Missing district "+slug);
assert.equal(data.districts.find(r=>r.slug==="bhopal").person.name,"Dilip Suryavanshi");
assert.equal(data.districts.find(r=>r.slug==="indore").person.name,"Vinod Kumar Agarwal");
assert.equal(data.districts.find(r=>r.slug==="ratlam").person.name,"Chetanya Kashyap");
assert.equal(data.districts.find(r=>r.slug==="katni").person.name,"Sanjay Satyendra Pathak");
assert.equal(data.districts.find(r=>r.slug==="dewas").person.name,"Gayatri Raje Puar");
assert.equal(data.districts.find(r=>r.slug==="dhar").person.name,"Neena Vikram Verma");
assert.equal(data.states.find(r=>r.slug==="arunachal-pradesh").person.name,"Pema Khandu");
assert.equal(data.states.find(r=>r.slug==="meghalaya").person.name,"Metbah Lyngdoh");
for(const r of [...data.states,...data.districts]){
 assert.ok(r.person.name&&r.person.basis_en&&r.person.basis_hi,"Missing selected-person evidence: "+r.slug);
 assert.ok(Array.isArray(r.person.sources)&&r.person.sources.length>0,"Missing sources: "+r.slug);
 for(const s of r.person.sources)assert.match(s.url,/^https:\/\//);
}
assert.ok(de.includes('href="./hi/madhya-pradesh-districts.html">हिन्दी'));
assert.ok(dh.includes('href="../madhya-pradesh-districts.html">English'));
assert.match(home,/href="\.\/locations\.html">Richest by Indian State/);
assert.match(home,/href="\.\/madhya-pradesh-districts\.html"/);
assert.match(hiHome,/href="\.\/locations\.html">भारतीय राज्य/);
assert.match(hiHome,/href="\.\/madhya-pradesh-districts\.html"/);
assert.match(countries,/href="\.\/locations\.html">Richest by Indian State/);
assert.match(hiCountries,/href="\.\/locations\.html">भारतीय राज्य/);
assert.match(script,/location-search/);assert.match(css,/regional-person-wealth/);
assert.match(sitemap,/<loc>https:\/\/richlist\.pages\.dev\/madhya-pradesh-districts<\/loc>/);
assert.match(sitemap,/<loc>https:\/\/richlist\.pages\.dev\/hi\/madhya-pradesh-districts<\/loc>/);
console.log("RICHLIST: one sourced entry on all 28 states and 55 MP district cards, affidavit vs wealth estimate labels, bilingual search, source links and routes pass.");
