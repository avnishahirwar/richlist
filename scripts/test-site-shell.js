import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSiteHeader, buildSiteFooter, buildSiteShell } from "../functions/_lib/site-shell.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const header = buildSiteHeader("/");
const footer = buildSiteFooter("/");
const shell = buildSiteShell("/");

assert.ok(!fs.existsSync(path.join(root, "hi")), "The published Hindi page directory must be removed.");
assert.ok(!header.includes("data-site-language-select"), "The shared header must not expose a language selector.");
assert.ok(!header.includes("हिन्दी") && !header.includes("भाषा"), "The shared header must contain English text only.");
assert.ok(!footer.includes("गोपनीयता") && !footer.includes("परिचय"), "The shared footer must contain English text only.");
assert.ok(header.includes('data-site-shell="header"'));
assert.ok(header.includes('aria-controls="primary-nav"'));
assert.ok(header.includes('id="primary-nav"'));
assert.ok(header.includes("Currency"));
assert.ok(header.includes(">Home</a>"));
assert.ok(header.includes(">Premium Account</a>"));
assert.ok(header.includes('href="/membership.html"'));
for (const href of ["/methodology.html","/editorial-policy.html","/about.html","/membership.html","/privacy.html","/terms.html","/refund-cancellation.html","/contact.html","/feed.xml","/embed.html"]) {
  assert.ok(footer.includes('href="' + href + '"'), "English footer missing " + href);
}
assert.ok(footer.includes("dated public-source estimates"));
assert.equal(shell.header, header);
assert.equal(shell.footer, footer);
assert.equal((header.match(/id="primary-nav"/g) || []).length, 1);
assert.equal((footer.match(/id="year"/g) || []).length, 1);
const shellJs = fs.readFileSync(path.join(root,"assets/site-shell.js"),"utf8");
const shellCss = fs.readFileSync(path.join(root,"assets/site-shell.css"),"utf8");
const middleware = fs.readFileSync(path.join(root,"functions/_middleware.js"),"utf8");
assert.ok(!shellJs.includes("data-site-language-select"));
assert.ok(!shellCss.includes("site-language-control"));
assert.ok(middleware.includes('url.pathname.startsWith("/hi/")'));
assert.ok(middleware.includes("status: 301"));
assert.ok(
  middleware.includes("target.origin === url.origin") &&
  middleware.includes('target.pathname === "/hi"') &&
  middleware.includes('target.pathname.startsWith("/hi/")') &&
  middleware.includes("element.remove();"),
  "Delivered HTML must remove same-site retired Hindi anchors while preserving external evidence links."
);
for (const route of ["/","/today.html","/locations.html","/global-top-100.html","/india-top-100.html","/madhya-pradesh-top-100.html","/bhopal-top-100.html","/compare.html","/about.html","/membership.html","/account.html","/methodology.html","/editorial-policy.html","/privacy.html","/terms.html","/refund-cancellation.html","/contact.html","/embed.html","/elon-musk.html"]) {
  const relative = route === "/" ? "index.html" : route.slice(1);
  const target = path.join(root, relative);
  assert.ok(fs.existsSync(target), "English route missing: " + route);
}
console.log("RICHLIST English-only shared header, footer, navigation and legacy-route redirect checks passed.");
