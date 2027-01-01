const EN_LINKS = [
  ["/", "Home"],
  ["/today.html", "Today"],
  ["/countries.html", "195 Countries"],
  ["/locations.html", "Indian States"],
  ["/madhya-pradesh-districts.html", "MP Districts"],
  ["/global-top-100.html", "World Top 100"],
  ["/india-top-100.html", "India Top 100"],
  ["/madhya-pradesh-top-100.html", "Madhya Pradesh"],
  ["/bhopal-top-100.html", "Bhopal"],
  ["/compare.html", "Compare"],
  ["/about.html", "About"],
  ["/membership.html", "Premium"],
  ["/account.html", "Account"]
];

const HI_LINKS = [
  ["/hi/", "होम"],
  ["/hi/today.html", "आज"],
  ["/hi/countries.html", "195 देश"],
  ["/hi/locations.html", "भारतीय राज्य"],
  ["/hi/madhya-pradesh-districts.html", "मध्य प्रदेश जिले"],
  ["/hi/global-top-100.html", "दुनिया"],
  ["/hi/india-top-100.html", "भारत"],
  ["/hi/madhya-pradesh-top-100.html", "मध्य प्रदेश"],
  ["/hi/bhopal-top-100.html", "भोपाल"],
  ["/hi/compare.html", "तुलना"],
  ["/about.html", "परिचय"],
  ["/membership.html", "Premium"],
  ["/account.html", "खाता"]
];

const FOOTER_LINKS = [
  ["/methodology.html", "Methodology"],
  ["/editorial-policy.html", "Editorial policy"],
  ["/about.html", "About"],
  ["/membership.html", "Premium"],
  ["/account.html", "Account"],
  ["/privacy.html", "Privacy"],
  ["/terms.html", "Terms"],
  ["/refund-cancellation.html", "Refunds"],
  ["/contact.html", "Contact"],
  ["/feed.xml", "Free RSS"],
  ["/embed.html", "Free Embed"]
];

const HI_FOOTER_LINKS = [
  ["/methodology.html", "कार्यप्रणाली"],
  ["/editorial-policy.html", "संपादकीय नीति"],
  ["/about.html", "परिचय"],
  ["/membership.html", "Premium"],
  ["/account.html", "खाता"],
  ["/privacy.html", "गोपनीयता"],
  ["/terms.html", "नियम"],
  ["/refund-cancellation.html", "रिफंड"],
  ["/contact.html", "संपर्क"],
  ["/feed.xml", "RSS"],
  ["/embed.html", "Embed"]
];

function normalizePath(pathname) {
  const value = String(pathname || "/").split("?")[0].split("#")[0];
  return value || "/";
}

function isHindiPath(pathname) {
  const path = normalizePath(pathname);
  return path === "/hi" || path.startsWith("/hi/");
}

const ENGLISH_ONLY_ROUTES = new Set([
  "/about.html", "/contact.html", "/account.html", "/admin.html",
  "/membership.html", "/methodology.html", "/editorial-policy.html",
  "/privacy.html", "/terms.html", "/refund-cancellation.html",
  "/embed.html", "/profile.html", "/my-updates.html", "/premium.html"
]);

const BILINGUAL_CORE_ROUTES = new Set([
  "/", "/today.html", "/countries.html", "/locations.html",
  "/madhya-pradesh-districts.html", "/global-top-100.html",
  "/india-top-100.html", "/madhya-pradesh-top-100.html",
  "/bhopal-top-100.html", "/compare.html", "/technical-analysis.html"
]);

function languageSwitchHref(pathname, isHindi) {
  const path = normalizePath(pathname);
  if (isHindi) {
    if (path === "/hi") return "/";
    return path.startsWith("/hi/") ? (path.slice(3) || "/") : "/";
  }
  if (path === "/") return "/hi/";
  if (BILINGUAL_CORE_ROUTES.has(path)) return "/hi" + path;
  const isRootHtmlPage = path.startsWith("/") && path.endsWith(".html") && path.indexOf("/", 1) === -1;
  if (isRootHtmlPage && !ENGLISH_ONLY_ROUTES.has(path)) return "/hi" + path;
  return "/hi/";
}

function languageTargetHref(pathname, targetHindi) {
  const currentHindi = isHindiPath(pathname);
  if (currentHindi === targetHindi) return normalizePath(pathname);
  return languageSwitchHref(pathname, currentHindi);
}

function renderLinks(links, currentPath) {
  return links.map(([href, label]) => {
    const current = normalizePath(href) === normalizePath(currentPath);
    return '<a href="' + href + '"' + (current ? ' aria-current="page"' : "") + ">" + label + "</a>";
  }).join("");
}

export function buildSiteHeader(pathname = "/") {
  const isHindi = isHindiPath(pathname);
  const links = isHindi ? HI_LINKS : EN_LINKS;
  const currentPath = normalizePath(pathname);
  const brandHome = isHindi ? "/hi/" : "/";
  const menuLabel = isHindi ? "नेविगेशन खोलें" : "Open navigation";
  const languageLabel = isHindi ? "भाषा" : "Language";
  const englishHref = languageTargetHref(pathname, false);
  const hindiHref = languageTargetHref(pathname, true);
  const languageControl =
    '<label class="site-language-control"><span class="site-language-label">' + languageLabel + '</span>' +
    '<select data-site-language-select aria-label="' + languageLabel + '" data-language-en="' + englishHref + '" data-language-hi="' + hindiHref + '">' +
    '<option value="en"' + (isHindi ? "" : " selected") + '>English</option>' +
    '<option value="hi"' + (isHindi ? " selected" : "") + '>हिन्दी</option></select></label>';
  const currencyLabel = isHindi ? "मुद्रा" : "Currency";
  const currencyControl =
    '<label class="richlist-currency-control"><span>' + currencyLabel + '</span>' +
    '<select id="richlist-display-currency" data-site-currency-select aria-label="' +
    (isHindi ? "प्रदर्शित मुद्रा चुनें" : "Choose display currency") + '" title="' +
    (isHindi
      ? "मूल संपत्ति अनुमान नहीं बदलेगा। दिखाई गई मुद्रा reference FX दरों से बदली जाती है।"
      : "Display-only conversion using reference FX rates. Original source estimates and valuation dates are unchanged.") +
    '"><option value="INR" selected>INR — Indian Rupee</option></select>' +
    '<small class="richlist-currency-status" aria-live="polite">' +
    (isHindi ? "दरें लोड हो रही हैं…" : "Loading FX rates…") + '</small></label>';
  return '<header class="site-header" data-site-shell="header">' +
    '<a class="brand" href="' + brandHome + '" aria-label="RICHLIST home">' +
    '<span class="brand-mark">R</span><span>RICH<span class="gold">LIST</span><small>WEALTH INTELLIGENCE</small></span></a>' +
    '<div class="site-header-actions">' + languageControl + currencyControl +
    '<button class="menu-toggle" type="button" data-site-shell-managed data-site-shell-toggle aria-expanded="false" aria-controls="primary-nav" aria-label="' + menuLabel + '">☰</button></div>' +
    '<nav id="primary-nav" aria-label="' + (isHindi ? "मुख्य नेविगेशन" : "Primary navigation") + '">' +
    renderLinks(links, currentPath) + "</nav></header>";
}

export function buildSiteFooter(pathname = "/") {
  const isHindi = isHindiPath(pathname);
  const links = isHindi ? HI_FOOTER_LINKS : FOOTER_LINKS;
  const home = isHindi ? "/hi/" : "/";
  const brand = '<a class="brand" href="' + home + '" aria-label="RICHLIST home">' +
    '<span class="brand-mark">R</span><span>RICH<span class="gold">LIST</span><small>WEALTH INTELLIGENCE</small></span></a>';
  const summary = isHindi
    ? "RICHLIST स्वतंत्र सार्वजनिक शोध पर आधारित मंच है। संपत्ति के आँकड़े तारीख़ सहित अनुमान हैं, सत्यापित निजी वित्तीय विवरण नहीं। सार्वजनिक शोध सभी के लिए उपलब्ध है।"
    : "RICHLIST is an independent wealth-research project. Net-worth figures are dated public-source estimates, not verified personal financial statements. Public research remains open.";
  return '<footer class="site-footer" data-site-shell="footer">' +
    brand +
    '<div class="footer-links">' + renderLinks(links, "") + "</div>" +
    "<p>" + summary + " <span id=\"year\"></span> RICHLIST.</p></footer>";
}

export function buildSiteShell(pathname = "/") {
  return {
    header: buildSiteHeader(pathname),
    footer: buildSiteFooter(pathname)
  };
}
