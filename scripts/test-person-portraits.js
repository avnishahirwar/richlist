import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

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
  assert.ok(image.original_url && /^https:\/\/upload\.wikimedia\.org\//i.test(image.original_url),
    person.slug+" must retain the original image URL for provenance.");
  assert.match(image.local_path,/^assets\/library\/people\/[a-z0-9-]+\/portrait\.webp$/,
    person.slug+" portrait must be stored in the first-party asset library.");
  assert.equal(image.url,"https://richlist.pages.dev/"+image.local_path,
    person.slug+" portrait must be served from the RICHLIST production host.");
  assert.equal(image.storage,"first_party_static_asset",
    person.slug+" portrait must use first-party static storage.");
  assert.equal(image.mime_type,"image/webp",person.slug+" portrait must be WebP.");
  assert.equal(image.derivative_license,image.license,
    person.slug+" must preserve the source licence for the resized derivative.");
  assert.ok(image.transformation_note,person.slug+" must disclose the WebP/resize transformation.");
  const assetPath=path.join(root,image.local_path);
  assert.ok(fs.existsSync(assetPath),person.slug+" local portrait file must exist in the repository.");
  const bytes=fs.readFileSync(assetPath);
  assert.equal(bytes.subarray(0,4).toString("ascii"),"RIFF",person.slug+" asset must be a WebP file.");
  assert.equal(bytes.subarray(8,12).toString("ascii"),"WEBP",person.slug+" asset must be a WebP file.");
  assert.equal(bytes.length,image.byte_size,person.slug+" stored byte size must match.");
  assert.equal(createHash("sha256").update(bytes).digest("hex"),image.sha256,
    person.slug+" stored checksum must match the image bytes.");

  const homeHtml=read("index.html");
  const hasHomeDirectoryCard =
    homeHtml.includes('href="./'+person.slug+'"') ||
    homeHtml.includes('href="./'+person.slug+'.html"');
  assert.ok(!hasHomeDirectoryCard || homeHtml.includes(image.local_path),
    person.slug+" homepage directory card must use its first-party portrait when the person is featured there.");
  assert.ok(!homeHtml.includes(image.original_url),
    person.slug+" original upstream image URL must not remain in homepage markup.");

  for(const page of [person.slug+".html","hi/"+person.slug+".html"]){
    assert.ok(fs.existsSync(path.join(root,page)),page+" must exist as a pre-rendered profile page.");
    const html=read(page);
    assert.ok(html.includes('src="/'+image.local_path+'"'),
      page+" profile photo must use the first-party local asset.");
    assert.ok(!html.includes(image.original_url),
      page+" must not retain the upstream original image URL in static markup or social metadata.");
    if(!page.startsWith("hi/")){
      assert.ok(html.includes('"image":"'+image.url+'"'),
        page+" Person JSON-LD image must use an absolute first-party URL.");
      assert.ok(html.includes('property="og:image" content="'+image.url+'"'),
        page+" Open Graph image must use an absolute first-party URL.");
      assert.ok(html.includes('name="twitter:image" content="'+image.url+'"'),
        page+" Twitter image must use an absolute first-party URL.");
    }
    assert.ok(html.includes(image.license_url),
      page+" must preserve the visible source licence URL.");
    assert.ok(html.includes(image.source_url),
      page+" must preserve the image source attribution link.");
    assert.ok(html.includes(page.startsWith("hi/") ? "WebP में बदला गया" : "Resized proportionally"),
      page+" must disclose the image conversion/resize in the static attribution.");
  }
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
assert.ok(profileJs.includes("profile.image.transformation_note"),"Profile pages must disclose portrait resizing/conversion.");
assert.ok(compare.includes("item.image.transformationNote"),"Downloadable comparison reports must disclose portrait transformations.");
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
