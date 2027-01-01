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
  const match = row.match(/data-rank-key=["']world["'][^>]*data-rank-value=["'](\d+)["']/i);
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
}

function hasDatedIndividualWealth(profile) {
  if (!profile || profile.compare_eligible === false) return false;
  const scope = String(profile.wealth_scope || "").toLowerCase();
  if (/family|group|joint|combined/.test(scope)) return false;
  if (!String(profile.estimated_net_worth || "").trim() ||
      !/^\d{4}-\d{2}-\d{2}$/.test(String(profile.as_of_date || ""))) return false;
  return Array.isArray(profile.sources) && profile.sources.some(source => {
    try { return new URL(source?.url || "").protocol === "https:"; }
    catch { return false; }
  });
}

function isWorldPersonalRankEligible(profile) {
  return Boolean(profile &&
    Number.isInteger(profile.rank_global_personal_2026) &&
    profile.rank_global_personal_2026 > 0 &&
    hasDatedIndividualWealth(profile));
}

function syncPersonalRankCell(row, profile, hindi) {
  const sourceRank = Number.isInteger(profile.rank_global_2026) ? profile.rank_global_2026 : "";
  const personalRank = Number.isInteger(profile.rank_global_personal_2026) &&
    profile.rank_global_personal_2026 > 0 ? profile.rank_global_personal_2026 : null;
  const date = profile.global_net_worth_as_of_date || profile.as_of_date || "";
  const valuationDate = profile.global_net_worth_as_of_date || profile.as_of_date || "2026-03-01";
  const ageResult = ageAtDate(profile, valuationDate);
  const age = ageResult.value;
  const ageSource = ageResult.source;
  row = row.replace(/^<tr\b([^>]*)>/i, (full, attributes) => {
    attributes = attributes
      .replace(/\sdata-source-rank=["'][^"']*["']/i, "")
      .replace(/\sdata-source-date=["'][^"']*["']/i, "")
      .replace(/\sdata-age=["'][^"']*["']/i, "")
      .replace(/\sdata-age-band=["'][^"']*["']/i, "");
    return '<tr' + attributes + ' data-age="' + age + '" data-age-band="' +
      ageBand(age === "" ? null : age) + '" data-source-rank="' + sourceRank +
      '" data-source-date="' + escapeHtml(date) + '">';
  });
  const ageText = age === ""
    ? (hindi ? "सार्वजनिक रूप से उपलब्ध नहीं" : "Not publicly disclosed")
    : age + (hindi ? " वर्ष" : " years");
  const ageTitle = ageSource === "date_of_birth"
    ? (hindi
      ? "सत्यापित सार्वजनिक जन्मतिथि से " + valuationDate + " के अनुसार गणना की गई आयु।"
      : "Age calculated from a verified public date of birth as of " + valuationDate + ".")
    : ageSource === "reported_age"
      ? (hindi
        ? "स्रोत में " + profile.reported_age_as_of + " तक रिपोर्ट की गई आयु; जन्मतिथि से गणना नहीं।"
        : "Age reported by the source as of " + profile.reported_age_as_of + "; not calculated from a date of birth.")
      : (hindi ? "आयु सार्वजनिक रूप से उपलब्ध नहीं है।" : "Age is not publicly disclosed.");
  row = row.replace(/<td class="ranking-age"[^>]*>[\s\S]*?<\/td>/i,
    '<td class="ranking-age" title="' + escapeHtml(ageTitle) + '">' + escapeHtml(ageText) + '</td>');
  const labels = {
    world: hindi ? "विश्व" : "World",
    india: hindi ? "भारत" : "India",
    "madhya-pradesh": hindi ? "मध्य प्रदेश" : "MP",
    bhopal: hindi ? "भोपाल" : "Bhopal"
  };
  const ranks = {
    world: personalRank,
    india: Number.isInteger(profile.rank_india_personal_2026) && profile.rank_india_personal_2026 > 0 ? profile.rank_india_personal_2026 : null,
    "madhya-pradesh": Number.isInteger(profile.rank_madhya_pradesh_personal_2026) && profile.rank_madhya_pradesh_personal_2026 > 0 ? profile.rank_madhya_pradesh_personal_2026 : null,
    bhopal: Number.isInteger(profile.rank_bhopal_personal_2026) && profile.rank_bhopal_personal_2026 > 0 ? profile.rank_bhopal_personal_2026 : null
  };
  const mobileCell = '<td class="rank-cell rank-stack rank-stack-mobile" aria-label="' +
    escapeHtml(hindi ? "चार भौगोलिक व्यक्तिगत रैंक" : "Four geographic personal ranks") +
    '"><div class="rank-stack-grid">' + ["world","india","madhya-pradesh","bhopal"].map(key => {
      const value = ranks[key];
      const label = labels[key];
      const title = value === null
        ? (hindi ? "सत्यापित व्यक्तिगत रैंक उपलब्ध नहीं" : "No verified personal rank")
        : (hindi ? label + " व्यक्तिगत रैंक · 2026" : label + " Personal Rank · 2026");
      return '<span class="rank-entry" data-rank-key="' + key + '" data-rank-value="' + (value === null ? "" : value) +
        '" title="' + escapeHtml(title) + '" aria-label="' + escapeHtml(label + (value === null ? ": उपलब्ध नहीं" : ": #" + value)) +
        '"><span class="rank-label">' + escapeHtml(label) + '</span><strong class="rank-value' +
        (value === null ? "" : " rank-number") + '">' + (value === null ? "—" : "#" + value) + '</strong></span>';
    }).join("") + '</div></td>';
  const mobilePattern = /<td class="rank-cell rank-stack rank-stack-mobile"[^>]*>[\s\S]*?<\/td>/i;
  if (mobilePattern.test(row)) row = row.replace(mobilePattern, mobileCell);
  else row = row.replace(/(<tr\b[^>]*>)/i, "$1" + mobileCell);
  const rankTitle = personalRank === null
    ? (hindi ? "व्यक्तिगत संपत्ति रैंक उपलब्ध नहीं; स्रोत सूची रैंक अलग है" : "Individual personal wealth rank unavailable; publisher source rank is separate")
    : (hindi ? "सत्यापित व्यक्तिगत संपत्ति रैंक · 2026" : "Reviewed individual personal wealth rank · 2026");
  const label = hindi ? "विश्व व्यक्तिगत रैंक" : "World Personal Rank";
  const cell = personalRank !== null
    ? '<td class="rank-cell rank-number" data-rank-key="world" data-rank-value="' + personalRank +
      '" title="' + escapeHtml(rankTitle) + '" aria-label="' + escapeHtml(label + ": #" + personalRank) + '">#' + personalRank + '</td>'
    : '<td class="rank-cell" data-rank-key="world" data-rank-value="" title="' + escapeHtml(rankTitle) +
      '" aria-label="' + escapeHtml(label + ": not available") + '">—</td>';
  return row.replace(/<td\b[^>]*data-rank-key=["']world["'][^>]*>[\s\S]*?<\/td>/i, cell);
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
    for (const hindi of [false, true]) {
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
        ? " यह 1 मार्च 2026 का अलग वार्षिक स्रोत-स्नैपशॉट है, वर्तमान रियल-टाइम संपत्ति रैंक नहीं।"
        : " The annual valuation date is 1 March 2026, separate from current real-time wealth ranks.";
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
      const languageLink = hindi
        ? '<a class="text-link" href="../' + escapeHtml(profile.slug) + '.html">English</a>'
        : '<a class="text-link" href="./hi/' + escapeHtml(profile.slug) + '.html">हिन्दी</a>';
      html = html.replace(/<a class="text-link" href="\.\/">[\s\S]*?<\/a>/, backLink + languageLink);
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

function ageAtDate(profile, asOfDate) {
  const parseDate = value => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year ||
        date.getUTCMonth() + 1 !== month ||
        date.getUTCDate() !== day) return null;
    return { year, month, day };
  };

  const birth = profile && profile.date_of_birth_status === "verified"
    ? parseDate(profile.date_of_birth) : null;
  const reference = parseDate(asOfDate);
  if (birth && reference) {
    let age = reference.year - birth.year;
    if (reference.month < birth.month ||
        (reference.month === birth.month && reference.day < birth.day)) age -= 1;
    return { value: age >= 0 && age < 125 ? age : "", source: "date_of_birth" };
  }

  const reported = profile && profile.reported_age;
  const reportedAsOf = parseDate(profile && profile.reported_age_as_of);
  if (profile && profile.date_of_birth_status === "age_reported_only" &&
      reportedAsOf && Number.isInteger(reported) && reported >= 0 && reported < 125) {
    return { value: reported, source: "reported_age" };
  }
  return { value: "", source: null };
}

function buildRow(profile, hindi) {
  const sourceRank = Number(profile.rank_global_2026);
  const personalRank = Number.isInteger(profile.rank_global_personal_2026) ? profile.rank_global_personal_2026 : null;
  const valuationDate = profile.global_net_worth_as_of_date || profile.as_of_date || "2026-03-01";
  const ageResult = ageAtDate(profile, valuationDate);
  const age = ageResult.value;
  const ageSource = ageResult.source;
  const rankLabel = hindi ? "विश्व व्यक्तिगत रैंक" : "World Personal Rank";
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
        Chile: "चिली", Canada: "कनाडा", "United Kingdom": "यूनाइटेड किंगडम"
      }[profile.country] || profile.country)
    : profile.country;
  const industry = hindi ? (profile.industry_hi || profile.industry) : profile.industry;
  const displayName = hindi ? (profile.name_hi || profile.name) : profile.name;
  const position = hindi ? (profile.position_hi || profile.position) : profile.position;
  const organisation = profile.organization || (profile.companies || []).join("; ");
  const family = profile.profile_type === "family_wealth_group";
  const roleLine = family
    ? (hindi ? "संयुक्त पारिवारिक संपत्ति · Forbes पारिवारिक स्रोत रैंक #" : "Combined family fortune · Forbes family source rank #") +
      sourceRank + " · " + [position, organisation].filter(Boolean).join(" · ")
    : [position, organisation].filter(Boolean).join(" · ");
  const amount = Number(profile.wealth_estimate_value);
  const formatted = Number.isFinite(amount)
    ? amount.toLocaleString("en-US", { maximumFractionDigits: 2 })
    : String(profile.estimated_net_worth || "").replace(/\s*billion\s*/i, "");
  const valuationLabel = hindi
    ? "मूल्यांकन: " + valuationDate + " · Forbes वार्षिक सूची"
    : "Valuation: " + valuationDate + " · Forbes annual list";
  const familyLabel = family
    ? (hindi ? "संयुक्त पारिवारिक अनुमान; व्यक्तिगत संपत्ति नहीं" : "Combined family estimate; not individual wealth")
    : "";
  const ageText = age === ""
    ? (hindi ? "सार्वजनिक रूप से उपलब्ध नहीं" : "Not publicly disclosed")
    : age + (hindi ? " वर्ष" : " years");
  const ageTitle = ageSource === "date_of_birth"
    ? (family
      ? (hindi ? "इस संयुक्त पारिवारिक प्रोफ़ाइल के नामित प्रमुख व्यक्ति की सार्वजनिक जन्मतिथि से " + valuationDate + " के अनुसार गणना की गई आयु; यह परिवार के सभी सदस्यों की आयु नहीं है।" : "Age calculated from the published date of birth of the principal person named in this family profile as of " + valuationDate + "; it does not describe every family member.")
      : (hindi ? "सार्वजनिक जन्मतिथि से " + valuationDate + " के अनुसार गणना की गई आयु।" : "Age calculated from the published date of birth as of " + valuationDate + "."))
    : ageSource === "reported_age"
      ? (family
        ? (hindi ? "Forbes द्वारा रिपोर्टेड आयु; यह केवल प्रोफ़ाइल में नामित प्रमुख व्यक्ति की आयु है।" : "Forbes-reported age of the principal person named in this family profile; not every family member.")
        : (hindi ? "Forbes की 1 मार्च 2026 वार्षिक सूची में रिपोर्टेड आयु; जन्मतिथि नहीं।" : "Age reported by Forbes in its 1 March 2026 annual list; this is not a verified date of birth."))
      : (hindi ? "आयु सार्वजनिक रूप से उपलब्ध नहीं है।" : "Age is not publicly disclosed.");
  const nameSearch = clean([profile.name, profile.name_hi, position, organisation, industry].filter(Boolean).join(" ")).toLowerCase();
  const worthText = "USD " + formatted + " billion";
  const rankTitle = family
    ? (hindi ? "व्यक्तिगत संपत्ति रैंक उपलब्ध नहीं; Forbes संयुक्त पारिवारिक स्रोत रैंक #" : "Individual personal rank unavailable; Forbes combined-family source rank #") + sourceRank
    : "Forbes World Billionaires 2026 annual personal rank";
  const mobileRanks = {
    world: Number.isInteger(profile.rank_global_personal_2026) && profile.rank_global_personal_2026 > 0 ? profile.rank_global_personal_2026 : null,
    india: Number.isInteger(profile.rank_india_personal_2026) && profile.rank_india_personal_2026 > 0 ? profile.rank_india_personal_2026 : null,
    "madhya-pradesh": Number.isInteger(profile.rank_madhya_pradesh_personal_2026) && profile.rank_madhya_pradesh_personal_2026 > 0 ? profile.rank_madhya_pradesh_personal_2026 : null,
    bhopal: Number.isInteger(profile.rank_bhopal_personal_2026) && profile.rank_bhopal_personal_2026 > 0 ? profile.rank_bhopal_personal_2026 : null
  };
  const mobileLabels = {
    world: hindi ? "विश्व" : "World",
    india: hindi ? "भारत" : "India",
    "madhya-pradesh": hindi ? "मध्य प्रदेश" : "MP",
    bhopal: hindi ? "भोपाल" : "Bhopal"
  };
  const mobileCell = '<td class="rank-cell rank-stack rank-stack-mobile" aria-label="' +
    escapeHtml(hindi ? "चार भौगोलिक व्यक्तिगत रैंक" : "Four geographic personal ranks") +
    '"><div class="rank-stack-grid">' + ["world","india","madhya-pradesh","bhopal"].map(key => {
      const value = mobileRanks[key];
      const label = mobileLabels[key];
      const title = value === null
        ? (hindi ? "सत्यापित व्यक्तिगत रैंक उपलब्ध नहीं" : "No verified personal rank")
        : (hindi ? label + " व्यक्तिगत रैंक · 2026" : label + " Personal Rank · 2026");
      return '<span class="rank-entry" data-rank-key="' + key + '" data-rank-value="' + (value === null ? "" : value) +
        '" title="' + escapeHtml(title) + '" aria-label="' + escapeHtml(label + (value === null ? ": उपलब्ध नहीं" : ": #" + value)) +
        '"><span class="rank-label">' + escapeHtml(label) + '</span><strong class="rank-value' +
        (value === null ? "" : " rank-number") + '">' + (value === null ? "—" : "#" + value) + '</strong></span>';
    }).join("") + '</div></td>';
  const desktopRankCells = ["world","india","madhya-pradesh","bhopal"].map(key => {
    const value = mobileRanks[key];
    const label = key === "world" ? rankLabel : mobileLabels[key] +
      (hindi ? " व्यक्तिगत रैंक" : " Personal Rank");
    const title = value === null
      ? (hindi ? "सत्यापित व्यक्तिगत रैंक उपलब्ध नहीं" : "No verified personal rank")
      : (hindi ? label + " · 2026" : "Reviewed " + label + " · 2026");
    return '<td class="rank-cell' + (value === null ? "" : " rank-number") +
      '" data-rank-key="' + key + '" data-rank-value="' + (value === null ? "" : value) +
      '" title="' + escapeHtml(title) + '" aria-label="' + escapeHtml(label + (value === null ? ": —" : ": #" + value)) +
      '">' + (value === null ? "—" : "#" + value) + '</td>';
  }).join("");
  return [
    '<tr class="ranking-row" data-age="' + escapeHtml(age) + '" data-age-band="' + ageBand(age === "" ? null : age) +
      '" data-name="' + escapeHtml(nameSearch) + '" data-gender="' + escapeHtml(gender) +
      '" data-city="" data-country-key="' + escapeHtml(profile.country) +
      '" data-industry-key="' + escapeHtml(profile.industry) + '" data-currency="USD" data-source-date="' + escapeHtml(valuationDate) + '">',
    mobileCell,
    desktopRankCells,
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

function replaceCandidateSection(html) {
  const start = html.indexOf(START);
  const end = start >= 0 ? html.indexOf(END, start) : -1;
  if (start < 0 || end < 0) return html;
  // The public World page is a strict 50-row list. Annual-source research profiles
  // remain published as separate profile records and in Admin research, not as
  // a second, extra 47-row section beneath the Top 50.
  return html.slice(0, start) + START + "\n" + END + html.slice(end + END.length);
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
          name: hindi ? (profile.name_hi || profile.name) : profile.name,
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

function syncOneWorldPage(relativePath, people, hindi) {
  const file = path.join(ROOT, relativePath);
  let html = fs.readFileSync(file, "utf8");
  const bodyPattern = /<tbody\b[^>]*id=["']ranking-table-body["'][^>]*>([\s\S]*?)<\/tbody>/i;
  const body = html.match(bodyPattern);
  if (!body) throw new Error(relativePath + " is missing ranking-table-body.");
  const existingRows = [...body[1].matchAll(/<tr\b[^>]*class=["'][^"']*\branking-row\b[^"']*["'][^>]*>[\s\S]*?<\/tr>/gi)]
    .map(match => match[0]);
  const slugs = new Set(existingRows.map(slugFromRow).filter(Boolean));
  const peopleBySlug = new Map(people.map(profile => [profile.slug, profile]));
  const additions = people.filter(profile =>
    profile && profile.status === "published" &&
    Number.isInteger(profile.rank_global_2026) &&
    profile.rank_global_2026 >= 1 && profile.rank_global_2026 <= 100 &&
    !slugs.has(profile.slug)
  );
  const rows = [...existingRows, ...additions.map(profile => buildRow(profile, hindi))];
  const seen = new Set();
  const deduped = rows.filter(row => {
    const slug = slugFromRow(row);
    if (!slug || seen.has(slug)) return false;
    seen.add(slug);
    return true;
  }).map(row => {
    const profile = peopleBySlug.get(slugFromRow(row));
    return profile ? syncPersonalRankCell(row, profile, hindi) : row;
  }).filter(row => isWorldPersonalRankEligible(peopleBySlug.get(slugFromRow(row))));
  deduped.sort((a, b) => {
    const rankDiff = rankFromRow(a) - rankFromRow(b);
    if (Number.isFinite(rankDiff) && rankDiff !== 0) return rankDiff;
    if (!Number.isFinite(rankDiff) && Number.isFinite(rankFromRow(a))) return -1;
    if (!Number.isFinite(rankDiff) && Number.isFinite(rankFromRow(b))) return 1;
    return rowName(a).localeCompare(rowName(b), hindi ? "hi" : "en");
  });
  // Keep the published World list at the requested maximum of 50.
  // Tied source ranks may yield more candidates; order deterministically by
  // source rank and name, then show only the first 50 public profile rows.
  const topFiftyRows = deduped.slice(0, 50);
  const nextBody = '<tbody id="ranking-table-body">' + "\n" +
    topFiftyRows.join("\n") + "\n</tbody>";
  html = html.replace(bodyPattern, nextBody);

  const note = hindi
    ? '<p class="ranking-note" data-annual-snapshot-note="true">यह सार्वजनिक विश्व सूची अधिकतम 50 प्रोफ़ाइल दिखाती है। अलग वार्षिक स्रोत-सूची वाले अन्य शोध रिकॉर्ड उनकी व्यक्तिगत प्रोफ़ाइल और Admin research में उपलब्ध रहते हैं; उन्हें वर्तमान व्यक्तिगत संपत्ति रैंक में नहीं मिलाया जाता। परिवार/समूह की संयुक्त संपत्ति को व्यक्तिगत संपत्ति नहीं माना जाता।</p>'
    : '<p class="ranking-note" data-annual-snapshot-note="true">This public World list shows at most 50 profiles. Other annual-source research records remain on their individual profiles and in Admin research; they are not mixed into current personal wealth ranks. Combined family/group wealth is not presented as an individual personal fortune.</p>';
  const notePattern = /<p\b[^>]*data-annual-snapshot-note=["']true["'][^>]*>[\s\S]*?<\/p>/i;
  if (notePattern.test(html)) html = html.replace(notePattern, note);
  else html = html.replace(/(<table class="ranking-table">)/i, note + "$1");

  const statValues = [String(topFiftyRows.length), "50", topFiftyRows.length + "/50"];
  let statIndex = 0;
  html = html.replace(/(<div class="ranking-stat"><strong>)([\s\S]*?)(<\/strong>)/g,
    (full, open, oldValue, close) => statIndex < 3
      ? open + statValues[statIndex++] + close
      : full);
  html = html.replace(/(<span class="section-note" id="ranking-result-count">)[\s\S]*?(<\/span>)/,
    "$1" + topFiftyRows.length + (hindi ? " प्रोफ़ाइलें" : " profiles") + "$2");
  const orderedSlugs = topFiftyRows.map(slugFromRow);
  html = updateItemList(html, orderedSlugs, peopleBySlug, hindi);
  html = replaceCandidateSection(html);
  fs.writeFileSync(file, html);
  return { file: relativePath, existingRows: existingRows.length, newRows: additions.length, finalRows: topFiftyRows.length, annualRows: 0, annualSourceProfilesRetainedInResearch: people.filter(profile => Number.isInteger(profile.forbes_annual_rank_2026)).length };
}

export function syncPublishedProfilePagesAndWorldDirectory(people) {
  const createdProfilePages = ensureProfileShells(people);
  const english = syncOneWorldPage("global-top-100.html", people, false);
  const hindi = syncOneWorldPage("hi/global-top-100.html", people, true);
  return { createdProfilePages, worldPages: [english, hindi] };
}
