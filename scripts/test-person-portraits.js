import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root=process.cwd();
const read=file=>fs.readFileSync(path.join(root,file),"utf8");
const people=JSON.parse(read("data/billionaires.json"));
const withPortraits=people.filter(person=>person.image?.url);

assert.ok(withPortraits.length>0,"At least one profile must carry a sourced portrait.");
for(const person of withPortraits){
  const image=person.image;
  assert.match(image.url,/^https:\/\//i,person.slug+" portrait must use HTTPS.");
  assert.ok(image.alt,person.slug+" portrait must have useful alt text.");
  assert.ok(image.credit,person.slug+" portrait must preserve attribution.");
  assert.ok(image.license,person.slug+" portrait must preserve its licence.");
  assert.match(image.license_url,/^https:\/\//i,person.slug+" portrait must link to its licence.");
  assert.match(image.source_url,/^https:\/\//i,person.slug+" portrait must link to its source.");
}

const ranking=read("assets/ranking-directory.js");
for(const token of ["ranking-person-portrait","profile.image","loading=\"lazy\"","image.credit","image.license"]){
  assert.ok(ranking.includes(token),"Ranking portrait code must include "+token);
}
for(const page of [
  "global-top-100.html","india-top-100.html","madhya-pradesh-top-100.html","bhopal-top-100.html",
  "hi/global-top-100.html","hi/india-top-100.html","hi/madhya-pradesh-top-100.html","hi/bhopal-top-100.html"
]){
  const html=read(page);
  const prefix=page.startsWith("hi/")?"../":"./";
  assert.ok(html.includes(prefix+"assets/ranking-directory.js"),page+" must use the shared deferred ranking script.");
}

const countries=read("assets/countries.js");
assert.ok(countries.includes("loadPersonPortraits"),"Country directory must map profile portraits.");
assert.ok(countries.includes('if(image&&/^https:\\/\\//i.test(image.url||"")){'),"Country directory must accept standard HTTPS portrait URLs.");
assert.ok(countries.includes("country-person-photo"),"Country person rows must render portrait or explicit placeholder.");
assert.ok(countries.includes("/api/intelligence/people?limit=500"),"Portrait mapping must use first-party profiles.");

const today=read("assets/today.js");
assert.ok(today.includes("today-mover-photo"),"Today mover names must show a matching portrait.");
assert.ok(today.includes("profilesBySlug"),"Today portraits must be matched by the actual profile slug.");

const compare=read("assets/compare.js");
assert.ok(compare.includes("compare-result-person-photo"),"Free comparison cards must show a portrait or clear placeholder.");
assert.ok(compare.includes("person-photo"),"Downloaded HTML comparison reports must preserve portraits.");
const premium=read("assets/premium.js");
assert.ok(premium.includes("comparison-person-portrait"),"Premium comparison headers must show portrait or placeholder.");
const comparisonApi=read("functions/_lib/premium_compare.js");
assert.ok(comparisonApi.includes("licenseUrl"),"Premium comparison API must preserve portrait attribution metadata.");

const research=read("assets/research-modules.js");
assert.ok(research.includes("personIdentity"),"Research workbench must render person portraits.");
assert.ok(research.includes("research-dossier-identity"),"Dossiers must include person portraits.");
assert.ok(research.includes("research-ownership-person"),"Ownership relationships must include person portraits.");
assert.ok(research.includes("loadProfilesBySlug"),"Research portraits must be matched from first-party records.");

const profileJs=read("assets/profile.js");
assert.ok(profileJs.includes("Portrait not yet available from a verified reusable source."),"Missing portrait must be disclosed on individual profile pages.");
const homeJs=read("app.js");
assert.ok(homeJs.includes("portraitInitials"),"Homepage must use a person-specific placeholder where no photo is licensed.");

const css=read("styles.css");
for(const token of [
 ".ranking-person-portrait",".country-person-photo",".today-mover-photo",
 ".comparison-person-portrait",".compare-result-person-photo",".research-person-photo"
]){
  assert.ok(css.includes(token),"Shared stylesheet must style "+token);
}

console.log("RICHLIST person portrait checks passed.");
console.log("Verified "+withPortraits.length+" source-attributed profile portraits and image support across ranking, country, Today, comparison, profile and premium research views.");
