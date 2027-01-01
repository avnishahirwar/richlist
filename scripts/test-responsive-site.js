import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSiteHeader } from "../functions/_lib/site-shell.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const excluded = new Set([".git", "node_modules", ".wrangler", ".vercel", "dist", "build", "coverage"]);

function walk(directory) {
  const entries = fs.readdirSync(directory, {withFileTypes:true});
  const result = [];
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!excluded.has(entry.name)) result.push(...walk(path.join(directory, entry.name)));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) {
      result.push(path.join(directory, entry.name));
    }
  }
  return result;
}

const htmlFiles = walk(root).sort();
assert.ok(!fs.existsSync(path.join(root,"hi")), "Hindi page directory must not be published.");
assert.ok(htmlFiles.length >= 100, "The responsive audit must cover the full published HTML directory.");

const missingViewport = [];
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
  const viewport = metaTags.find(tag =>
    /\bname\s*=\s*["']viewport["']/i.test(tag) &&
    /\bcontent\s*=\s*["'][^"']*width\s*=\s*device-width/i.test(tag) &&
    /\bcontent\s*=\s*["'][^"']*initial-scale\s*=\s*1(?:\.0)?/i.test(tag)
  );
  if (!viewport) missingViewport.push(path.relative(root, file));
}
assert.deepEqual(missingViewport, [],
  "Every published page must declare a device-width viewport and an initial scale of 1.");

const styles = fs.readFileSync(path.join(root, "styles.css"), "utf8");
const shellCss = fs.readFileSync(path.join(root, "assets/site-shell.css"), "utf8");
const shellJs = fs.readFileSync(path.join(root, "assets/site-shell.js"), "utf8");
const shellMarkup = fs.readFileSync(path.join(root, "functions/_lib/site-shell.js"), "utf8");
const middleware = fs.readFileSync(path.join(root, "functions/_middleware.js"), "utf8");
const routes = JSON.parse(fs.readFileSync(path.join(root, "_routes.json"), "utf8"));

assert.ok(routes.include.includes("/*") && routes.exclude.length === 0,
  "The shared shell must run on every public HTML route.");

function publicRouteForHtmlFile(file) {
  const relative = path.relative(root, file).split(path.sep).join("/");
  if (relative === "index.html") return "/";
  if (relative.endsWith("/index.html")) return "/" + relative.slice(0, -"index.html".length);
  return "/" + relative;
}

for (const file of htmlFiles) {
  const route = publicRouteForHtmlFile(file);
  const header = buildSiteHeader(route);
  const navStart = header.indexOf('<nav id="primary-nav"');
  const navEnd = header.indexOf("</nav>", navStart);
  const nav = navStart >= 0 && navEnd >= 0 ? header.slice(navStart, navEnd + 6) : "";
  const menuHrefs = (nav.match(/href="[^"]+"/g) || []).map(value => value.slice(6, -1));
  assert.ok(header.includes('data-site-shell-toggle'),
    route + " must keep the shared Menu button.");
  assert.deepEqual(menuHrefs, ["/", "/membership.html"],
    route + " must show only Home and Premium Account in the Menu.");
}
assert.ok(middleware.includes("buildSiteShell") &&
  middleware.includes("/assets/site-shell.css") &&
  middleware.includes("/assets/site-shell.js"),
  "Every HTML response must receive the shared responsive shell assets.");

assert.match(shellCss, /@media\s*\(max-width:\s*1200px\)/,
  "The shared header must collapse to its accessible menu at tablet/small-laptop widths.");
const menuStyleStart = shellCss.indexOf('header.site-header[data-site-shell="header"] > .site-header-actions > .menu-toggle {');
const menuStyleEnd = shellCss.indexOf("}", menuStyleStart);
assert.ok(menuStyleStart >= 0 && shellCss.slice(menuStyleStart, menuStyleEnd).includes("display: inline-grid;"),
  "The Menu button must remain visible at desktop, tablet and phone widths.");
assert.doesNotMatch(shellJs, /min-width:\\s*1201px/,
  "Desktop resizing must not disable the persistent Menu interaction.");
assert.match(shellCss, /nav:not\(\.open\)/,
  "The collapsed navigation must stay hidden until the user opens it.");

assert.ok(shellCss.includes('header.site-header[data-site-shell="header"] > nav.open') && shellCss.includes('pointer-events: auto;'),
  "The shared Menu must explicitly render its open state.");
assert.ok(shellJs.includes('nav.setAttribute("aria-hidden", String(!open))'),
  "The Menu must expose its expanded/collapsed state to assistive technology.");
const mobileFooterStart = shellCss.indexOf("/* Mobile footer: stack the brand");
const mobileFooterCss = mobileFooterStart >= 0 ? shellCss.slice(mobileFooterStart) : "";
assert.match(mobileFooterCss, /@media \(max-width: 720px\)[\s\S]*?grid-template-columns: minmax\(0, 1fr\)/,
  "The mobile footer must stack the brand and destination links.");
assert.ok(mobileFooterCss.includes("grid-template-columns: repeat(auto-fit, minmax(min(100%, 145px), 1fr));"),
  "Mobile footer links must use a responsive grid instead of a narrow flex column.");
assert.ok(mobileFooterCss.includes("min-height: 44px;") && mobileFooterCss.includes("overflow-wrap: normal;") && mobileFooterCss.includes("word-break: normal;"),
  "Mobile footer labels must remain readable and retain touch-sized links.");
assert.match(shellCss, /min-height:\s*44px/,
  "Collapsed navigation controls must have comfortable touch targets.");
assert.match(shellCss, /@media\s*\(max-width:\s*720px\)[\s\S]*?footer\.site-footer\[data-site-shell="footer"\]\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
  "The footer must stack its brand and links on narrow screens.");
assert.match(shellCss, /footer\.site-footer\[data-site-shell="footer"\] \.footer-links\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/,
  "Mobile footer links must use a balanced two-column grid.");
assert.match(shellCss, /footer\.site-footer\[data-site-shell="footer"\] \.footer-links>a\s*\{[^}]*overflow-wrap:\s*normal;[^}]*word-break:\s*normal;/,
  "Footer labels must wrap at spaces instead of breaking words.");
assert.ok(shellMarkup.includes('aria-hidden="true" inert'),
  "The server-rendered collapsed navigation must start hidden and inert.");
assert.ok(shellJs.includes('nav.setAttribute("aria-hidden", String(!open));') &&
  shellJs.includes('nav.toggleAttribute("inert", !open);'),
  "Opening and closing Menu must update navigation accessibility state.");
assert.match(shellCss, /safe-area-inset-(?:left|right)/,
  "The shared header and footer must respect notched-device safe areas.");
assert.match(shellCss, /@media\s*\(pointer:\s*coarse\)/,
  "The shared shell must include touch-specific sizing.");

assert.match(styles, /@media\s*\(max-width:\s*1200px\)/,
  "Legacy headers must not overflow in the 1101–1200px range.");
assert.match(styles, /@media\s*\(max-width:\s*980px\)/,
  "Tablet layouts must collapse the main and sidebar columns.");
assert.match(styles, /@media\s*\(max-width:\s*900px\)/,
  "Tablet profile and feature grids must reduce their column count.");
assert.match(styles, /@media\s*\(max-width:\s*760px\)/,
  "Phone layouts must use single-column forms and page grids.");
assert.match(styles, /@media\s*\(max-width:\s*560px\)/,
  "Small phones must receive compact spacing and typography.");
assert.match(styles, /@media\s*\(max-width:\s*380px\)/,
  "Very narrow phone layouts must have a dedicated breakpoint.");
assert.match(styles, /orientation:\s*landscape/,
  "Short landscape screens must have a compact layout.");
assert.match(styles, /prefers-reduced-motion:\s*reduce/,
  "Motion-sensitive users must receive reduced animations and scrolling.");
assert.match(styles, /forced-colors:\s*active/,
  "High-contrast/forced-colors mode must retain visible focus indicators.");
assert.match(styles, /@media\s*\(pointer:\s*coarse\)/,
  "Touch-first pages must provide 44px interaction targets.");
assert.match(styles, /input,select,textarea\{font-size:16px\}/,
  "Mobile form controls must avoid iOS Safari's automatic focus zoom.");
assert.match(styles, /img,picture,video,canvas,iframe,object,embed\{max-width:100%\}/,
  "Media must not exceed its containing viewport.");
assert.match(styles, /market-table-scroll[\s\S]*?overflow-x:auto/,
  "Wide market tables must scroll inside their own container.");
assert.match(styles, /ranking-table-scroll[\s\S]*?overflow-x:auto/,
  "Ranking tables must scroll inside their own container.");
assert.match(styles, /finance-table-wrap[\s\S]*?overflow-x:auto/,
  "Financial comparison tables must scroll inside their own container.");
assert.match(styles, /technical-table-wrap[\s\S]*?overflow-x:auto/,
  "Technical data tables must scroll inside their own container.");
assert.doesNotMatch(styles, /(?:^|})\s*(?:html|body)\s*\{[^}]*overflow-x\s*:\s*hidden/i,
  "Do not hide page overflow globally; scrollable data tables must remain accessible.");

assert.match(shellJs, /event\.key === "Escape"/,
  "The mobile menu must close with the keyboard Escape key.");
assert.match(shellJs, /options\.focusFirst/,
  "Opening the mobile menu must move keyboard focus into the navigation.");
assert.match(shellJs, /options\.restoreFocus/,
  "Escape must return keyboard focus to the menu button.");

console.log(
  "RICHLIST responsive checks passed: " + htmlFiles.length +
  " HTML pages, viewport metadata, desktop/tablet/phone/landscape breakpoints, " +
  "touch targets, safe areas, scrollable data tables and accessible navigation."
);
