import assert from "node:assert/strict";
import { buildSiteHeader, buildSiteFooter, buildSiteShell } from "../functions/_lib/site-shell.js";

const english = buildSiteShell("/");
const hindi = buildSiteShell("/hi/global-top-100.html");

assert.ok(english.header.includes('data-site-shell="header"'));
assert.ok(english.header.includes("data-site-shell-managed"));
assert.ok(english.header.includes('aria-controls="primary-nav"'));
assert.ok(english.header.includes('id="primary-nav"'));
assert.ok(english.header.includes('href="/today.html"'));
assert.ok(english.header.includes('href="/countries.html"'));
assert.ok(english.header.includes('href="/global-top-100.html"'));
assert.ok(english.header.includes('href="/india-top-100.html"'));
assert.ok(english.header.includes('href="/compare.html"'));
assert.ok(english.header.includes('href="/account.html"'));
assert.ok(english.header.includes('href="/hi/"'));
assert.ok(hindi.header.includes('href="/hi/today.html"'));
assert.ok(hindi.header.includes('href="/hi/global-top-100.html" aria-current="page"'));
assert.ok(hindi.header.includes('href="/hi/compare.html"'));
assert.ok(english.footer.includes('data-site-shell="footer"'));
assert.ok(hindi.footer.includes('data-site-shell="footer"'));

for (const path of [
  "/methodology.html", "/editorial-policy.html", "/about.html",
  "/membership.html", "/account.html", "/privacy.html", "/terms.html",
  "/refund-cancellation.html", "/contact.html", "/feed.xml", "/embed.html"
]) {
  assert.ok(english.footer.includes('href="' + path + '"'), "English footer missing " + path);
  assert.ok(hindi.footer.includes('href="' + path + '"'), "Hindi footer missing " + path);
}

assert.ok(english.footer.includes("dated public-source estimates"));
assert.ok(hindi.footer.includes("सार्वजनिक शोध"));
assert.ok(buildSiteHeader("/elon-musk.html").includes('href="/hi/elon-musk.html"'));
assert.ok(buildSiteHeader("/hi/elon-musk.html").includes('href="/elon-musk.html"'));
assert.ok(buildSiteHeader("/about.html").includes('href="/hi/"'));
assert.ok(buildSiteFooter("/hi/elon-musk.html").includes('href="/hi/"'));
assert.equal(buildSiteHeader("/").match(/id="primary-nav"/g)?.length, 1);
assert.equal(buildSiteFooter("/").match(/id="year"/g)?.length, 1);

console.log("RICHLIST shared bilingual header, footer and navigation tests passed.");
