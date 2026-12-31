import assert from "node:assert/strict";
import { buildWorldMovers } from "../assets/world-intelligence.js";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";

const root=process.cwd();
const read=file=>fs.readFileSync(path.join(root,file),"utf8");
const people=JSON.parse(read("data/billionaires.json"));
const materializer=read("scripts/materialize-portraits.js");
assert.ok(materializer.includes("const maxAttempts = 5"),"Portrait importer must retry transient download failures.");
assert.ok(materializer.includes('response.headers.get("retry-after")'),"Portrait importer must honour Retry-After headers.");
assert.ok(materializer.includes("[429, 500, 502, 503, 504]"),"Portrait importer must retry common rate-limit and transient server responses.");
const withPortraits=people.filter(person=>person.image?.url);
const portraitOverrides=JSON.parse(read("data/portrait-overrides.json"));
assert.ok(Array.isArray(portraitOverrides)&&portraitOverrides.length===7,
  "The reviewed portrait override batch must contain exactly seven named profiles.");
for(const override of portraitOverrides){
  const profile=people.find(person=>person.slug===override.slug);
  assert.ok(profile,"Portrait override must reference a published profile: "+override.slug);
  assert.equal(profile.status,"published",override.slug+" must remain published.");
  assert.equal(profile.image?.source_url,override.image.source_url,
    override.slug+" must retain the exact reviewed source page.");
  assert.equal(profile.image?.license_url,override.image.license_url,
    override.slug+" must retain its reuse licence URL.");
  assert.equal(profile.image?.storage,"first_party_static_asset",
    override.slug+" portrait must be materialized into the first-party asset library.");
  assert.ok(profile.image?.local_path&&profile.image?.sha256,
    override.slug+" portrait must have a local path and content checksum.");
}

assert.ok(withPortraits.length>0,"At least one profile must carry a sourced portrait.");
const worldPortrait = {
  url: "https://richlist.pages.dev/assets/library/people/test-person/portrait.webp?v=aaaaaaaaaaaa",
  thumbnail_url: "https://richlist.pages.dev/assets/library/people/test-person/portrait-128.webp?v=bbbbbbbbbbbb",
  alt: "Test Person portrait",
  credit: "Test creator",
  license: "Creative Commons Attribution 4.0",
  license_url: "https://creativecommons.org/licenses/by/4.0/",
  source_url: "https://commons.wikimedia.org/wiki/File:Test.jpg",
  storage: "first_party_static_asset"
};
const worldMover = buildWorldMovers([{
  slug: "test-person", name: "Test Person", name_hi: "टेस्ट व्यक्ति", country: "India",
  status: "published", image: worldPortrait,
  global_realtime_snapshot: {
    currency: "USD", as_of_date: "2026-12-30",
    source_url: "https://example.com/wealth",
    daily_change_usd_million: 100, daily_change_percent: 1
  }
}]);
assert.equal(worldMover.gainers[0].image.url, worldPortrait.url,
  "Global wealth mover entries must retain their verified person's approved portrait.");
const worldPlaceholderMover = buildWorldMovers([{
  slug: "test-unpictured", name: "Test Unpictured", status: "published",
  global_realtime_snapshot: {
    currency: "USD", as_of_date: "2026-12-30",
    source_url: "https://example.com/wealth",
    daily_change_usd_million: 50, daily_change_percent: 0.5
  }
}]);
assert.equal(worldPlaceholderMover.gainers[0].image, null,
  "Unpictured global mover entries must use the initials fallback rather than an unverified image.");

function collectHtmlFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
    if (entry.name.startsWith(".") || ["node_modules","assets","functions","data"].includes(entry.name)) continue;
    const absolute = path.join(dir,entry.name);
    if (entry.isDirectory()) collectHtmlFiles(absolute,out);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) out.push(absolute);
  }
  return out;
}
function hasVersionedScriptReference(html, expectedSrc) {
  const expectedPath = "/" + String(expectedSrc).replace(/^(?:\.\.\/|\.\/)+/, "");
  return [...String(html || "").matchAll(/<script\b[^>]*>/gi)].some(([tag]) => {
    const source = tag.match(/\bsrc=["']([^"']+)["']/i)?.[1];
    return !!source && source.split(/[?#]/, 1)[0] === expectedPath;
  });
}
function personSlugFromHref(href) {
  const value=String(href||"").replace(/&amp;/g,"&").trim();
  if(!value||value.startsWith("#")||/^(?:mailto:|tel:|javascript:)/i.test(value))return null;
  try{
    const url=new URL(value,"https://richlist.pages.dev/");
    if(url.hostname!=="richlist.pages.dev")return null;
    const segment=decodeURIComponent(url.pathname).replace(/\/+$/,"").split("/").pop()||"";
    const slug=segment.replace(/\.html$/i,"");
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)?slug:null;
  }catch{return null;}
}
const allowedRemoteLicense=/^(creative commons attribution(?:-sharealike)? (?:2\.0|3\.0|4\.0)(?: generic| unported| international)?|cc0 1\.0 universal public domain dedication|public domain|government open data license - india(?: \(godl-india\))?|pib copyright policy: free reproduction of pib-owned material; third-party materials excluded)$/i;
for(const person of withPortraits){
  const image=person.image;
  const local=image.storage==="first_party_static_asset";
  const remote=image.storage==="wikimedia_commons_remote"||image.storage==="pib_free_reproduction";
  const pibSource=image.source_storage==="pib_free_reproduction"||image.storage==="pib_free_reproduction";
  assert.ok(local||remote,person.slug+" portrait must use an approved storage mode.");
  assert.ok(image.alt,person.slug+" portrait must have useful alt text.");
  assert.ok(image.credit,person.slug+" portrait must preserve attribution.");
  assert.ok(image.license,person.slug+" portrait must preserve its licence.");
  if(image.source_storage==="wikimedia_commons_remote"||image.storage==="wikimedia_commons_remote")assert.match(image.license,allowedRemoteLicense,person.slug+" Commons portrait must keep an approved source licence.");
  assert.match(image.license_url,/^https:\/\/\S+/i,person.slug+" portrait must link to its licence.");
  if(pibSource){
    assert.equal(image.license,"PIB Copyright Policy: free reproduction of PIB-owned material; third-party materials excluded",
      person.slug+" PIB portrait must use the precise PIB reproduction policy.");
    assert.equal(image.license_url,"https://www.pib.gov.in/ContentPage.aspx?lang=2&menuid=630&reg=48",
      person.slug+" PIB portrait must link to the official copyright policy.");
    assert.match(image.source_url,/^https:\/\/www\.pib\.gov\.in\/PressReleasePage\.aspx\?/i,
      person.slug+" PIB portrait must cite its official press release.");
    assert.ok(image.original_url&&/^https:\/\/static\.pib\.gov\.in\/WriteReadData\//i.test(image.original_url),
      person.slug+" PIB portrait must retain its official PIB image URL.");
  }else{
    assert.match(image.source_url,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/i,
      person.slug+" portrait must link to a Wikimedia Commons source page.");
    assert.ok(image.original_url && /^https:\/\/upload\.wikimedia\.org\//i.test(image.original_url),
      person.slug+" must retain the original Wikimedia image URL.");
  }
  assert.ok(image.transformation_note,person.slug+" portrait must disclose how the image is displayed.");

  let expectedSrc;
  if(local){
    assert.match(image.local_path,/^assets\/library\/people\/[a-z0-9-]+\/portrait\.webp$/,
      person.slug+" portrait must use the first-party asset library.");
    assert.match(image.sha256,/^[a-f0-9]{64}$/i,person.slug+" first-party portrait must have a SHA-256 content hash.");
    assert.equal(image.url,"https://richlist.pages.dev/"+image.local_path+"?v="+image.sha256.slice(0,12),
      person.slug+" portrait URL must be content-versioned for immutable caching.");
    assert.equal(image.mime_type,"image/webp",person.slug+" first-party portrait must be WebP.");
    assert.equal(image.derivative_license,image.license,person.slug+" derivative must retain the source licence.");
    const assetPath=path.join(root,image.local_path);
    assert.ok(fs.existsSync(assetPath),person.slug+" local portrait file must exist.");
    const bytes=fs.readFileSync(assetPath);
    assert.equal(bytes.subarray(0,4).toString("ascii"),"RIFF",person.slug+" image must be WebP.");
    assert.equal(bytes.subarray(8,12).toString("ascii"),"WEBP",person.slug+" image must be WebP.");
    assert.equal(bytes.length,image.byte_size,person.slug+" stored byte size must match.");
    assert.equal(createHash("sha256").update(bytes).digest("hex"),image.sha256,
      person.slug+" stored checksum must match.");

    assert.ok(new RegExp("^assets/library/people/[a-z0-9-]+/portrait-128\\.webp$").test(image.thumbnail_path),
      person.slug+" must have a dedicated 128px WebP thumbnail.");
    assert.match(image.thumbnail_sha256,/^[a-f0-9]{64}$/i,
      person.slug+" thumbnail must have a SHA-256 checksum.");
    assert.equal(image.thumbnail_for_sha256,image.sha256,
      person.slug+" thumbnail must be linked to the exact full-resolution portrait version.");
    assert.equal(image.thumbnail_max_dimension,128,
      person.slug+" thumbnail max dimension must be recorded as 128px.");
    assert.equal(image.thumbnail_url,
      "https://richlist.pages.dev/"+image.thumbnail_path+"?v="+image.thumbnail_sha256.slice(0,12),
      person.slug+" thumbnail URL must be content-versioned.");
    const thumbnailPath=path.join(root,image.thumbnail_path);
    assert.ok(fs.existsSync(thumbnailPath),person.slug+" thumbnail file must exist.");
    const thumbnailBytes=fs.readFileSync(thumbnailPath);
    assert.equal(thumbnailBytes.subarray(0,4).toString("ascii"),"RIFF",
      person.slug+" thumbnail must be WebP.");
    assert.equal(thumbnailBytes.subarray(8,12).toString("ascii"),"WEBP",
      person.slug+" thumbnail must be WebP.");
    assert.equal(thumbnailBytes.length,image.thumbnail_byte_size,
      person.slug+" thumbnail byte size must match.");
    assert.equal(createHash("sha256").update(thumbnailBytes).digest("hex"),image.thumbnail_sha256,
      person.slug+" thumbnail checksum must match.");
    const dimensions=execFileSync("magick",[thumbnailPath,"-format","%w %h","info:"],{encoding:"utf8"})
      .trim().split(/\s+/).map(Number);
    assert.equal(dimensions.length,2,person.slug+" thumbnail must have valid dimensions.");
    assert.ok(dimensions[0]>0&&dimensions[1]>0&&Math.max(...dimensions)<=128,
      person.slug+" thumbnail must not exceed 128px in either dimension.");
    assert.ok(thumbnailBytes.length<bytes.length,
      person.slug+" thumbnail should be smaller than the full-resolution portrait.");
    assert.ok(new RegExp("^assets/library/people/[a-z0-9-]+/portrait-320\\.webp$").test(image.card_path),
      person.slug+" must have a dedicated 320px directory-card WebP.");
    assert.match(image.card_sha256,/^[a-f0-9]{64}$/i,
      person.slug+" card image must have a SHA-256 checksum.");
    assert.equal(image.card_for_sha256,image.sha256,
      person.slug+" card image must link to the exact full-resolution portrait version.");
    assert.equal(image.card_max_dimension,320,
      person.slug+" card image max dimension must be recorded as 320px.");
    assert.equal(image.card_url,
      "https://richlist.pages.dev/"+image.card_path+"?v="+image.card_sha256.slice(0,12),
      person.slug+" card image URL must be content-versioned.");
    const cardPath=path.join(root,image.card_path);
    assert.ok(fs.existsSync(cardPath),person.slug+" card image file must exist.");
    const cardBytes=fs.readFileSync(cardPath);
    assert.equal(cardBytes.subarray(0,4).toString("ascii"),"RIFF",
      person.slug+" card image must be WebP.");
    assert.equal(cardBytes.subarray(8,12).toString("ascii"),"WEBP",
      person.slug+" card image must be WebP.");
    assert.equal(cardBytes.length,image.card_byte_size,
      person.slug+" card image byte size must match.");
    assert.equal(createHash("sha256").update(cardBytes).digest("hex"),image.card_sha256,
      person.slug+" card image checksum must match.");
    const cardDimensions=execFileSync("magick",[cardPath,"-format","%w %h","info:"],{encoding:"utf8"})
      .trim().split(/\s+/).map(Number);
    assert.equal(cardDimensions.length,2,person.slug+" card image must have valid dimensions.");
    assert.ok(cardDimensions[0]>0&&cardDimensions[1]>0&&Math.max(...cardDimensions)<=320,
      person.slug+" card image must not exceed 320px in either dimension.");
    assert.ok(cardBytes.length<bytes.length,
      person.slug+" card image should be smaller than the full-resolution portrait.");
    expectedSrc="/"+image.local_path+"?v="+image.sha256.slice(0,12);
  }else{
    assert.equal(image.local_path,undefined,person.slug+" external image must not claim local storage.");
    assert.ok(/^https:\/\/upload\.wikimedia\.org\//i.test(image.url),
      person.slug+" external portrait must be an HTTPS Wikimedia image URL.");
    assert.match(image.mime_type,/^image\/(?:jpeg|png|webp)$/i);
    assert.match(image.license,allowedRemoteLicense);
    expectedSrc=image.url;
  }

  const homeHtml=read("index.html");
  const hasHomeDirectoryCard=
    homeHtml.includes('href="./'+person.slug+'"')||
    homeHtml.includes('href="./'+person.slug+'.html"');
  if(local)assert.ok(!homeHtml.includes(image.original_url),
    person.slug+" upstream source URL must not be hotlinked from the homepage.");
  for(const page of [person.slug+".html","hi/"+person.slug+".html"]){
    assert.ok(fs.existsSync(path.join(root,page)),page+" must exist as a pre-rendered profile page.");
    const html=read(page);
    assert.ok(html.includes('src="'+expectedSrc.replace(/&/g,"&amp;")+'"'),
      page+" profile photo must use its approved portrait URL.");
    if(local)assert.ok(!html.includes(image.original_url),
      page+" must not retain the upstream source image URL after local materialization.");
    if(!page.startsWith("hi/")){
      assert.ok(html.includes('"image":"'+image.url+'"'),
        page+" Person JSON-LD image must use the approved absolute URL.");
      assert.ok(html.includes('property="og:image" content="'+image.url+'"'),
        page+" Open Graph image must use the approved absolute URL.");
      assert.ok(html.includes('name="twitter:image" content="'+image.url+'"'),
        page+" Twitter image must use the approved absolute URL.");
    }
    const escapedLicenseUrl=String(image.license_url).replace(/&/g,"&amp;");
    const escapedSourceUrl=String(image.source_url).replace(/&/g,"&amp;");
    assert.ok(html.includes(escapedLicenseUrl),page+" must preserve the licence URL.");
    assert.ok(html.includes(escapedSourceUrl),page+" must preserve the image source URL.");
    const displayNote = page.startsWith("hi/") && local
      ? "640 × 640 पिक्सेल तक समान अनुपात में आकार बदलकर WebP में बदला गया। फोटो में कोई संपादन या चेहरे में बदलाव नहीं किया गया।"
      : image.transformation_note;
    assert.ok(html.includes(displayNote),page+" must show the image display/transformation note.");
  }
  if(local && hasHomeDirectoryCard)assert.ok(
    homeHtml.includes(image.card_path) || homeHtml.includes(image.thumbnail_path) || homeHtml.includes(image.local_path),
    person.slug+" featured homepage cards should use a verified first-party portrait derivative.");
}

const profilesBySlug=new Map(people.filter(person=>person?.status==="published"&&person?.slug).map(person=>[person.slug,person]));
let checkedPersonLinks=0;
const portraitClassPattern=/<(?:img|span)\b[^>]*class=["'][^"']*(?:rich-person-inline-photo|directory-photo|ranking-person-portrait|country-person-photo|today-mover-photo|comparison-person-portrait|compare-result-person-photo|research-person-photo)["'][^>]*>/i;
for(const file of collectHtmlFiles(root)){
  const html=read(path.relative(root,file));
  const anchors=[...html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)];
  for(const match of anchors){
    const anchor=match[0];
    const opening=anchor.match(/^<a\b[^>]*>/i)?.[0]||"";
    const href=opening.match(/\bhref=(["'])(.*?)\1/i)?.[2];
    const slug=personSlugFromHref(href);
    const profile=slug?profilesBySlug.get(slug):null;
    if(!profile)continue;
    checkedPersonLinks++;
    const hasMarkedPortrait=portraitClassPattern.test(anchor);
    const hasInlinePlaceholder=/<span\b[^>]*class=["'][^"']*\brich-person-inline-placeholder\b[^"']*["']/i.test(anchor);
    const hasHomeAvatar=/<span\b[^>]*class=["']market-avatar["'][^>]*>[\s\S]*?<img\b/i.test(anchor);
    const openingClasses=opening.match(/\bclass=(["'])([^"']*)\1/i)?.[2]||"";
    const hasDedicatedRuntimeRenderer=/(?:^|\s)(?:person-link|person-link-with-portrait|market-person-link|profile-card|directory-card|country-person-link|today-mover-link|research-person-link)(?:\s|$)/i.test(openingClasses);
    const hasIdentityVisual=hasMarkedPortrait||hasInlinePlaceholder||hasHomeAvatar||hasDedicatedRuntimeRenderer;
    assert.ok(hasIdentityVisual,
      path.relative(root,file)+" links to "+profile.name+" without a portrait or initials placeholder.");
  }
}
assert.ok(checkedPersonLinks>0,"Public HTML should include linked people with portraits.");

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
  assert.ok(hasVersionedScriptReference(html,prefix+"assets/ranking-directory.js"),page+" must use the shared deferred ranking script.");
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

const homeHtml=read("index.html");
const directoryPhotoTags=[...homeHtml.matchAll(/<img\b[^>]*class=["'][^"']*\bdirectory-photo\b[^"']*["'][^>]*>/gi)].map(match=>match[0]);
assert.ok(directoryPhotoTags.length>0,"Homepage must keep its featured directory photo cards.");
for(const tag of directoryPhotoTags){
  assert.match(tag,/src=["'][^"']*portrait-320\.webp\?v=[a-f0-9]{12}["']/i,
    "Featured homepage directory cards must load the 320px content-versioned WebP.");
  assert.match(tag,/loading=["']lazy["']/i,
    "Featured directory card images must remain lazy-loaded.");
}
const profileJs=read("assets/profile.js");
assert.ok(profileJs.includes("Portrait not yet available from a verified reusable source."),"Missing portrait must be disclosed on individual profile pages.");
assert.ok(profileJs.includes("profile.image.transformation_note"),"Profile pages must disclose portrait resizing/conversion.");
assert.ok(compare.includes("item.image.transformationNote"),"Downloadable comparison reports must disclose portrait transformations.");
const worldIntelligence=read("assets/world-intelligence.js");
assert.ok(worldIntelligence.includes("wealth-mover-photo"),"Global Top 100 daily mover names must show portraits or initials.");
assert.ok(worldIntelligence.includes("getWorldMoverPortraitUrl(row.image)") && worldIntelligence.includes("safeHttps(image.thumbnail_url) ? image.thumbnail_url : image.url"),"Global Top 100 mover portraits must use a validated image URL string from the approved portrait record.");\nassert.ok(!worldIntelligence.includes("portrait.src = safeHttps(row.image.thumbnail_url)"),"A boolean HTTPS validation result must never be assigned to an image source.");
const worldCss=read("assets/world-intelligence.css");
assert.ok(worldCss.includes(".wealth-mover-photo"),"Global Top 100 mover portraits need a styled image/fallback.");
const homeJs=read("app.js");
assert.ok(homeJs.includes("profile.image.thumbnail_url || profile.image.url"),
  "Homepage 48px avatars must use the dedicated portrait thumbnail.");
const rankingJs=read("assets/ranking-directory.js");
assert.ok(rankingJs.includes("image.thumbnail_url||image.url"),
  "Ranking row portraits must use the dedicated thumbnail.");
const countriesJs=read("assets/countries.js");
assert.ok(countriesJs.includes("image.thumbnail_url||image.url"),
  "Country directory portraits must use the dedicated thumbnail.");
const todayJs=read("assets/today.js");
assert.ok(todayJs.includes("image.thumbnail_url||image.url") &&
  todayJs.includes("profile.image?.thumbnail_url || profile.image?.url"),
  "Today dashboard thumbnails must use the dedicated portrait variant.");
const compareJs=read("assets/compare.js");
assert.ok(compareJs.includes("thumbnailUrl: safeHttpsUrl(profile.image.thumbnail_url)") &&
  compareJs.includes("item.image.thumbnailUrl||item.image.url"),
  "Comparison views and reports must use the dedicated portrait variant.");
const premiumJs=read("assets/premium.js");
assert.ok(premiumJs.includes("portrait.src=image.thumbnail_url||image.url"),
  "Premium comparison thumbnails must use the dedicated portrait variant.");
const researchJs=read("assets/research-modules.js");
assert.ok(researchJs.includes("portrait.src = image.thumbnail_url || image.url") &&
  researchJs.includes("portrait.thumbnail_url || portrait.url"),
  "Research identities and reports must use the dedicated portrait variant.");
const staticSync=read("scripts/sync-profile-static-content.js");
assert.ok(staticSync.includes("rich-person-inline-placeholder"),
  "Every unpictured static profile link must get a labelled initials placeholder.");
assert.ok(staticSync.includes("placeholdersAdded"),
  "Static portrait sync must report placeholder coverage.");
assert.ok(staticSync.includes("portrait.thumbnailSrc || portrait.src"),
  "Small inline person links must use the dedicated portrait variant.");
assert.ok(staticSync.includes("updateDirectoryCardPortraits"),
  "Static content sync must refresh featured cards to use 320px portrait images.");
assert.ok(homeJs.includes("portraitInitials"),"Homepage must use a person-specific placeholder where no photo is licensed.");
assert.ok(rankingJs.includes("ranking-person-placeholder"),"Ranking rows must show initials when a portrait is unavailable.");
assert.ok(countriesJs.includes("country-person-photo-placeholder"),"Country rows must show initials when a portrait is unavailable.");
assert.ok(todayJs.includes("today-mover-photo-placeholder"),"Today movers must show initials when a portrait is unavailable.");
assert.ok(compareJs.includes("compare-result-person-placeholder"),"Free comparison results must show initials when a portrait is unavailable.");
assert.ok(premiumJs.includes("comparison-person-placeholder"),"Premium comparison must show initials when a portrait is unavailable.");
assert.ok(researchJs.includes("research-person-photo-placeholder"),"Research identities must show initials when a portrait is unavailable.");
assert.ok(profileJs.includes("portraitInitials"),"Individual profile headers must show person-specific initials when a portrait is unavailable.");

const css=read("styles.css");
assert.ok(css.includes(".rich-person-inline-placeholder"),
  "Shared stylesheet must style static initials fallbacks.");
for(const token of [
 ".ranking-person-portrait",".country-person-photo",".today-mover-photo",
 ".comparison-person-portrait",".compare-result-person-photo",".research-person-photo"
]){
  assert.ok(css.includes(token),"Shared stylesheet must style "+token);
}

console.log("RICHLIST person portrait checks passed.");
console.log("Verified "+withPortraits.length+" source-attributed profile portraits and image support across ranking, country, Today, comparison, profile and premium research views.");
