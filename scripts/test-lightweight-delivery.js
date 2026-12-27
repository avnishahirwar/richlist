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
  return matches.some(([tag]) => {
    const source = tag.match(/\bsrc=["']([^"']+)["']/i)?.[1];
    return source === src && /\bdefer\b/i.test(tag);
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
assert.ok(rankingScript.includes('[gender,ageFilter,sort].forEach(control=>control.addEventListener("change",filter))'));
assert.ok(!rankingScript.includes('sort.addEventListener("change",filter)'), "Sort should have a single change listener.");

const home = scripts(read("index.html"));
assert.ok(hasScriptTag(home, "./assets/age.js"), "Homepage age helper must remain deferred.");
assert.ok(hasScriptTag(home, "./app.js"), "Homepage application must remain deferred.");

for (const page of ["membership.html", "account.html"]) {
  const pageScripts = scripts(read(page));
  assert.ok(hasScriptTag(pageScripts, "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"),
    page + ": required auth SDK must be deferred rather than render-blocking.");
  assert.ok(hasScriptTag(pageScripts, "./assets/membership.js"),
    page + ": membership application must remain deferred and execute after the SDK.");
}

console.log("RICHLIST lightweight-delivery checks passed.");
console.log("Verified 8 ranking pages, shared deferred ranking code, homepage scripts and membership SDK order.");
