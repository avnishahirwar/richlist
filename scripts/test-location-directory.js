import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const en=readFileSync("locations.html","utf8"),hi=readFileSync("hi/locations.html","utf8");
const de=readFileSync("madhya-pradesh-districts.html","utf8"),dh=readFileSync("hi/madhya-pradesh-districts.html","utf8");
const sitemap=readFileSync("sitemap.xml","utf8"),home=readFileSync("index.html","utf8"),hiHome=readFileSync("hi/index.html","utf8");
const countries=readFileSync("countries.html","utf8"),hiCountries=readFileSync("hi/countries.html","utf8");
const script=readFileSync("assets/locations.js","utf8"),css=readFileSync("assets/locations.css","utf8");
for(const [label,html] of [["English state hub",en],["Hindi state hub",hi]]) {
 assert.equal((html.match(/data-type="state"/g)||[]).length,28,label+" must contain all 28 states");
 assert.equal((html.match(/data-type="ut"/g)||[]).length,8,label+" must contain all 8 UTs");
 assert.equal((html.match(/data-type="district"/g)||[]).length,0,label+" must not include districts");
 assert.equal((html.match(/data-slug="/g)||[]).length,36,label+" must have 36 state/UT cards");
 assert.match(html,/india\.gov\.in/,label+" must cite official India geography source");
 assert.match(html,/madhya-pradesh-districts\.html/,label+" must link the separate district directory");
 assert.match(html,/<link rel="canonical" href="https:\/\/richlist\.pages\.dev\/(hi\/)?locations">/);
}
for(const [label,html] of [["English MP districts",de],["Hindi MP districts",dh]]) {
 assert.equal((html.match(/data-type="district"/g)||[]).length,55,label+" must list all 55 districts");
 assert.equal((html.match(/data-type="district" data-status="available"/g)||[]).length,4,label+" must mark four districts with sourced pages");
 assert.equal((html.match(/data-type="district" data-status="pending"/g)||[]).length,51,label+" must keep 51 districts pending");
 assert.equal((html.match(/data-type="state"|data-type="ut"/g)||[]).length,0,label+" must not mix state/UT cards");
 assert.match(html,/mppcb\.mp\.gov\.in/,label+" must cite MP district source");
 assert.match(html,/not a district|district directory|जिला निर्देशिका|जिला-स्तरीय संपत्ति रैंकिंग|पूरी संपत्ति रैंकिंग/i);
 assert.match(html,/<link rel="canonical" href="https:\/\/richlist\.pages\.dev\/(hi\/)?madhya-pradesh-districts">/);
}
for(const slug of ["bhopal","indore","dhar","dewas","maihar","mauganj","pandhurna"])assert.ok(de.includes('data-slug="'+slug+'"'),"Missing MP district "+slug);
assert.match(de,/id="geo-bhopal"[\s\S]*?href="\.\/bhopal-top-100\.html"/);
assert.match(de,/id="geo-indore"[\s\S]*?href="\.\/indore-rich-person-profiles\.html"/);
assert.match(de,/id="geo-dhar"[\s\S]*?href="\.\/dhar-rich-person-profiles\.html"/);
assert.match(de,/id="geo-dewas"[\s\S]*?href="\.\/dewas-rich-person-profiles\.html"/);
assert.match(dh,/id="geo-dewas"[\s\S]*?href="\.\/dewas-rich-person-profiles\.html"/);
assert.match(sitemap,/<loc>https:\/\/richlist\.pages\.dev\/locations<\/loc>/);
assert.match(sitemap,/<loc>https:\/\/richlist\.pages\.dev\/hi\/locations<\/loc>/);
assert.match(sitemap,/<loc>https:\/\/richlist\.pages\.dev\/madhya-pradesh-districts<\/loc>/);
assert.match(sitemap,/<loc>https:\/\/richlist\.pages\.dev\/hi\/madhya-pradesh-districts<\/loc>/);
assert.match(home,/href="\.\/locations\.html">Richest by Indian State/);
assert.match(home,/href="\.\/madhya-pradesh-districts\.html"/);
assert.ok(de.includes('href="./hi/madhya-pradesh-districts.html">हिन्दी'));
assert.ok(dh.includes('href="../madhya-pradesh-districts.html">English'));
assert.match(hiHome,/href="\.\/locations\.html">भारतीय राज्य/);
assert.match(hiHome,/href="\.\/madhya-pradesh-districts\.html"/);
assert.match(countries,/href="\.\/locations\.html">Richest by Indian State/);
assert.match(countries,/href="\.\/madhya-pradesh-districts\.html">MP Districts/);
assert.match(hiCountries,/href="\.\/locations\.html">भारतीय राज्य/);
assert.match(hiCountries,/href="\.\/madhya-pradesh-districts\.html">मध्य प्रदेश के जिले/);
assert.ok(script.includes("count.dataset.label"));
assert.match(script,/location-search/);
assert.match(css,/location-controls-two/);
console.log("RICHLIST state/district directories: 28 states, 8 UTs, 55 MP districts (4 available/51 pending); bilingual routes, nav, search and sitemap pass.");
