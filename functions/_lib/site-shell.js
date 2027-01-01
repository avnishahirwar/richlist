const EN_LINKS = [
  ["/", "Home"],
  ["/membership.html", "Premium Account"]
];

const FOOTER_LINKS = [
  ["/methodology.html", "Methodology"],
  ["/editorial-policy.html", "Editorial policy"],
  ["/about.html", "About"],
  ["/membership.html", "Premium & Account"],
  ["/privacy.html", "Privacy"],
  ["/terms.html", "Terms"],
  ["/refund-cancellation.html", "Refunds"],
  ["/contact.html", "Contact"],
  ["/feed.xml", "Free RSS"],
  ["/embed.html", "Free Embed"]
];

export function buildSiteHeader() {
  const currencyControl =
    '<label class="richlist-currency-control"><span>Currency</span>' +
    '<select id="richlist-display-currency" data-site-currency-select aria-label="Choose display currency" title="Display-only conversion using reference FX rates. Original source estimates and valuation dates are unchanged.">' +
    '<option value="INR" selected>INR — Indian Rupee</option></select>' +
    '<small class="richlist-currency-status" aria-live="polite">Loading FX rates…</small></label>';
  return '<header class="site-header" data-site-shell="header">' +
    '<a class="brand" href="/" aria-label="RICHLIST home">' +
    '<span class="brand-mark">R</span><span>RICH<span class="gold">LIST</span><small>WEALTH INTELLIGENCE</small></span></a>' +
    '<div class="site-header-actions">' + currencyControl +
    '<button class="menu-toggle" type="button" data-site-shell-managed data-site-shell-toggle aria-expanded="false" aria-controls="primary-nav" aria-label="Open navigation">☰</button></div>' +
    '<nav id="primary-nav" aria-label="Primary navigation" aria-hidden="true" inert>' +
    EN_LINKS.map(([href,label]) => '<a href="' + href + '">' + label + '</a>').join("") +
    '</nav></header>';
}

export function buildSiteFooter() {
  const brand = '<a class="brand" href="/" aria-label="RICHLIST home">' +
    '<span class="brand-mark">R</span><span>RICH<span class="gold">LIST</span><small>WEALTH INTELLIGENCE</small></span></a>';
  const links = FOOTER_LINKS.map(([href,label]) => '<a href="' + href + '">' + label + '</a>').join("");
  const summary = "RICHLIST is an independent wealth-research project. Net-worth figures are dated public-source estimates, not verified personal financial statements. Public research remains open.";
  return '<footer class="site-footer" data-site-shell="footer">' +
    brand + '<div class="footer-links">' + links + '</div>' +
    "<p>" + summary + " <span id=\"year\"></span> RICHLIST.</p></footer>";
}

export function buildSiteShell() {
  return { header: buildSiteHeader(), footer: buildSiteFooter() };
}
