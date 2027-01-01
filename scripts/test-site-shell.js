import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSiteHeader, buildSiteFooter, buildSiteShell } from "../functions/_lib/site-shell.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const englishHomeHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
const hindiHomeHtml = fs.readFileSync(path.join(root, "hi/index.html"), "utf8");
const functionRoutes = JSON.parse(fs.readFileSync(path.join(root, "_routes.json"), "utf8"));
const shellCss = fs.readFileSync(path.join(root, "assets/site-shell.css"), "utf8");
const shellJs = fs.readFileSync(path.join(root, "assets/site-shell.js"), "utf8");
const currencyJs = fs.readFileSync(path.join(root, "assets/currency-display.js"), "utf8");
const middleware = fs.readFileSync(path.join(root, "functions/_middleware.js"), "utf8");
const homepageRenderer = fs.readFileSync(path.join(root, "app.js"), "utf8");
const siteCss = fs.readFileSync(path.join(root, "styles.css"), "utf8");
assert.match(shellCss, /header\.site-header\[data-site-shell="header"\] > \.site-header-actions > \.menu-toggle\s*\{\s*display:\s*inline-grid;/,
  "The Menu button must be visible on desktop as well as mobile.");
assert.ok(shellCss.includes("nav:not(.open)"), "The primary navigation must start collapsed until Menu is opened.");
assert.ok(shellJs.includes("menu.addEventListener(\"click\""), "The Menu button must open and close the navigation.");
assert.ok(!shellJs.includes("matchMedia(\"(min-width: 1201px)\")"),
  "Desktop resizing must not disable the Menu interaction.");
assert.ok(currencyJs.includes('header.querySelector(".richlist-currency-control")'),
  "Currency script must initialize the shared header control.");
assert.ok(currencyJs.includes('actions.insertBefore(control, menu)'),
  "The currency fallback must be inserted inside the header actions, not before a nested child.");
assert.ok(middleware.includes("currency-display.js") && middleware.includes("element.prepend(shell.header"),
  "Every HTML response must receive both the shared header and the Currency controller.");
assert.ok(functionRoutes.include.includes("/*"),
  "Cloudflare Pages middleware must run on every HTML route so the shared shell is injected.");
assert.deepEqual(functionRoutes.exclude, [],
  "No public HTML page should be excluded from shared shell middleware.");
function assertRouteExists(route) {
  const relative = route === "/" ? "index.html" : (route.startsWith("/") ? route.slice(1) : route);
  const file = path.join(root, relative.endsWith("/") ? relative + "index.html" : relative);
  assert.ok(fs.existsSync(file), "Navigation target is missing: " + route);
}

for (const route of [
  "/", "/today.html", "/locations.html",
  "/madhya-pradesh-districts.html", "/global-top-100.html",
  "/india-top-100.html", "/madhya-pradesh-top-100.html",
  "/bhopal-top-100.html", "/compare.html", "/about.html",
  "/membership.html", "/account.html", "/hi/",
  "/hi/today.html", "/hi/locations.html",
  "/hi/madhya-pradesh-districts.html", "/hi/global-top-100.html",
  "/hi/india-top-100.html", "/hi/madhya-pradesh-top-100.html",
  "/hi/bhopal-top-100.html", "/hi/compare.html", "/methodology.html",
  "/editorial-policy.html", "/privacy.html", "/terms.html",
  "/refund-cancellation.html", "/contact.html", "/feed.xml", "/embed.html",
  "/elon-musk.html", "/hi/elon-musk.html"
]) assertRouteExists(route);

assert.ok(!englishHomeHtml.includes('class="ranking-shortcuts"'), "English homepage shortcut tiles must be removed.");
assert.ok(!hindiHomeHtml.includes('class="ranking-shortcuts"'), "Hindi homepage shortcut tiles must be removed.");
assert.ok(!englishHomeHtml.includes('class="hero"'), "English homepage hero must be removed.");
assert.ok(!hindiHomeHtml.includes('class="hero"'), "Hindi homepage hero must be removed.");
assert.ok(!englishHomeHtml.includes('class="principles"'), "English homepage principles cards must be removed.");
assert.ok(!hindiHomeHtml.includes('class="principles"'), "Hindi homepage principles cards must be removed.");
assert.ok(englishHomeHtml.includes('id="directory"'), "English homepage directory must remain.");
assert.ok(hindiHomeHtml.includes('class="profile-grid"'), "Hindi homepage profile directory cards must remain.");
const removedHomepageClasses = ["feature-band","india-note","membership-teaser","methodology-strip","avnish-creator-promo"];
for (const page of [englishHomeHtml,hindiHomeHtml]) {
  for (const className of removedHomepageClasses) {
    assert.ok(!page.includes('class="' + className + '"'),
      "Homepage must not render removed promotional/editorial section: " + className);
  }
  assert.ok(!page.includes('id="research-faq"'), "Homepage FAQ section must be removed.");
  assert.ok(page.includes('<footer class="site-footer"'), "Homepage footer must remain.");
}
assert.ok(!englishHomeHtml.includes('id="research-faq-jsonld"'),
  "English homepage must not retain FAQ structured data after its FAQ section is removed.");
assert.ok(!englishHomeHtml.includes("₹999"),
  "Homepage must not show the obsolete ₹999 Premium teaser.");
assert.ok(englishHomeHtml.includes('id="directory"') && hindiHomeHtml.includes('id="directory"'),
  "Both Home pages must keep the main directory.");
const openingTagForId = (html, id) => {
  const marker = 'id="' + id + '"';
  const markerAt = html.indexOf(marker);
  const start = markerAt < 0 ? -1 : html.lastIndexOf("<div", markerAt);
  const end = markerAt < 0 ? -1 : html.indexOf(">", markerAt);
  return start >= 0 && end >= 0 ? html.slice(start, end + 1) : "";
};
const englishDirectoryTag = openingTagForId(englishHomeHtml, "profile-grid");
const hindiDirectoryTag = openingTagForId(hindiHomeHtml, "profile-grid");
assert.ok(englishDirectoryTag.includes('class="market-table-container"') && englishDirectoryTag.includes('aria-busy="true"') && englishHomeHtml.includes('class="directory-loading-state"'),
  "English homepage must show one explicit loading state before the directory table arrives.");
assert.ok(hindiDirectoryTag.includes('class="market-table-container"') && hindiDirectoryTag.includes('aria-busy="true"') && hindiHomeHtml.includes('class="directory-loading-state"'),
  "Hindi homepage must show one explicit loading state before the directory table arrives.");
const noScriptStart = englishHomeHtml.lastIndexOf("<noscript>");
const noScriptClose = englishHomeHtml.indexOf("</noscript>", noScriptStart);
const englishDirectoryFallback = noScriptStart >= 0 && noScriptClose >= 0
  ? englishHomeHtml.slice(noScriptStart, noScriptClose + "</noscript>".length)
  : "";
const englishScriptedMarkup = noScriptStart >= 0 && noScriptClose >= 0
  ? englishHomeHtml.slice(0, noScriptStart) + englishHomeHtml.slice(noScriptClose + "</noscript>".length)
  : englishHomeHtml;
assert.ok(englishDirectoryFallback,
  "English homepage must keep its photo directory as a no-JavaScript fallback.");
assert.ok(!englishScriptedMarkup.includes('class="profile-card directory-card"'),
  "Featured profile cards must not flash alongside the loading state when JavaScript is active.");
assert.ok(homepageRenderer.includes('grid.setAttribute("aria-busy", "true")') &&
  homepageRenderer.includes('grid.setAttribute("aria-busy", "false")'),
  "Homepage directory must expose loading and ready states for assistive technology.");
assert.ok(homepageRenderer.includes('grid.replaceChildren();') && homepageRenderer.includes('const error = document.createElement("div")'),
  "A failed directory load must replace the loading state with one explicit error state.");
assert.ok(siteCss.includes(".directory-loading-state") && siteCss.includes("@keyframes richlist-directory-spin"),
  "Homepage must provide one compact loading treatment instead of stale profile-card content.");
const internalHomeLinks = [...englishHomeHtml.matchAll(/<a\b[^>]*>/gi)]
  .map(match => match[0])
  .filter(tag => {
    const href = tag.match(/\bhref=["']([^"']+)["']/i)?.[1] || "";
    return href.startsWith("./") || href.startsWith("/");
  });
assert.ok(internalHomeLinks.every(tag => !/\btarget=["']_blank["']/i.test(tag)),
  "Internal homepage links must stay in the current tab.");
assert.ok(!homepageRenderer.includes('link.target = "_blank"'),
  "Generated homepage profile links must stay in the current tab.");

const english = buildSiteShell("/");
const hindi = buildSiteShell("/hi/global-top-100.html");

assert.ok(english.header.includes('data-site-shell="header"'));
assert.ok(english.header.includes("data-site-shell-managed"));
assert.ok(english.header.includes('aria-controls="primary-nav"'));
assert.ok(english.header.includes('id="primary-nav"'));
assert.ok(english.header.includes('class="site-header-actions"'));
assert.ok(english.header.includes('data-site-language-select'));
assert.ok(english.header.includes('class="richlist-currency-control"'));
assert.ok(english.header.includes('data-site-currency-select'));
assert.ok(english.header.includes('id="richlist-display-currency"'));
assert.ok(english.header.includes('INR — Indian Rupee'));
const englishActions = english.header.match(/<div class="site-header-actions">([\s\S]*?)<\/div>/)?.[1] || "";
assert.ok(englishActions.indexOf("data-site-language-select") < englishActions.indexOf("data-site-currency-select"));
assert.ok(englishActions.indexOf("data-site-currency-select") < englishActions.indexOf("data-site-shell-toggle"));
const hindiActions = hindi.header.match(/<div class="site-header-actions">([\s\S]*?)<\/div>/)?.[1] || "";
assert.ok(hindiActions.includes("मुद्रा"));
assert.ok(hindiActions.includes("Currency") === false);
assert.ok(english.header.includes('data-language-en="/"'));
assert.ok(english.header.includes('data-language-hi="/hi/"'));
assert.ok(english.header.includes('<option value="en" selected>English</option>'));
assert.ok(english.header.includes('<option value="hi">हिन्दी</option>'));
const englishNav = english.header.match(/<nav id="primary-nav"[\s\S]*?<\/nav>/)?.[0] || "";
const englishMenuLinks = [...englishNav.matchAll(/<a\\b[^>]*href="([^"]+)"[^>]*>([\\s\\S]*?)<\\/a>/g)]
  .map(match => ({ href: match[1], label: match[2] }));
assert.deepEqual(englishMenuLinks, [
  { href: "/", label: "Home" },
  { href: "/membership.html", label: "Premium Account" }
], "English Menu must contain only Home and Premium Account.");
assert.ok(!englishNav.includes('href="/locations.html"'), "English Menu must not show Indian States.");
assert.ok(!englishNav.includes('href="/hi/"'), "Language switching must not be inside the collapsible menu.");
assert.ok(english.header.indexOf('class="site-header-actions"') < english.header.indexOf('<nav id="primary-nav"'),
  "The language selector must be positioned in the top header row.");
assert.ok(!englishNav.includes('href="/today.html"'), "Today must not appear in the English Menu.");
assert.ok(!english.header.includes('href="/countries.html"'), "The shared Menu must not link to the removed country directory.");
for (const href of ["/global-top-100.html", "/india-top-100.html", "/madhya-pradesh-top-100.html", "/bhopal-top-100.html"]) {
  assert.ok(!english.header.includes('href="' + href + '"'), "The shared Menu must not show " + href + ".");
  assert.ok(!hindi.header.includes('href="/hi' + href + '"'), "Hindi Menu must not show /hi" + href + ".");
}
assert.ok(!englishNav.includes('href="/compare.html"'), "Compare must not appear in the English Menu.");
assert.ok(english.header.includes('href="/membership.html"'));
assert.ok(englishNav.includes("Premium Account"));
assert.equal(englishNav.split('href="/membership.html"').length - 1, 1);
assert.ok(!englishNav.includes('href="/account.html"'), "Premium and Account must share one Menu entry.");
assert.ok(hindi.header.includes('href="/membership.html"'));
assert.ok(hindi.header.includes("Premium / खाता"));
assert.ok(!hindi.header.includes('href="/account.html"'), "Hindi Menu must have one combined Premium/Account entry.");
assert.ok(english.header.includes('data-language-hi="/hi/"'));
assert.ok(!hindiNav.includes('href="/hi/today.html"'), "Today must not appear in the Hindi Menu.");
assert.ok(!hindi.header.includes('href="/hi/countries.html"'), "Hindi shared Menu must not link to the removed country directory.");
assert.ok(!hindiNav.includes('href="/hi/compare.html"'), "Compare must not appear in the Hindi Menu.");
assert.ok(hindi.header.includes('data-language-en="/global-top-100.html"'));
assert.ok(hindi.header.includes('data-language-hi="/hi/global-top-100.html"'));
assert.ok(hindi.header.includes('<option value="hi" selected>हिन्दी</option>'));
const hindiNav = hindi.header.match(/<nav id="primary-nav"[\s\S]*?<\/nav>/)?.[0] || "";
const hindiMenuLinks = [...hindiNav.matchAll(/<a\\b[^>]*href="([^"]+)"[^>]*>([\\s\\S]*?)<\\/a>/g)]
  .map(match => ({ href: match[1], label: match[2] }));
assert.deepEqual(hindiMenuLinks, [
  { href: "/hi/", label: "होम" },
  { href: "/membership.html", label: "Premium / खाता" }
], "Hindi Menu must contain only Home and Premium Account.");
assert.ok(!hindiNav.includes('href="/hi/locations.html"'), "Hindi Menu must not show भारतीय राज्य.");

for (const href of ["/madhya-pradesh-districts.html", "/about.html"]) {
  assert.ok(!englishNav.includes('href="' + href + '"'), "English Menu must not show " + href + ".");
}
for (const href of ["/hi/madhya-pradesh-districts.html", "/about.html"]) {
  assert.ok(!hindiNav.includes('href="' + href + '"'), "Hindi Menu must not show " + href + ".");
}
assert.ok(english.footer.includes('href="/about.html"'), "About must remain available in the English footer.");
assert.ok(hindi.footer.includes('href="/about.html"'), "About must remain available in the Hindi footer.");
assert.ok(!hindiNav.includes(">English</a>"), "English switching must not be inside the collapsible menu.");
assert.ok(english.footer.includes('data-site-shell="footer"'));
assert.ok(hindi.footer.includes('data-site-shell="footer"'));

for (const path of [
  "/methodology.html", "/editorial-policy.html", "/about.html",
  "/membership.html", "/privacy.html", "/terms.html",
  "/refund-cancellation.html", "/contact.html", "/feed.xml", "/embed.html"
]) {
  assert.ok(english.footer.includes('href="' + path + '"'), "English footer missing " + path);
  assert.ok(hindi.footer.includes('href="' + path + '"'), "Hindi footer missing " + path);
}

assert.ok(english.footer.includes("dated public-source estimates"));
assert.ok(hindi.footer.includes("सार्वजनिक शोध"));
assert.ok(buildSiteHeader("/elon-musk.html").includes('data-language-hi="/hi/elon-musk.html"'));
assert.ok(buildSiteHeader("/hi/elon-musk.html").includes('data-language-en="/elon-musk.html"'));
assert.ok(buildSiteHeader("/about.html").includes('data-language-hi="/hi/"'));
assert.ok(buildSiteHeader("/elon-musk.html").includes('data-language-hi="/hi/elon-musk.html"'));
assert.ok(buildSiteHeader("/hi/elon-musk.html").includes('data-language-en="/elon-musk.html"'));
assert.ok(buildSiteFooter("/hi/elon-musk.html").includes('href="/hi/"'));
assert.equal(buildSiteHeader("/").match(/id="primary-nav"/g)?.length, 1);
assert.equal(buildSiteFooter("/").match(/id="year"/g)?.length, 1);

console.log("RICHLIST shared bilingual header, footer and navigation tests passed.");
