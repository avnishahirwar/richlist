const esc = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[character]));

function safeSourceUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function listSection(title, items, renderItem) {
  if (!Array.isArray(items) || !items.length) return "";
  return "<section><h2>" + esc(title) + "</h2><ul>" +
    items.map(item => "<li>" + renderItem(item) + "</li>").join("") +
    "</ul></section>";
}

export function renderProfilePdfHtml(profile, dossier = null) {
  if (!profile || profile.status !== "published" || !profile.name) {
    throw new TypeError("A published profile is required.");
  }
  const netWorth = [profile.currency, profile.estimated_net_worth].filter(Boolean).join(" ");
  const facts = [
    ["Position", profile.position],
    ["Organisation", profile.organization],
    ["Country", profile.country],
    ["Estimated net worth", netWorth],
    ["Valuation date", profile.as_of_date || dossier?.valuation_date],
    ["Source of wealth", profile.source_of_wealth],
    ["Wealth scope", profile.wealth_scope]
  ].filter(([, value]) => value);

  const factsHtml = facts.length
    ? "<dl>" + facts.map(([label, value]) =>
        "<div><dt>" + esc(label) + "</dt><dd>" + esc(value) + "</dd></div>"
      ).join("") + "</dl>"
    : "";

  const education = listSection("Education", profile.education, item =>
    esc([item.qualification, item.institution].filter(Boolean).join(" — "))
  );
  const milestones = listSection("Public career milestones", profile.achievements, item =>
    "<strong>" + esc(item.title) + "</strong>" +
    (item.date ? " · " + esc(item.date) : "") +
    (item.description ? "<p>" + esc(item.description) + "</p>" : "")
  );
  const research = dossier
    ? [
        dossier.executive_snapshot ? "<section><h2>Research summary</h2><p>" + esc(dossier.executive_snapshot) + "</p></section>" : "",
        dossier.wealth_creation ? "<section><h2>Wealth creation</h2><p>" + esc(dossier.wealth_creation) + "</p></section>" : "",
        listSection("Ownership findings", dossier.ownership_findings, item =>
          "<strong>" + esc(item.company_slug || "Company") + "</strong> · " +
          esc(item.finding) +
          (item.as_of ? "<p>As of: " + esc(item.as_of) + "</p>" : "") +
          (item.interpretation ? "<p>" + esc(item.interpretation) + "</p>" : "")
        ),
        listSection("Research notes", dossier.research_sections, item =>
          "<strong>" + esc(item.title) + "</strong><p>" + esc(item.body) + "</p>"
        ),
        listSection("Limitations", dossier.limitations, item => esc(item))
      ].join("")
    : "";

  const sources = [
    ...(Array.isArray(profile.sources) ? profile.sources : []),
    ...(Array.isArray(dossier?.sources) ? dossier.sources : [])
  ];
  const seen = new Set();
  const sourceLinks = sources.flatMap(source => {
    const url = safeSourceUrl(source?.url);
    if (!url || seen.has(url)) return [];
    seen.add(url);
    return ["<li><a href=\"" + esc(url) + "\">" +
      esc(source.title || source.publisher || url) + "</a>" +
      (source.publisher ? " · " + esc(source.publisher) : "") +
      "</li>"];
  }).join("");
  const sourcesHtml = sourceLinks ? "<section><h2>Sources</h2><ol>" + sourceLinks + "</ol></section>" : "";
  const title = esc(profile.name);

  return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">" +
    "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
    "<title>" + title + " — RICHLIST Profile</title>" +
    "<style>" +
    "body{margin:0;padding:32px;color:#17202b;font:14px/1.6 Arial,sans-serif}" +
    "main{max-width:780px;margin:0 auto}header{border-bottom:2px solid #b9954d;padding-bottom:14px;margin-bottom:24px}" +
    ".brand{font:700 15px Arial,sans-serif;letter-spacing:.16em;color:#9a7736}.meta{color:#66717e;font-size:11px}" +
    "h1{font:36px Georgia,serif;margin:10px 0 4px}h2{font:22px Georgia,serif;margin:24px 0 8px}" +
    "p{margin:7px 0}dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 20px}" +
    "dl div{border-top:1px solid #d8dde3;padding-top:8px}dt{color:#66717e;font-size:11px}dd{margin:2px 0;font-weight:600}" +
    "li{margin:8px 0}a{color:#765824;overflow-wrap:anywhere}footer{border-top:1px solid #d8dde3;margin-top:28px;padding-top:12px}" +
    "@page{size:auto;margin:14mm}@media print{body{padding:0}}" +
    "</style></head><body><main><header><div class=\"brand\">RICHLIST · WEALTH INTELLIGENCE</div>" +
    "<h1>" + title + "</h1>" +
    "<p class=\"meta\">Public-source profile · " + esc(profile.country || "Country not stated") +
    (profile.reviewed_at ? " · Reviewed " + esc(profile.reviewed_at) : "") + "</p></header>" +
    (profile.summary ? "<section><h2>Profile</h2><p>" + esc(profile.summary) + "</p></section>" : "") +
    (factsHtml ? "<section><h2>Profile details</h2>" + factsHtml + "</section>" : "") +
    education + milestones + research + sourcesHtml +
    "<footer class=\"meta\">RICHLIST estimates are public-source research and are not audited personal financial statements. " +
    "Source links and valuation dates are shown where available. Generated " + esc(new Date().toISOString().slice(0, 10)) +
    " · https://richlist.pages.dev</footer></main></body></html>";
}
