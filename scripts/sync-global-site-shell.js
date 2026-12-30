import fs from "node:fs";
import path from "node:path";

const HTML_EXTENSION = /\.html?$/i;
const SKIP_DIRECTORIES = new Set([".git", "node_modules", ".wrangler"]);

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  })[character]);
}

function walkHtmlFiles(root, relative = "") {
  const directory = path.join(root, relative);
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRECTORIES.has(entry.name)) {
        files.push(...walkHtmlFiles(root, path.join(relative, entry.name)));
      }
    } else if (entry.isFile() && HTML_EXTENSION.test(entry.name)) {
      files.push(path.join(relative, entry.name));
    }
  }
  return files.sort();
}

function fileExists(root, relativePath) {
  const safePath = path.normalize(String(relativePath || "").replace(/^[/\\]+/, ""));
  if (!safePath || safePath.startsWith("..") || path.isAbsolute(safePath)) return false;
  try {
    return fs.statSync(path.join(root, safePath)).isFile();
  } catch {
    return false;
  }
}

function preferredRoute(root, rootPath, hindi) {
  const candidate = hindi ? path.posix.join("hi", rootPath) : rootPath;
  if (fileExists(root, candidate)) return "/" + candidate;
  return "/" + rootPath;
}

function currentRoute(relativePath) {
  let route = "/" + relativePath.split(path.sep).join("/");
  if (route === "/index.html") return "/";
  if (route.endsWith("/index.html")) route = route.slice(0, -"index.html".length);
  return route;
}

function normalizeRoute(route) {
  if (route === "/index.html" || route === "/") return "/";
  if (route.endsWith("/index.html")) return route.slice(0, -"index.html".length);
  return route;
}

function link(label, href, active = false, extra = "") {
  return '<a href="' + escapeHtml(href) + '"' +
    (active ? ' aria-current="page"' : "") + extra + ">" +
    escapeHtml(label) + "</a>";
}

function navigationItems(root, relativePath, hindi) {
  const home = hindi ? "/hi/index.html" : "/";
  const entries = [
    ["Home", "होम", home],
    ["Today", "आज का डैशबोर्ड", preferredRoute(root, "today.html", hindi)],
    ["195 Countries", "195 देश", preferredRoute(root, "countries.html", hindi)],
    ["Indian States", "भारतीय राज्य", preferredRoute(root, "locations.html", hindi)],
    ["MP Districts", "मध्य प्रदेश के जिले", preferredRoute(root, "madhya-pradesh-districts.html", hindi)],
    ["World Top 100", "दुनिया के 100", preferredRoute(root, "global-top-100.html", hindi)],
    ["India Top 100", "भारत के 100", preferredRoute(root, "india-top-100.html", hindi)],
    ["Madhya Pradesh", "मध्य प्रदेश", preferredRoute(root, "madhya-pradesh-top-100.html", hindi)],
    ["Bhopal", "भोपाल", preferredRoute(root, "bhopal-top-100.html", hindi)],
    ["Compare", "तुलना", preferredRoute(root, "compare.html", hindi)],
    ["Premium", "प्रीमियम", "/membership.html"],
    ["Account", "खाता", "/account.html"]
  ];
  const counterpart = hindi
    ? relativePath.replace(/^hi\//, "")
    : path.posix.join("hi", relativePath);
  const languageHref = fileExists(root, counterpart)
    ? "/" + counterpart
    : (hindi ? "/" : "/hi/index.html");
  entries.push(["हिन्दी", "English", languageHref]);
  const active = normalizeRoute(currentRoute(relativePath));
  return entries.map(([englishLabel, hindiLabel, href]) =>
    link(hindi ? hindiLabel : englishLabel, href, normalizeRoute(href) === active)
  ).join("\n");
}

function footerLinks(root, hindi) {
  const entries = [
    ["Today Dashboard", "आज का डैशबोर्ड", "today.html"],
    ["195 Countries", "195 देश", "countries.html"],
    ["Indian States", "भारतीय राज्य", "locations.html"],
    ["World Top 100", "दुनिया के 100", "global-top-100.html"],
    ["India Top 100", "भारत के 100", "india-top-100.html"],
    ["Madhya Pradesh", "मध्य प्रदेश", "madhya-pradesh-top-100.html"],
    ["Bhopal", "भोपाल", "bhopal-top-100.html"],
    ["Compare", "तुलना", "compare.html"],
    ["About", "परिचय", "about.html"],
    ["Methodology", "कार्यप्रणाली", "methodology.html"],
    ["Editorial Policy", "संपादकीय नीति", "editorial-policy.html"],
    ["Contact", "संपर्क", "contact.html"],
    ["Premium", "प्रीमियम", "membership.html"],
    ["Account", "खाता", "account.html"],
    ["Privacy", "गोपनीयता", "privacy.html"],
    ["Terms", "नियम", "terms.html"],
    ["Refunds", "रिफंड", "refund-cancellation.html"],
    ["Free RSS", "निःशुल्क RSS", "feed.xml"],
    ["Free Embed", "निःशुल्क Embed", "embed.html"]
  ];
  return entries.map(([englishLabel, hindiLabel, rootPath]) =>
    link(hindi ? hindiLabel : englishLabel, preferredRoute(root, rootPath, hindi))
  ).join("\n");
}

function createHeader(root, relativePath, hindi) {
  const home = hindi ? "/hi/index.html" : "/";
  const navId = "primary-nav";
  const rankingNav = /(?:^|\/)(?:global-top-100|india-top-100|madhya-pradesh-top-100|bhopal-top-100)\.html$/i.test(relativePath);
  const navClass = rankingNav ? "site-primary-nav ranking-nav" : "site-primary-nav";
  const navLabel = hindi ? "मुख्य नेविगेशन" : "Primary navigation";
  const menuLabel = hindi ? "मेन्यू खोलें" : "Open navigation";
  return '<header class="site-header" data-site-shell="header">\n' +
    '  <a class="brand" href="' + home + '" aria-label="' +
      (hindi ? "RICHLIST हिन्दी होम" : "RICHLIST home") + '">\n' +
    '    <span class="brand-mark">R</span>\n' +
    '    <span>RICH<span class="gold">LIST</span><small>WEALTH INTELLIGENCE</small></span>\n' +
    '  </a>\n' +
    '  <button class="menu-toggle site-menu-toggle" type="button" data-site-menu-toggle ' +
      'aria-expanded="false" aria-controls="' + navId + '" aria-label="' + menuLabel + '">\n' +
    '    <span data-menu-symbol aria-hidden="true">☰</span>\n' +
    '    <span class="sr-only">' + menuLabel + '</span>\n' +
    '  </button>\n' +
    '  <nav id="' + navId + '" class="' + navClass + '" aria-label="' + navLabel + '">\n' +
    navigationItems(root, relativePath, hindi) + '\n' +
    '  </nav>\n' +
    '</header>';
}

function createFooter(root, relativePath, hindi) {
  const home = hindi ? "/hi/index.html" : "/";
  const languageCounterpart = hindi
    ? relativePath.replace(/^hi\//, "")
    : path.posix.join("hi", relativePath);
  const languageHref = fileExists(root, languageCounterpart)
    ? "/" + languageCounterpart
    : (hindi ? "/" : "/hi/index.html");
  const languageLabel = hindi ? "English" : "हिन्दी";
  return '<footer class="site-footer" data-site-shell="footer">\n' +
    '  <a class="brand" href="' + home + '" aria-label="' +
      (hindi ? "RICHLIST हिन्दी होम" : "RICHLIST home") + '">\n' +
    '    <span class="brand-mark">R</span>\n' +
    '    <span>RICH<span class="gold">LIST</span><small>WEALTH INTELLIGENCE</small></span>\n' +
    '  </a>\n' +
    '  <div class="footer-links" aria-label="' +
      (hindi ? "फ़ुटर नेविगेशन" : "Footer navigation") + '">\n' +
    footerLinks(root, hindi) + '\n' +
    link(languageLabel, languageHref) + '\n' +
    '  </div>\n' +
    '  <p class="site-footer-note">' +
      (hindi
        ? "RICHLIST के संपत्ति आँकड़े सार्वजनिक स्रोतों पर आधारित अनुमान हैं, सत्यापित निजी वित्तीय विवरण नहीं।"
        : "RICHLIST wealth figures are estimates based on public sources, not verified personal financial statements.") +
    ' <span data-site-year>2026</span> RICHLIST.</p>\n' +
    '</footer>';
}

function removeShellElement(html, tagName, className) {
  const matcher = new RegExp("<" + tagName + "\\b[^>]*>[\\s\\S]*?<\\/" + tagName + ">", "gi");
  return html.replace(matcher, element => {
    const classMatch = element.match(/\bclass=["']([^"']*)["']/i);
    return classMatch && classMatch[1].split(/\s+/).includes(className) ? "" : element;
  });
}

function removeLegacyMenuScripts(html) {
  return html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (whole, attributes, body) => {
    if (/type=["']application\/ld\+json["']/i.test(attributes)) return whole;
    const menuOnly = body.length < 1500 &&
      /document\.querySelector\(["']\.menu-toggle["']\)/.test(body) &&
      /aria-expanded/.test(body) &&
      /classList\.toggle\(["']open["']/.test(body);
    return menuOnly ? "" : whole;
  });
}

function ensureStylesheet(html) {
  if (/href=["'][^"']*styles\.css(?:[?#][^"']*)?["']/i.test(html)) return html;
  return html.replace(/<\/head>/i, '<link rel="stylesheet" href="/styles.css"></head>');
}

function wrapLegacyDocumentBody(html, relativePath) {
  const marker = /<(?:main|header|section|article|div|nav|footer)\b/i.exec(html);
  if (!marker || !/<\/html\s*>/i.test(html)) {
    throw new Error("HTML page has no body element or safe body-content boundary: " + relativePath);
  }
  const start = marker.index;
  let before = html.slice(0, start);
  if (!/<\/head\s*>/i.test(before)) before += "</head>";
  html = before + "<body>\n" + html.slice(start);
  return html.replace(/<\/html\s*>/i, "</body>\n</html>");
}

function ensureSiteShellScript(html) {
  html = html.replace(/<script\b[^>]*src=["'][^"']*\/assets\/site-shell\.js(?:[?#][^"']*)?["'][^>]*>\s*<\/script>/gi, "");
  const script = '<script src="/assets/site-shell.js" defer></script>';
  return html.replace(/<\/body>/i, script + "\n</body>");
}

export function syncGlobalSiteShell(root = process.cwd()) {
  const absoluteRoot = path.resolve(root);
  const pages = walkHtmlFiles(absoluteRoot);
  const required = [
    "index.html", "hi/index.html", "today.html", "countries.html", "locations.html",
    "madhya-pradesh-districts.html", "global-top-100.html", "india-top-100.html",
    "madhya-pradesh-top-100.html", "bhopal-top-100.html", "compare.html",
    "membership.html", "account.html", "about.html", "methodology.html",
    "editorial-policy.html", "contact.html", "privacy.html", "terms.html",
    "refund-cancellation.html", "feed.xml", "embed.html", "styles.css",
    "assets/site-shell.js"
  ];
  for (const item of required) {
    if (!fileExists(absoluteRoot, item)) {
      throw new Error("Global site shell dependency is missing: " + item);
    }
  }

  let filesChanged = 0;
  let legacyMenuScriptsRemoved = 0;
  for (const relative of pages) {
    let html = fs.readFileSync(path.join(absoluteRoot, relative), "utf8");
    const before = html;
    const hindi = relative.startsWith("hi/");
    html = removeShellElement(html, "header", "site-header");
    html = removeShellElement(html, "footer", "site-footer");
    const beforeMenuCleanup = html;
    html = removeLegacyMenuScripts(html);
    if (html !== beforeMenuCleanup) legacyMenuScriptsRemoved++;
    html = ensureStylesheet(html);
    if (!/<body\b[^>]*>/i.test(html)) {
      html = wrapLegacyDocumentBody(html, relative);
    }
    html = html.replace(/<body\b[^>]*>/i, match =>
      match + "\n" + createHeader(absoluteRoot, relative, hindi)
    );
    html = html.replace(/<\/body>/i, createFooter(absoluteRoot, relative, hindi) + "\n</body>");
    html = ensureSiteShellScript(html);

    if (html !== before) {
      fs.writeFileSync(path.join(absoluteRoot, relative), html);
      filesChanged++;
    }
  }

  return {
    pagesChecked: pages.length,
    filesChanged,
    legacyMenuScriptsRemoved
  };
}
