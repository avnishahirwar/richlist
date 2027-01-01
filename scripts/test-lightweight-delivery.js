import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const rankingPages = [
  "global-top-100.html",
  "india-top-100.html",
  "madhya-pradesh-top-100.html",
  "bhopal-top-100.html",
  "hi/global-top-100.html",
  "hi/india-top-100.html",
  "hi/madhya-pradesh-top-100.html",
  "hi/bhopal-top-100.html"
];

function read(file) {
  return fs.readFileSync(path.join(root, file), "utf8");
}
function scripts(html) {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
}
function hasScriptTag(matches, src) {
  const expectedPath = "/" + String(src).replace(/^(?:\.\.\/|\.\/)+/, "");
  return matches.some(([tag]) => {
    const source = tag.match(/\bsrc=["']([^"']+)["']/i)?.[1];
    if (!source || !/\bdefer\b/i.test(tag)) return false;
    const actualPath = source.split(/[?#]/, 1)[0];
    return source === src || actualPath === expectedPath;
  });
}

for (const page of rankingPages) {
  const html = read(page);
  const prefix = page.startsWith("hi/") ? "../" : "./";
  const matches = scripts(html);
  const executableInline = matches.filter(([, attributes, body]) =>
    !/\btype=["']application\/ld\+json["']/i.test(attributes) && body.trim()
  );
  assert.equal(executableInline.length, 0, page + ": ranking controls must not be duplicated inline");
  assert.ok(hasScriptTag(matches, prefix + "assets/age.js"), page + ": age helper must be deferred");
  assert.ok(hasScriptTag(matches, prefix + "assets/ranking-directory.js"), page + ": shared controls must be deferred");
}

const rankingScript = read("assets/ranking-directory.js");
assert.ok(rankingScript.includes('search.addEventListener("input",filter)'));
assert.ok(rankingScript.includes('[gender,ageFilter,countryFilter,industryFilter,sort].filter(Boolean).forEach(control=>control.addEventListener("change",filter))'));
assert.ok(!rankingScript.includes('sort.addEventListener("change",filter)'), "Sort should have a single change listener.");

const home = scripts(read("index.html"));
assert.ok(hasScriptTag(home, "./assets/age.js"), "Homepage age helper must remain deferred.");
assert.ok(hasScriptTag(home, "./app.js"), "Homepage application must remain deferred.");

const guestMembershipScripts = scripts(read("membership.html"));
assert.ok(hasScriptTag(guestMembershipScripts, "./assets/subscription.js"),
  "The guest Premium checkout application must be deferred.");
assert.ok(!hasScriptTag(guestMembershipScripts, "./assets/membership.js"),
  "The guest checkout page must not load the pre-existing-account sign-in application.");

const accountScripts = scripts(read("account.html"));
assert.ok(hasScriptTag(accountScripts, "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"),
  "The account page auth SDK must be deferred rather than render-blocking.");
assert.ok(hasScriptTag(accountScripts, "./assets/membership.js"),
  "The account sign-in application must remain deferred and execute after the SDK.");


const homeHtml = read("index.html");
const criticalStart = homeHtml.indexOf('<style id="critical-home-css">');
const criticalEnd = homeHtml.indexOf("</style>", criticalStart);
assert.ok(criticalStart >= 0 && criticalEnd > criticalStart,
  "Homepage must inline critical above-the-fold CSS.");
const criticalHomeCss = homeHtml.slice(criticalStart, criticalEnd);
for (const selector of [":root", ".site-header", ".hero h1", ".hero-copy", ".hero-rule", ".principles", "@media(max-width:760px)"]) {
  assert.ok(criticalHomeCss.includes(selector), "Critical homepage CSS must cover " + selector + ".");
}
const parseLinkAttributes = tag => Object.fromEntries(
  [...tag.matchAll(/([\w:-]+)=["']([^"']*)["']/g)].map(match => [match[1].toLowerCase(), match[2]])
);
const homeLinkTags = [...homeHtml.matchAll(/<link\b[^>]*>/gi)].map(match => match[0]);
const stylesheetPreload = homeLinkTags.find(tag => {
  const attrs = parseLinkAttributes(tag);
  return attrs.rel === "preload" && attrs.as === "style" && attrs.href?.split(/[?#]/, 1)[0].replace(/^\.\//, "/") === "/styles.css";
});
assert.ok(stylesheetPreload, "Homepage full stylesheet must be preloaded without a blocking stylesheet link.");
assert.match(stylesheetPreload, /onload="this\.onload=null;this\.rel='stylesheet'"/,
  "Homepage stylesheet preload must attach the stylesheet after it has loaded.");
const noScriptBlock = homeHtml.match(/<noscript>([\s\S]*?)<\/noscript>/i)?.[1] || "";
assert.ok([...noScriptBlock.matchAll(/<link\b[^>]*>/gi)].some(match => {
  const attrs = parseLinkAttributes(match[0]);
  return attrs.rel === "stylesheet" && attrs.href?.split(/[?#]/, 1)[0].replace(/^\.\//, "/") === "/styles.css";
}), "Homepage must keep a no-JavaScript stylesheet fallback.");
const htmlWithoutNoScript = homeHtml.replace(/<noscript>[\s\S]*?<\/noscript>/i, "");
const blockingStylesheet = [...htmlWithoutNoScript.matchAll(/<link\b[^>]*>/gi)]
  .map(match => parseLinkAttributes(match[0]))
  .find(attrs => attrs.rel === "stylesheet" && attrs.href?.split(/[?#]/, 1)[0].replace(/^\.\//, "/") === "/styles.css");
assert.equal(blockingStylesheet, undefined,
  "Homepage must not leave a render-blocking stylesheet link outside noscript.");

console.log("RICHLIST lightweight-delivery checks passed.");
console.log("Verified 8 ranking pages, shared deferred ranking code, homepage scripts, guest checkout and account SDK order.");
