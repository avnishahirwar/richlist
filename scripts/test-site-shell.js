import assert from "node:assert/strict";
import { buildSiteHeader, buildSiteFooter, buildSiteShell } from "../functions/_lib/site-shell.js";

const english = buildSiteShell("/");
const hindi = buildSiteShell("/hi/global-top-100.html");

assert.match(english.header, /data-site-shell="header"/);
assert.match(english.header, /data-site-shell-managed/);
assert.match(english.header, /aria-controls="primary-nav"/);
assert.match(english.header, /id="primary-nav"/);
assert.match(english.header, /href="\/today\.html"/);
assert.match(english.header, /href="\/countries\.html"/);
assert.match(english.header, /href="\/global-top-100\.html"/);
assert.match(english.header, /href="\/india-top-100\.html"/);
assert.match(english.header, /href="\/compare\.html"/);
assert.match(english.header, /href="\/account\.html"/);
assert.match(english.header, /href="\/hi\/"/);
assert.match(hindi.header, /href="\/hi\/today\.html"/);
assert.match(hindi.header, /href="\/hi\/global-top-100\.html" aria-current="page"/);
assert.match(hindi.header, /href="\/hi\/compare\.html"/);
assert.match(english.header, /href="\\/hi\\/elon-musk\\.html"/) === false;
assert.match(buildSiteHeader("/elon-musk.html"), /href="\\/hi\\/elon-musk\\.html"/);
assert.match(buildSiteHeader("/hi/elon-musk.html"), /href="\\/elon-musk\\.html"/);
assert.match(buildSiteHeader("/about.html"), /href="\\/hi\\/"/);
assert.match(english.footer, /data-site-shell="footer"/);
assert.match(hindi.footer, /data-site-shell="footer"/);

for (const path of [
  "/methodology.html", "/editorial-policy.html", "/about.html",
  "/membership.html", "/account.html", "/privacy.html", "/terms.html",
  "/refund-cancellation.html", "/contact.html", "/feed.xml", "/embed.html"
]) {
  assert.ok(english.footer.includes('href="' + path + '"'), "English footer missing " + path);
  assert.ok(hindi.footer.includes('href="' + path + '"'), "Hindi footer missing " + path);
}

assert.match(english.footer, /dated public-source estimates/);
assert.match(hindi.footer, /सार्वजनिक शोध/);
assert.match(buildSiteHeader("/elon-musk.html"), /href="\/"/);
assert.match(buildSiteFooter("/hi/elon-musk.html"), /href="\/hi\/"/);
assert.equal(buildSiteHeader("/").match(/id="primary-nav"/g)?.length, 1);
assert.equal(buildSiteFooter("/").match(/id="year"/g)?.length, 1);

console.log("RICHLIST shared bilingual header, footer and navigation tests passed.");
