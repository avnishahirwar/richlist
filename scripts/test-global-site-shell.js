import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SKIP = new Set([".git", "node_modules", ".wrangler"]);

function listHtml(dir = "") {
  const current = path.join(ROOT, dir);
  const files = [];
  for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP.has(entry.name)) files.push(...listHtml(path.join(dir, entry.name)));
    } else if (entry.isFile() && /\.html?$/i.test(entry.name)) {
      files.push(path.join(dir, entry.name));
    }
  }
  return files.sort();
}

function countMatches(source, pattern) {
  return [...source.matchAll(pattern)].length;
}

function resolveInternalTarget(href) {
  const clean = String(href || "").split(/[?#]/, 1)[0];
  if (!clean.startsWith("/")) return null;
  let relative = decodeURIComponent(clean).replace(/^\/+/, "");
  if (!relative || relative.endsWith("/")) relative += "index.html";
  return path.join(ROOT, relative);
}

function read(file) {
  return fs.readFileSync(file, "utf8");
}

const pages = listHtml();
assert.ok(pages.length >= 400, "The global shell should cover every static HTML page.");

const expectedHeaderLinks = 13;
const expectedFooterLinks = 20;
for (const file of pages) {
  const relative = path.relative(ROOT, file).split(path.sep).join("/");
  const html = read(file);
  const prefix = relative + ": ";

  assert.equal(countMatches(html, /<header\b[^>]*data-site-shell=["']header["']/gi), 1,
    prefix + "must contain exactly one shared header.");
  assert.equal(countMatches(html, /<footer\b[^>]*data-site-shell=["']footer["']/gi), 1,
    prefix + "must contain exactly one shared footer.");

  const header = html.match(/<header\b[^>]*data-site-shell=["']header["'][\s\S]*?<\/header>/i)?.[0] || "";
  const footer = html.match(/<footer\b[^>]*data-site-shell=["']footer["'][\s\S]*?<\/footer>/i)?.[0] || "";
  const nav = header.match(/<nav\b[^>]*class=["'][^"']*site-primary-nav[^"']*["'][\s\S]*?<\/nav>/i)?.[0] || "";
  const headerLinks = [...nav.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi)];
  const footerLinks = [...footer.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi)];

  assert.ok(nav.includes('id="primary-nav"'), prefix + "must expose the common primary navigation.");
  assert.ok(headerLinks.length >= expectedHeaderLinks, prefix + "must contain the complete navigation menu.");
  assert.ok(footerLinks.length >= expectedFooterLinks, prefix + "must contain the complete footer navigation.");

  const toggle = header.match(/<button\b[^>]*data-site-menu-toggle[^>]*>/i)?.[0] || "";
  assert.ok(toggle.includes('aria-controls="primary-nav"') && toggle.includes('aria-expanded="false"'),
    prefix + "must have an accessible menu toggle connected to the navigation.");

  for (const match of [...headerLinks, ...footerLinks]) {
    const href = match[1];
    const target = resolveInternalTarget(href);
    assert.ok(target && fs.existsSync(target) && fs.statSync(target).isFile(),
      prefix + "navigation target must exist: " + href);
  }

  assert.ok(/href=["'][^"']*styles\.css(?:[?#][^"']*)?["']/i.test(html),
    prefix + "must load the shared design stylesheet.");
  assert.equal(countMatches(html, /<script\b[^>]*src=["'][^"']*site-shell\.js(?:[?#][^"']*)?["'][^>]*defer[^>]*><\/script>/gi), 1,
    prefix + "must load the shared navigation controller exactly once.");
}

const shellJs = read("assets/site-shell.js");
assert.ok(shellJs.includes('toggle.addEventListener("click"'), "The shared menu toggle must respond to clicks.");
assert.ok(shellJs.includes('event.key === "Escape"'), "The shared menu must close with Escape.");
assert.ok(shellJs.includes('nav.addEventListener("click"'), "Selecting a navigation link must close the mobile menu.");

const css = read("styles.css");
for (const selector of [
  '.site-header[data-site-shell="header"]',
  ".site-primary-nav",
  ".site-menu-toggle",
  '.site-footer[data-site-shell="footer"]',
  ".footer-links"
]) {
  assert.ok(css.includes(selector), "Shared theme CSS must define " + selector + ".");
}
assert.ok(css.includes("@media(max-width:1100px)") || css.includes("@media (max-width:1100px)"),
  "The shared navigation must collapse at laptop/tablet widths.");

for (const page of [
  "global-top-100.html", "india-top-100.html", "madhya-pradesh-top-100.html", "bhopal-top-100.html",
  "hi/global-top-100.html", "hi/india-top-100.html", "hi/madhya-pradesh-top-100.html", "hi/bhopal-top-100.html"
]) {
  const html = read(page);
  assert.ok(html.includes('class="site-primary-nav ranking-nav"'),
    page + " must preserve the ranking-tools navigation hook.");
}

const home = read("index.html");
const hindiHome = read("hi/index.html");
const admin = read("admin.html");
const profile = read("elon-musk.html");
assert.ok(home.includes('id="profile-grid"'), "Homepage page-specific directory must remain intact.");
assert.ok(hindiHome.includes("आज का डैशबोर्ड"), "Hindi navigation must remain localized.");
assert.ok(admin.includes("admin-tabs"), "Admin workspace tabs must remain intact beneath the shared header.");
assert.ok(profile.includes('id="profile-status"'), "Profile content must remain intact.");

console.log("RICHLIST shared header, footer, navigation and all-page link checks passed for " + pages.length + " HTML pages.");
