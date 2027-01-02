import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const ORIGIN = "https://richlist.pages.dev";
const TEMPLATE_PATH = path.join(ROOT, "profile.html");
const START = "<!-- RICHLIST ADDITIONAL GLOBAL PROFILES START -->";
const END = "<!-- RICHLIST ADDITIONAL GLOBAL PROFILES END -->";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);

const clean = value => String(value ?? "").replace(/\s+/g, " ").trim();

function slugFromRow(row) {
  const match = row.match(/<a\b[^>]*class=["']person-link["'][^>]*href=["']([^"']+)["']/i);
  if (!match) return "";
  const last = match[1].split(/[?#]/)[0].split("/").pop() || "";
  return decodeURIComponent(last).replace(/\.html?$/i, "");
}

function rankFromRow(row) {
  const source = row.match(/\bdata-source-rank=["'](\d+)["']/i);
  if (source) return Number(source[1]);
  const match = row.match(/data-rank-key=["']world["'][^>]*data-rank-value=["'](\d+)["']/i);
  if (match) return Number(match[1]);
  return Number.POSITIVE_INFINITY;
}

function syncPersonalRankCell(row, profile, hindi) {
  const sourceRank = Number.isInteger(profile.rank_global_2027) ? profile.rank_global_2027 : "";
  const snapshot = profile.global_realtime_snapshot || {};
  const date = snapshot.as_of_date || profile.global_net_worth_as_of_date || "";
  row = row.replace(/^<tr\b([^>]*)>/i, (full, attributes) => {
    attributes = attributes.replace(/\sdata-source-rank=["'][^"']*["']/i, "")
      .replace(/\sdata-source-date=["'][^"']*["']/i, "");
    return '<tr' + attributes + ' data-source-rank="' + sourceRank +
      '" data-source-date="' + escapeHtml(date) + '">';
  });
  const cellPattern = /<td\b[^>]*data-rank-key=["']world["'][^>]*>[\s\S]*?<\/td>/i;
  const rankTitle = "Forbes Real-Time publisher source rank · valuation " + date;
  const label = hindi ? "विश्व स्रोत रैंक" : "World Source Rank";
  const cell = sourceRank !== ""
    ? '<td class="rank-cell rank-number" data-rank-key="world" data-rank-value="' + sourceRank +
      '" title="' + escapeHtml(rankTitle) + '" aria-label="' + escapeHtml(label + ": #" + sourceRank) + '">#' + sourceRank + '</td>'
    : '<td class="rank-cell" data-rank-key="world" data-rank-value="" title="No current Forbes Real-Time source rank" aria-label="' +
      escapeHtml(label + ": not available") + '">—</td>';
  return row.replace(cellPattern, cell);
}
function rowName(row) {
  const match = row.match(/<a\b[^>]*class=["']person-link["'][^>]*>([\s\S]*?)<\/a>/i);
  return match ? match[1].replace(/<[^>]*>/g, "").trim() : "";
}

function ageBand(age) {
  if (!Number.isInteger(age) || age < 0 || age >= 125) return "undisclosed";
  if (age < 30) return "under-30";
  if (age < 40) return "30-39";
  if (age < 50) return "40-49";
  if (age < 60) return "50-59";
  if (age < 70) return "60-69";
  return "70-plus";
}

function ensureProfileShells(people) {
  const template = fs.readFileSync(TEMPLATE_PATH, "utf8");
  let created = 0;
  for (const profile of people.filter(item => item && item.status === "published")) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(profile.slug || "")) {
      throw new Error("Invalid published profile slug: " + String(profile.slug));
    }
    for (const hindi of [false]) {
      const relative = (hindi ? "hi/" : "") + profile.slug + ".html";
      const target = path.join(ROOT, relative);
      if (fs.existsSync(target)) continue;
      let html = template;
      html = html.replace('<html lang="en">', '<html lang="' + (hindi ? "hi-IN" : "en-IN") + '">');
      html = html.replace("<body>", '<body data-profile-slug="' + escapeHtml(profile.slug) +
        '" data-locale="' + (hindi ? "hi" : "en") + '">');
      const displayName = hindi ? (profile.name_hi || profile.name) : profile.name;
      const summary = hindi ? (profile.summary_hi || profile.summary) : profile.summary;
      const descriptionPrefix = hindi
        ? displayName + " की RICHLIST प्रोफ़ाइल — "
        : displayName + " — RICHLIST public profile: ";
      const descriptionSuffix = hindi
        ? " वैश्विक रैंकिंग का स्रोत-स्नैपशॉट 1 जनवरी 2027 का है; बाजार के अनुसार संपत्ति अनुमान बदल सकते हैं।"
        : " The World ranking uses a 1 January 2027 Forbes Real-Time snapshot; wealth estimates may change with markets.";
      const rawDescription = clean(descriptionPrefix + summary + descriptionSuffix);
      const description = rawDescription.length > 160
        ? rawDescription.slice(0, 159).replace(/\s+\S*$/, "") + "…"
        : rawDescription;
      html = html.replace(/<meta\b(?=[^>]*name=["']description["'])[^>]*>/i,
        tag => tag.replace(/content=(["'])[^"']*\1/i, 'content="' + escapeHtml(description) + '"'));
      html = html.replace('<meta name="robots" content="noindex,follow">', '<meta name="robots" content="index,follow">');
      const backLink = hindi
        ? '<a class="text-link" href="./global-top-100.html">← वैश्विक सूची</a>'
        : '<a class="text-link" href="./global-top-100.html">← Global Top 100</a>';
      html = html.replace(/<a class="text-link" href="\.\/">[\s\S]*?<\/a>/, backLink);
      if (hindi) {
        for (const sharedPage of ["my-updates.html", "membership.html", "methodology.html", "editorial-policy.html", "privacy.html", "terms.html"]) {
          html = html.replaceAll('href="./' + sharedPage + '"', 'href="../' + sharedPage + '"');
        }
      }
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, html);
      created++;
    }
  }
  return created;
}

function buildRow(profile, hindi) {
  const sourceRank = Number(profile.rank_global_2027);
  const age = Number.isInteger(profile.reported_age) ? profile.reported_age : "";
  const rankLabel = hindi ? "विश्व स्रोत रैंक" : "World Source Rank";
  const gender = profile.gender || "Not publicly disclosed";
  const genderLabel = hindi
    ? ({ Male: "पुरुष", Female: "महिला", "Not publicly disclosed": "सार्वजनिक रूप से उपलब्ध नहीं" }[gender] || "सार्वजनिक रूप से उपलब्ध नहीं")
    : gender;
  const countryLabel = hindi
    ? ({
        "United States": "अमेरिका", China: "चीन", France: "फ्रांस", Germany: "जर्मनी",
        Italy: "इटली", Japan: "जापान", Spain: "स्पेन", "Hong Kong": "हांगकांग",
        "South Korea": "दक्षिण कोरिया", "Czech Republic": "चेक गणराज्य",
        Switzerland: "स्विट्ज़रलैंड", Netherlands: "नीदरलैंड", Indonesia: "इंडोनेशिया",
        Vietnam: "वियतनाम", Greece: "ग्रीस", Russia: "रूस", Israel: "इज़राइल",
        Chile: "चिली", Canada: "कनाडा", "United Kingdom": "यूनाइटेड किंगडम",
        Estonia: "एस्टोनिया"
      }[profile.country] || profile.country)
    : profile.country;
  const industry = hindi ? (profile.industry_hi || profile.industry) : profile.industry;
  const displayName = hindi ? (profile.name_hi || profile.global_rank_display_name_2027 || profile.name) :
    (profile.global_rank_display_name_2027 || profile.name);
  const position = hindi ? (profile.position_hi || profile.position) : profile.position;
  const organisation = profile.organization || (profile.companies || []).join("; ");
  const family = profile.profile_type === "family_wealth_group" || /& family/i.test(displayName || "");
  const roleLine = [family
    ? (hindi ? "संयुक्त पारिवारिक संपत्ति · व्यक्तिगत संपत्ति नहीं" : "Combined family fortune · not individual wealth")
    : "", position, organisation].filter(Boolean).join(" · ");
  const snapshot = profile.global_realtime_snapshot || {};
  const amount = Number(snapshot.net_worth_usd_billion);
  const formatted = Number.isFinite(amount)
    ? amount.toLocaleString("en-US", { maximumFractionDigits: 1 })
    : String(profile.global_estimated_net_worth || profile.estimated_net_worth || "").replace(/\s*billion\s*/i, "");
  const valuationDate = snapshot.as_of_date || profile.global_net_worth_as_of_date || "2027-01-01";
  const valuationLabel = hindi
    ? "मूल्यांकन: " + valuationDate + " · Forbes Real-Time"
    : "Valuation: " + valuationDate + " · Forbes Real-Time";
  const familyLabel = family
    ? (hindi ? "परिवार/समूह का संयुक्त अनुमान; व्यक्तिगत संपत्ति नहीं" : "Combined family/group estimate; not individual wealth")
    : "";
  const ageText = age === ""
    ? (hindi ? "सार्वजनिक रूप से उपलब्ध नहीं" : "Not publicly disclosed")
    : age + (hindi ? " वर्ष" : " years");
  const ageTitle = family
    ? (hindi ? "यह आयु केवल परिवार प्रोफ़ाइल में नामित प्रमुख व्यक्ति की है।" : "Age refers only to the principal person named in this family profile.")
    : "Age is shown only when supported by the profile's dated source.";
  const nameSearch = clean([profile.name, profile.global_rank_display_name_2027, profile.name_hi, position, organisation, industry].filter(Boolean).join(" ")).toLowerCase();
  const worthText = "USD " + formatted + " billion";
  const rankTitle = "Forbes Real-Time publisher source rank · valuation " + valuationDate;
  const indiaRank = Number.isInteger(profile.rank_india_2026) ? profile.rank_india_2026 : "";
  const mpRank = Number.isInteger(profile.rank_madhya_pradesh_personal_2026) ? profile.rank_madhya_pradesh_personal_2026 : "";
  const bhopalRank = Number.isInteger(profile.rank_bhopal_personal_2026) ? profile.rank_bhopal_personal_2026 : "";
  return [
    '<tr class="ranking-row" data-age="' + escapeHtml(age) + '" data-age-band="' + ageBand(age === "" ? null : age) +
      '" data-name="' + escapeHtml(nameSearch) + '" data-gender="' + escapeHtml(gender) +
      '" data-city="" data-country-key="' + escapeHtml(profile.country) +
      '" data-industry-key="' + escapeHtml(profile.industry) + '" data-currency="USD" data-source-date="' + escapeHtml(valuationDate) + '">',
    '<td class="rank-cell rank-number" data-rank-key="world" data-rank-value="' + sourceRank +
      '" title="' + escapeHtml(rankTitle) + '" aria-label="' + escapeHtml(rankLabel + ": #" + sourceRank) + '">#' + sourceRank + '</td>',
    (indiaRank !== ""
      ? '<td class="rank-cell" data-rank-key="india" data-rank-value="' + indiaRank + '" title="Forbes India 2026 source rank" aria-label="India source rank: #' + indiaRank + '">#' + indiaRank + '</td>'
      : '<td class="rank-cell" data-rank-key="india" data-rank-value="" title="No India source rank" aria-label="India source rank: not available">—</td>'),
    (mpRank !== ""
      ? '<td class="rank-cell" data-rank-key="madhya-pradesh" data-rank-value="' + mpRank + '">#' + mpRank + '</td>'
      : '<td class="rank-cell" data-rank-key="madhya-pradesh" data-rank-value="">—</td>'),
    (bhopalRank !== ""
      ? '<td class="rank-cell" data-rank-key="bhopal" data-rank-value="' + bhopalRank + '">#' + bhopalRank + '</td>'
      : '<td class="rank-cell" data-rank-key="bhopal" data-rank-value="">—</td>'),
    '<td><a class="person-link" href="./' + escapeHtml(profile.slug) + (hindi ? '.html' : '') + '">' + escapeHtml(displayName) + '</a>' +
      '<span class="person-sub">' + escapeHtml(roleLine) + '</span></td>',
    '<td>' + escapeHtml(worthText) + (familyLabel ? '<div class="profile-meta">' + escapeHtml(familyLabel) + '</div>' : "") +
      '<div class="profile-meta">' + escapeHtml(valuationLabel) + '</div></td>',
    '<td class="ranking-gender">' + escapeHtml(genderLabel) + '</td>',
    '<td class="ranking-age" title="' + escapeHtml(ageTitle) + '">' + escapeHtml(ageText) + '</td>',
    '<td class="ranking-location">' + escapeHtml(countryLabel) + '</td>',
    '<td class="ranking-industry">' + escapeHtml(industry) + '</td>',
    '</tr>'
  ].join("");
}

function annualCountryLabel(country, hindi) {
  if (!hindi) return country || "Not publicly disclosed";
  return ({
    "United States":"अमेरिका", China:"चीन", France:"फ्रांस", Germany:"जर्मनी",
    Italy:"इटली", Japan:"जापान", Spain:"स्पेन", "Hong Kong":"हांगकांग",
    "South Korea":"दक्षिण कोरिया", "Czech Republic":"चेक गणराज्य",
    Switzerland:"स्विट्ज़रलैंड", Netherlands:"नीदरलैंड", Indonesia:"इंडोनेशिया",
    Vietnam:"वियतनाम", Greece:"ग्रीस", Russia:"रूस", Israel:"इज़राइल",
    Chile:"चिली", Canada:"कनाडा", "United Kingdom":"यूनाइटेड किंगडम"
  })[country] || country || "सार्वजनिक रूप से उपलब्ध नहीं";
}

function buildAnnualRow(profile, hindi) {
  const rank = Number(profile.forbes_annual_rank_2026);
  const estimate = (Array.isArray(profile.third_party_wealth_estimates) ? profile.third_party_wealth_estimates : [])
    .find(item => item && item.publisher === "Forbes" && item.list_name === "World's Billionaires 2026");
  if (!Number.isInteger(rank) || !estimate) throw new Error("Annual-source profile is missing its rank or estimate: " + profile.slug);
  const family = profile.profile_type === "family_wealth_group";
  const name = hindi ? (profile.name_hi || profile.name) : profile.name;
  const age = Number.isInteger(profile.reported_age)
    ? String(profile.reported_age) + (hindi ? " वर्ष" : " years")
    : (hindi ? "सार्वजनिक रूप से उपलब्ध नहीं" : "Not publicly disclosed");
  const ageTitle = family
    ? (hindi ? "यह आयु केवल परिवार प्रोफ़ाइल में नामित प्रमुख व्यक्ति की है।" : "Age refers only to the principal person named in this family profile.")
    : (hindi ? "Forbes की 1 मार्च 2026 वार्षिक सूची में रिपोर्ट की गई आयु; जन्मतिथि नहीं।" : "Age reported in the 1 March 2026 annual list; not a verified date of birth.");
  const country = annualCountryLabel(profile.country, hindi);
  const industry = hindi ? (profile.industry_hi || profile.industry || "") : (profile.industry || "");
  const amount = Number(estimate.estimate_usd_billion).toLocaleString("en-US", {maximumFractionDigits:2});
  const familyNote = family
    ? '<div class="profile-meta">' + (hindi ? "संयुक्त पारिवारिक अनुमान; व्यक्तिगत संपत्ति नहीं" : "Combined family estimate; not individual wealth") + '</div>'
    : "";
  const href = "./" + escapeHtml(profile.slug) + (hindi ? ".html" : "");
  return '<tr class="annual-profile-row" data-profile-slug="' + escapeHtml(profile.slug) +
    '" data-source-rank="' + rank + '">' +
    '<td class="rank-cell">#' + rank + '</td>' +
    '<td><a class="person-link" href="' + href + '">' + escapeHtml(name) + '</a>' +
    (familyNote ? familyNote : '') + '</td>' +
    '<td>USD ' + escapeHtml(amount) + ' billion</td>' +
    '<td title="' + escapeHtml(ageTitle) + '">' + escapeHtml(age) + '</td>' +
    '<td>' + escapeHtml(country) + '</td>' +
    '<td>' + escapeHtml(industry) + '</td>' +
    '</tr>';
}

function replaceCandidateSection(html, people, hindi) {
  const start = html.indexOf(START);
  const end = start >= 0 ? html.indexOf(END, start) : -1;
  if (start < 0 || end < 0) return html;
  const annualProfiles = people.filter(profile =>
    profile && profile.status === "published" && Number.isInteger(profile.forbes_annual_rank_2026)
  ).sort((a,b) => a.forbes_annual_rank_2026 - b.forbes_annual_rank_2026 ||
    String(a.name || "").localeCompare(String(b.name || "")));
  const rows = annualProfiles.map(profile => buildAnnualRow(profile, hindi)).join("\n");
  const section = hindi
    ? '<section class="additional-profiles-section" id="annual-global-snapshot" aria-labelledby="additional-global-profiles">' +
      '<div class="eyebrow">अलग वार्षिक स्रोत-स्नैपशॉट · 1 मार्च 2026</div>' +
      '<h2 id="additional-global-profiles">अतिरिक्त वैश्विक वार्षिक प्रोफ़ाइल</h2>' +
      '<p class="ranking-note">पहले पहचाने गए सभी 47 वैश्विक नामों के लिए अब द्विभाषी, स्रोत-आधारित प्रोफ़ाइल उपलब्ध हैं। नीचे दी गई वार्षिक संपत्ति और स्रोत रैंक 1 मार्च 2026 के मूल्यांकन आधार पर हैं; इन्हें 30 दिसंबर 2026 के रियल-टाइम व्यक्तिगत रैंक, दैनिक बदलाव या तुलना में नहीं मिलाया गया है। संयुक्त पारिवारिक अनुमान व्यक्तिगत संपत्ति नहीं हैं। प्रत्येक प्रोफ़ाइल में स्रोत और मूल्यांकन तारीख अलग से दी गई है।</p>' +
      '<table class="ranking-table annual-global-table" id="forbes-annual-profile-table"><thead><tr><th>वार्षिक स्रोत रैंक</th><th>व्यक्ति / प्रोफ़ाइल</th><th>वार्षिक तीसरे-पक्ष का अनुमान</th><th>1 मार्च 2026 की रिपोर्टेड आयु</th><th>देश</th><th>उद्योग</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p class="profile-meta">परिवार प्रोफ़ाइल में दिखाई गई आयु केवल नामित प्रमुख व्यक्ति की है; परिवार के सभी सदस्यों की नहीं।</p></section>'
    : '<section class="additional-profiles-section" id="annual-global-snapshot" aria-labelledby="additional-global-profiles">' +
      '<div class="eyebrow">SEPARATE ANNUAL SOURCE SNAPSHOT · 1 MARCH 2026</div>' +
      '<h2 id="additional-global-profiles">Additional global annual profiles</h2>' +
      '<p class="ranking-note">All 47 previously identified global names now have English-language, source-backed profiles. The annual wealth estimates and source ranks below use a 1 March 2026 valuation basis; they are not mixed into the 30 December 2026 real-time personal-rank column, daily movers or current-date comparisons. Combined family fortunes are not treated as individual wealth. Each profile carries its own source and valuation date.</p>' +
      '<table class="ranking-table annual-global-table" id="forbes-annual-profile-table"><thead><tr><th>Annual source rank</th><th>Person / profile</th><th>Annual third-party estimate</th><th>Reported age on 1 March 2026</th><th>Country</th><th>Industry</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p class="profile-meta">For family profiles, the age shown belongs only to the principal person named in the entry, not every family member.</p></section>';
  return html.slice(0,start) + START + "\n" + section + "\n" + END + html.slice(end + END.length);
}

function updateItemList(html, slugs, peopleBySlug, hindi) {
  const pattern = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi;
  let found = false;
  html = html.replace(pattern, tag => {
    if (!tag.includes('"@type":"ItemList"') && !tag.includes('"@type": "ItemList"')) return tag;
    try {
      const match = tag.match(/>([\s\S]*?)<\/script>/i);
      const schema = JSON.parse(match[1]);
      if (schema["@type"] !== "ItemList") return tag;
      schema.numberOfItems = slugs.length;
      schema.itemListElement = slugs.map((slug, index) => {
        const profile = peopleBySlug.get(slug);
        return {
          "@type": "ListItem",
          position: index + 1,
          name: hindi ? (profile.name_hi || profile.global_rank_display_name_2027 || profile.name) :
            (profile.global_rank_display_name_2027 || profile.name),
          url: ORIGIN + (hindi ? "/hi/" : "/") + slug + (hindi ? "" : "")
        };
      });
      found = true;
      return '<script type="application/ld+json">' + JSON.stringify(schema) + "</script>";
    } catch (error) {
      throw new Error("Unable to update global ItemList schema: " + error.message);
    }
  });
  if (!found) throw new Error("Global ranking page is missing its ItemList JSON-LD.");
  return html;
}

function syncIndiaWorldSourceRanks(relativePath, people) {
  const file = path.join(ROOT, relativePath);
  let html = fs.readFileSync(file, "utf8");
  const bodyPattern = /<tbody\b[^>]*id=["']ranking-table-body["'][^>]*>([\s\S]*?)<\/tbody>/i;
  const body = html.match(bodyPattern);
  if (!body) throw new Error(relativePath + " is missing ranking-table-body.");
  const peopleBySlug = new Map(people.map(profile => [profile.slug, profile]));
  let matchedRows = 0;
  let rankedIndiaRows = 0;
  let rankedWorldRows = 0;
  let rows = [...body[1].matchAll(/<tr\b[^>]*class=["'][^"']*\branking-row\b[^"']*["'][^>]*>[\s\S]*?<\/tr>/gi)]
    .map(match => {
      let row = match[0];
      const profile = peopleBySlug.get(slugFromRow(row));
      if (!profile) return row;
      matchedRows += 1;

      const worldRank = Number.isInteger(profile.rank_global_2027) &&
        profile.rank_global_2027 >= 1 && profile.rank_global_2027 <= 100
        ? profile.rank_global_2027 : "";
      const worldDate = profile.global_realtime_snapshot?.as_of_date ||
        profile.global_net_worth_as_of_date || "";
      const worldTitle = "Forbes Real-Time publisher source rank · valuation " + worldDate;
      const worldCell = worldRank !== ""
        ? '<td class="rank-cell rank-number" data-rank-key="world" data-rank-value="' + worldRank +
          '" title="' + escapeHtml(worldTitle) + '" aria-label="World Source Rank: #' + worldRank + '">#' + worldRank + '</td>'
        : '<td class="rank-cell" data-rank-key="world" data-rank-value="" title="No current Forbes Real-Time source rank" aria-label="World Source Rank: not available">—</td>';
      row = row.replace(/<td\b[^>]*data-rank-key=["']world["'][^>]*>[\s\S]*?<\/td>/i, worldCell);
      if (worldRank !== "") rankedWorldRows += 1;

      const indiaRank = Number.isInteger(profile.rank_india_2026) &&
        profile.rank_india_2026 >= 1 && profile.rank_india_2026 <= 100
        ? profile.rank_india_2026 : "";
      const indiaTitle = "Forbes India Rich List 2026 source rank · valuation 11 September 2026";
      const indiaCell = indiaRank !== ""
        ? '<td class="rank-cell rank-number" data-rank-key="india" data-rank-value="' + indiaRank +
          '" title="' + escapeHtml(indiaTitle) + '" aria-label="India Source Rank: #' + indiaRank + '">#' + indiaRank + '</td>'
        : '<td class="rank-cell" data-rank-key="india" data-rank-value="" title="No Forbes India 2026 source rank" aria-label="India Source Rank: not available">—</td>';
      row = row.replace(/<td\b[^>]*data-rank-key=["']india["'][^>]*>[\s\S]*?<\/td>/i, indiaCell);
      if (indiaRank !== "") rankedIndiaRows += 1;
      return row;
    });
  rows.sort((left, right) => {
    const leftProfile = peopleBySlug.get(slugFromRow(left));
    const rightProfile = peopleBySlug.get(slugFromRow(right));
    const leftRank = Number.isInteger(leftProfile?.rank_india_2026) ? leftProfile.rank_india_2026 : Number.POSITIVE_INFINITY;
    const rightRank = Number.isInteger(rightProfile?.rank_india_2026) ? rightProfile.rank_india_2026 : Number.POSITIVE_INFINITY;
    return leftRank - rightRank || slugFromRow(left).localeCompare(slugFromRow(right));
  });
  if (matchedRows !== 100 || rankedIndiaRows !== 100) {
    throw new Error(relativePath + " must contain exactly 100 matched Forbes India source-ranked rows; matched " +
      matchedRows + ", ranked " + rankedIndiaRows + ".");
  }
  const orderedSlugs = rows.map(slugFromRow);
  const nextBody = '<tbody id="ranking-table-body">\n' + rows.join("\n") + '\n</tbody>';
  html = html.replace(bodyPattern, nextBody);
  html = updateItemList(html, orderedSlugs, peopleBySlug, false);
  fs.writeFileSync(file, html);
  return { file: relativePath, matchedRows, rankedIndiaRows, rankedWorldRows };
}

function syncOneWorldPage(relativePath, people, hindi) {
  const file = path.join(ROOT, relativePath);
  let html = fs.readFileSync(file, "utf8");
  const bodyPattern = /<tbody\b[^>]*id=["']ranking-table-body["'][^>]*>([\s\S]*?)<\/tbody>/i;
  const body = html.match(bodyPattern);
  if (!body) throw new Error(relativePath + " is missing ranking-table-body.");
  const existingRows = [...body[1].matchAll(/<tr\b[^>]*class=["'][^"']*\branking-row\b[^"']*["'][^>]*>[\s\S]*?<\/tr>/gi)]
    .map(match => match[0]);
  const oldSlugs = new Set(existingRows.map(slugFromRow).filter(Boolean));
  const peopleBySlug = new Map(people.map(profile => [profile.slug, profile]));
  const currentProfiles = people.filter(profile =>
    profile && profile.status === "published" &&
    Number.isInteger(profile.rank_global_2027) &&
    profile.rank_global_2027 >= 1 && profile.rank_global_2027 <= 100
  ).sort((a,b) => a.rank_global_2027 - b.rank_global_2027 ||
    String(a.global_rank_display_name_2027 || a.name || "").localeCompare(String(b.global_rank_display_name_2027 || b.name || "")));
  const rows = currentProfiles.map(profile => buildRow(profile, hindi));
  const seen = new Set();
  const deduped = rows.filter(row => {
    const slug = slugFromRow(row);
    if (!slug || seen.has(slug)) return false;
    seen.add(slug);
    return true;
  }).map(row => {
    const profile = peopleBySlug.get(slugFromRow(row));
    return profile ? syncPersonalRankCell(row, profile, hindi) : row;
  });
  deduped.sort((a, b) => {
    const rankDiff = rankFromRow(a) - rankFromRow(b);
    if (Number.isFinite(rankDiff) && rankDiff !== 0) return rankDiff;
    if (!Number.isFinite(rankDiff) && Number.isFinite(rankFromRow(a))) return -1;
    if (!Number.isFinite(rankDiff) && Number.isFinite(rankFromRow(b))) return 1;
    return rowName(a).localeCompare(rowName(b), hindi ? "hi" : "en");
  });
  if (deduped.length !== 100) {
    throw new Error(relativePath + " must contain exactly 100 current Forbes Real-Time rows; found " + deduped.length);
  }
  const nextBody = '<tbody id="ranking-table-body">\n' + deduped.join("\n") + '\n</tbody>';
  html = html.replace(bodyPattern, nextBody);

  const note = hindi
    ? '<p class="ranking-note" data-annual-snapshot-note="true">यह World सूची Forbes Real-Time का 1 जनवरी 2027, 23:52 का स्रोत-स्नैपशॉट है (स्रोत पेज समय-क्षेत्र नहीं बताता)। Forbes के अनुसार उसकी Top 100 सूची हर 15 मिनट में अपडेट होती है; RICHLIST यहाँ आयात किया गया snapshot दिखाता है, live streaming feed नहीं। परिवार/समूह की संपत्ति को व्यक्तिगत संपत्ति नहीं माना गया है। नीचे 1 मार्च 2026 की Forbes वार्षिक सूची अलग ऐतिहासिक स्रोत-स्नैपशॉट के रूप में रखी गई है।</p>'
    : '<p class="ranking-note" data-annual-snapshot-note="true">This World Top 100 uses a Forbes Real-Time snapshot last updated 1 January 2027 at 23:52 (the source page does not state its time zone). Forbes says its Top 100 refreshes every 15 minutes; RICHLIST displays this imported snapshot, not a streaming feed. Family/group fortunes are identified separately and are not individual personal wealth. The 1 March 2026 Forbes annual list remains a separate historical snapshot below.</p>';
  const notePattern = /<p\b[^>]*data-annual-snapshot-note=["']true["'][^>]*>[\s\S]*?<\/p>/i;
  if (notePattern.test(html)) html = html.replace(notePattern, note);
  else html = html.replace(/(<table class="ranking-table">)/i, note + "$1");

  const statValues = [String(deduped.length), "100", deduped.length + "/100"];
  let statIndex = 0;
  html = html.replace(/(<div class="ranking-stat"><strong>)([\s\S]*?)(<\/strong>)/g,
    (full, open, oldValue, close) => statIndex < 3
      ? open + statValues[statIndex++] + close
      : full);
  html = html.replace(/(<span class="section-note" id="ranking-result-count">)[\s\S]*?(<\/span>)/,
    "$1" + deduped.length + (hindi ? " प्रोफ़ाइलें" : " profiles") + "$2");
  const orderedSlugs = deduped.map(slugFromRow);
  html = updateItemList(html, orderedSlugs, peopleBySlug, hindi);
  html = replaceCandidateSection(html, people, hindi);
  fs.writeFileSync(file, html);
  return {
    file: relativePath, existingRows: existingRows.length, retainedRows: deduped.length,
    newRows: currentProfiles.filter(profile => !oldSlugs.has(profile.slug)).length,
    finalRows: deduped.length,
    annualRows: people.filter(profile => Number.isInteger(profile.forbes_annual_rank_2026)).length
  };
}

export function syncPublishedProfilePagesAndWorldDirectory(people) {
  const createdProfilePages = ensureProfileShells(people);
  const english = syncOneWorldPage("global-top-100.html", people, false);
  const indiaWorldRanks = syncIndiaWorldSourceRanks("india-top-100.html", people);
  return { createdProfilePages, worldPages: [english], indiaWorldRanks };
}
