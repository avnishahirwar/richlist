import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const en=readFileSync("locations.html","utf8");
const hi=readFileSync("hi/locations.html","utf8");
const sitemap=readFileSync("sitemap.xml","utf8");
const home=readFileSync("index.html","utf8");
const hiHome=readFileSync("hi/index.html","utf8");
const script=readFileSync("assets/locations.js","utf8");
for(const [label,html] of [["English",en],["Hindi",hi]]) {
 assert.equal((html.match(/data-type="state"/g)||[]).length,28,label+" must list all 28 Indian states");
 assert.equal((html.match(/data-type="ut"/g)||[]).length,8,label+" must list all 8 union territories");
 assert.equal((html.match(/data-type="district"/g)||[]).length,55,label+" must list all 55 MP districts");
 assert.equal((html.match(/data-slug="/g)||[]).length,91,label+" must contain 91 regional cards");
 assert.match(html,/countries\.html/,label+" must link to the 195-country directory");
 assert.match(html,/india\.gov\.in/,label+" must cite the official state/UT source");
 assert.match(html,/mppcb\.mp\.gov\.in/,label+" must cite the MP district source");
 const ids=[...html.matchAll(/data-slug="([^"]+)"/g)].map(x=>x[1]);
 assert.equal(new Set(ids).size,91,label+" regional slugs must be unique");
}
for(const d of ["Bhopal","Indore","Maihar","Mauganj","Pandhurna"]) assert.ok(en.includes('data-slug="'+d.toLowerCase()+'"'),"Missing MP district "+d);
assert.match(sitemap,/<loc>https:\/\/richlist\.pages\.dev\/locations<\/loc>/);
assert.match(sitemap,/<loc>https:\/\/richlist\.pages\.dev\/hi\/locations<\/loc>/);
assert.match(home,/href="\.\/locations\.html"/);
assert.match(hiHome,/href="\.\/locations\.html"/);
assert.match(script,/location-search/);
assert.ok(script.includes("card.dataset.status===status.value"));
console.log("RICHLIST location directory: 28 states, 8 UTs, 55 MP districts in English and Hindi; sitemap and navigation checks passed.");
