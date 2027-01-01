import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const BASE_URL = "https://richlist.pages.dev";
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "billionaires.json"), "utf8"));
const sitemap = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
const profileLoader = fs.readFileSync(path.join(ROOT, "assets", "profile.js"), "utf8");
const profileSchema = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "profile-schema.json"), "utf8"));
assert.ok(profileLoader.includes("/api/intelligence/people?limit=500"), "Profile renderer must load the first-party intelligence API.");
assert.ok(profileLoader.includes("data/billionaires.json"), "Profile renderer must keep a static dataset fallback.");
assert.ok(profileLoader.includes("renderVehicleCollection"), "Every profile must render a dedicated car collection section.");
assert.ok(profileLoader.includes("renderHistoricalTimeline"), "Every profile must render a historical events/career timeline.");
assert.ok(profileLoader.includes("renderInvestigationReportAccess"), "Every profile must link to its gated investigation/research dossier.");
assert.ok(profileLoader.includes("Biography & Biodata"), "Every profile must present the biodata section clearly.");
assert.ok(profileSchema.properties.historical_events, "Profile schema must define historical_events.");
assert.ok(profileSchema.properties.personal_assets.items.properties.asset_type.enum.includes("car"), "Profile asset schema must support cars.");
assert.ok(profileSchema.properties.public_reference_sources, "Profile schema must define the mandatory five-source reference register.");
assert.ok(profileLoader.includes("renderPublicReferenceSources"), "Every profile must render its public reference register.");
assert.ok(profileLoader.includes("profile.global_realtime_snapshot"), "Profiles must render a separately dated Forbes real-time snapshot when available.");
assert.ok(profileLoader.includes("Forbes Real-Time snapshot"), "The real-time snapshot source and time must be visible.");
assert.ok(profileLoader.includes("getUnconfirmedStatusPersonalAssets"),
  "Historical asset reports with unknown current status must be displayed separately, not mislabeled as current or former.");

assert.ok(profileLoader.includes("function createSocialIcon"), "Every profile must have accessible platform icon rendering.");
assert.ok(profileLoader.includes("social-icon-svg"), "Social profile links must use platform icon artwork.");
assert.ok(profileLoader.includes('addSocialProfiles(document.querySelector(".profile-photo-frame"), profile)'),
  "Social profile icons must appear directly beneath each person's portrait.");
assert.ok(profileLoader.includes("social_profiles: local.social_profiles"),
  "Reviewed local social account data must overlay stale API account data.");
const allowedSocialHosts = {
  linkedin: ["linkedin.com"],
  facebook: ["facebook.com"],
  instagram: ["instagram.com"],
  x: ["x.com","twitter.com"],
  twitter: ["x.com","twitter.com"],
  youtube: ["youtube.com","youtu.be"],
  website: []
};
for (const profile of data.filter(person => person && person.status === "published")) {
  for (const social of Array.isArray(profile.social_profiles) ? profile.social_profiles : []) {
    assert.ok(allowedSocialHosts[social.platform], "Unsupported social platform on " + profile.slug + ": " + social.platform);
    const url = new URL(social.url);
    assert.equal(url.protocol, "https:", "Social profile must use HTTPS: " + profile.slug);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const allowedHosts = allowedSocialHosts[social.platform];
    assert.ok(!allowedHosts.length || allowedHosts.some(domain => host === domain || host.endsWith("." + domain)),
      "Social profile URL host does not match its declared platform: " + profile.slug + " / " + social.platform);
    const source = (profile.public_reference_sources || []).find(item => item.platform === social.platform);
    assert.ok(source && source.url === social.url,
      "Every clickable social profile must match its reviewed public-source register: " + profile.slug + " / " + social.platform);
    assert.equal(source.status, social.official === true ? "verified" : "reported",
      "Social account status must be transparently labelled as official or reported: " + profile.slug + " / " + social.platform);
    if (social.platform_verified === true) {
      assert.ok(social.verification_checked_at && social.evidence_url,
        "Platform-verified accounts need dated evidence: " + profile.slug + " / " + social.platform);
    }
  }
}
const published = data.filter(profile => profile && profile.status === "published");
const bySlug = new Map();

for (const profile of published) {
  assert.ok(profile.slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(profile.slug), "Published profile needs a valid stable slug.");
  const requiredReferences = ["wikipedia","facebook","instagram","google_knowledge_panel","official_website"];
  const optionalReferences = ["linkedin","x","youtube"];
  assert.ok(Array.isArray(profile.public_reference_sources), "Published profile needs five public reference records: " + profile.slug);
  const referenceCounts = new Map();
  for (const reference of profile.public_reference_sources) {
    referenceCounts.set(reference.platform, (referenceCounts.get(reference.platform) || 0) + 1);
  }
  for (const platform of requiredReferences) {
    assert.equal(referenceCounts.get(platform), 1, "Published profile must contain exactly one entry for mandatory source " + platform + ": " + profile.slug);
  }
  for (const platform of optionalReferences) {
    assert.ok((referenceCounts.get(platform) || 0) <= 1, "Published profile may have at most one optional " + platform + " identity reference: " + profile.slug);
  }
  for (const reference of profile.public_reference_sources) {
    assert.ok(requiredReferences.includes(reference.platform) || optionalReferences.includes(reference.platform),
      "Unsupported public-reference platform: " + profile.slug + " / " + reference.platform);
    assert.ok(["verified","reported","not_found","not_verified","research_pending"].includes(reference.status), "Invalid reference status on " + profile.slug + " / " + reference.platform);
    if (reference.status === "research_pending") assert.ok(!reference.url && !reference.reviewed_at, "Pending reference must not invent a URL or review date: " + profile.slug + " / " + reference.platform);
    if (reference.status === "verified" || reference.status === "reported" || reference.status === "not_found" || reference.status === "not_verified") {
      assert.ok(reference.reviewed_at, "Completed reference checks need a review date: " + profile.slug + " / " + reference.platform);
    }
    if (reference.url) assert.ok(/^https:\/\//i.test(reference.url), "Reference URL must use HTTPS: " + profile.slug + " / " + reference.platform);
    if (reference.evidence_url) assert.ok(/^https:\/\//i.test(reference.evidence_url), "Reference evidence URL must use HTTPS: " + profile.slug + " / " + reference.platform);
  }
  assert.ok(profile.name && Array.isArray(profile.sources) && profile.sources.length > 0, "Published profile needs a name and source evidence: " + profile.slug);
  assert.ok(!bySlug.has(profile.slug), "Duplicate published profile slug: " + profile.slug);
  bySlug.set(profile.slug, profile);

  for (const localePath of [profile.slug + ".html", path.join("hi", profile.slug + ".html")]) {
    const absolute = path.join(ROOT, localePath);
    assert.ok(fs.existsSync(absolute), "Missing published profile page: " + localePath);
    const html = fs.readFileSync(absolute, "utf8");
    assert.ok(html.includes('data-profile-slug="' + profile.slug + '"'), "Profile page slug does not match its data record: " + localePath);

    assert.ok(/<section\b(?=[^>]*id=["']profile-sources["'])[^>]*>[\s\S]*?<ol\b[^>]*class=["']source-list["']/i.test(html),
      localePath + " must render the public sources in a dedicated section and list.");
    assert.ok(!/<div\b[^>]*id=["']profile-sources["']/i.test(html),
      localePath + " must not retain the old empty profile-sources div placeholder.");
    assert.equal((html.match(/id=["']profile-sources["']/gi) || []).length, 1,
      localePath + " must contain exactly one profile-sources ID.");
    const isPreRendered = html.includes('data-prerendered="true"');
    if (!isPreRendered) {
      assert.ok(html.includes('id="profile-name"') && html.includes('id="profile-content"'),
        "Dynamic profile page is missing its profile content container: " + localePath);
      assert.ok(html.includes("assets/profile.js"),
        "Dynamic profile page has no first-party profile renderer: " + localePath);
    }
    assert.ok(/<meta name="robots" content="index,follow">/i.test(html),
      "Published profile must be indexable: " + localePath);
    assert.doesNotMatch(html, /Loading source-reviewed profile|स्रोत-समीक्षित प्रोफ़ाइल लोड हो रही है/u,
      localePath + " must not expose a stale loading banner over a fully prerendered profile.");

    const decodedProfileHtml = html.replace(/&amp;/g, "&");
    assert.ok((profile.sources || []).every(source => decodedProfileHtml.includes(source.url)),
      localePath + " must expose every researched source link in static HTML.");
    assert.ok((profile.public_reference_sources || []).filter(source => source.url)
      .every(source => decodedProfileHtml.includes(source.url)),
      localePath + " must expose every researched public-reference link in static HTML.");
    if ((profile.social_profiles || []).length) {
      assert.ok(decodedProfileHtml.includes("social-profile-link"),
        localePath + " must render clickable social profile icons in static HTML.");
      assert.ok((profile.social_profiles || []).every(account => decodedProfileHtml.includes(account.url)),
        localePath + " must expose every researched social profile URL in static HTML.");
    }
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/i);
    const expectedUrl = BASE_URL + (localePath.startsWith("hi" + path.sep) ? "/hi/" : "/") + profile.slug;
    assert.ok(canonical && canonical[1] === expectedUrl, "Profile canonical URL mismatch: " + localePath);

    assert.match(String(profile.reviewed_at || ""), /^\d{4}-\d{2}-\d{2}$/,
      "Every published profile must have a real editorial review date: " + profile.slug);
    const reviewedLabel = localePath.startsWith("hi" + path.sep)
      ? "समीक्षित " + profile.reviewed_at
      : "Reviewed " + profile.reviewed_at;
    assert.ok(html.includes(reviewedLabel),
      localePath + " must visibly distinguish the editorial review date.");
    const webpageSchema = [...html.matchAll(/<script\b(?=[^>]*data-seo-webpage=["']true["'])[^>]*>([\s\S]*?)<\/script>/gi)]
      .map(match => JSON.parse(match[1]))
      .find(schema => schema.url === expectedUrl);
    assert.ok(webpageSchema, localePath + " must expose its WebPage structured data.");
    assert.equal(webpageSchema.dateModified, profile.reviewed_at,
      localePath + " WebPage dateModified must match the profile's editorial review date.");

    const sitemapLoc = "<loc>" + expectedUrl + "</loc>";
    const sitemapLocIndex = sitemap.indexOf(sitemapLoc);
    assert.ok(sitemapLocIndex >= 0, localePath + " must have a sitemap URL entry.");
    const sitemapEntryStart = sitemap.lastIndexOf("<url>", sitemapLocIndex);
    const sitemapEntryEnd = sitemap.indexOf("</url>", sitemapLocIndex);
    const sitemapEntry = sitemap.slice(sitemapEntryStart, sitemapEntryEnd);
    assert.ok(sitemapEntry.includes("<lastmod>" + profile.reviewed_at + "</lastmod>"),
      localePath + " sitemap lastmod must match the editorial review date, not the build date.");

    const hasComparisonLink = html.includes("data-profile-comparison-link");
    if (profile.directory_classification === "public_business_leader" || profile.compare_eligible === false) {
      assert.ok(!hasComparisonLink, "A profile without an individual comparison basis must not offer a personal wealth comparison: " + localePath);
      if (profile.directory_classification === "public_business_leader") {
        assert.ok(html.includes(localePath.startsWith("hi" + path.sep)
          ? "व्यक्तिगत संपत्ति की तुलना उपलब्ध नहीं"
          : "Personal wealth comparison unavailable"),
          "An unranked leader page must explain why comparison is unavailable: " + localePath);
      }
      if (profile.profile_type === "family_wealth_group") {
        assert.ok(profile.wealth_scope && /family|joint|combined/i.test(profile.wealth_scope),
          "A family profile must record its combined/joint wealth scope in the dataset: " + localePath);
        assert.ok(html.includes('id="profile-wealth-scope"') && profileLoader.includes("profile.wealth_scope"),
          "Family wealth scope must be rendered in the profile wealth panel: " + localePath);
      }
    } else {
      assert.ok(hasComparisonLink, "Every individually comparable profile must link directly to the free comparison tool: " + localePath);
      assert.ok(html.includes('href="./compare.html?profile=' + profile.slug + '"'),
        "Profile comparison link must preselect the correct person: " + localePath);
      assert.ok(html.includes(localePath.startsWith("hi" + path.sep)
        ? "अपनी संपत्ति की तुलना करें"
        : "Compare your net worth"),
        "Profile comparison CTA must be localized: " + localePath);
    }

  }

  assert.ok(sitemap.includes("<loc>" + BASE_URL + "/" + profile.slug + "</loc>"), "English profile missing from sitemap: " + profile.slug);
  assert.ok(sitemap.includes("<loc>" + BASE_URL + "/hi/" + profile.slug + "</loc>"), "Hindi profile missing from sitemap: " + profile.slug);
}

const hasDatedIndividualWealth = profile => {
  if (!profile || profile.compare_eligible === false) return false;
  const scope = String(profile.wealth_scope || "").toLowerCase();
  if (/family|group|joint|combined/.test(scope)) return false;
  if (!String(profile.estimated_net_worth || "").trim() ||
      !/^\\d{4}-\\d{2}-\\d{2}$/.test(String(profile.as_of_date || ""))) return false;
  return Array.isArray(profile.sources) && profile.sources.some(source => {
    try { return new URL(source?.url || "").protocol === "https:"; }
    catch { return false; }
  });
};

const directories = [
  { file: "global-top-100.html", label: "World", rank: profile => profile.rank_global_personal_2026 },
  { file: "india-top-100.html", label: "India", rank: profile => profile.rank_india_personal_2026 },
  { file: "madhya-pradesh-top-100.html", label: "Madhya Pradesh", rank: profile => profile.rank_madhya_pradesh_personal_2026 },
  { file: "bhopal-top-100.html", label: "Bhopal", rank: profile => profile.rank_bhopal_personal_2026 }
];
const hindiDirectories = directories.map(directory => ({ ...directory, file: "hi/" + directory.file }));

const coverage = {};
for (const directory of [...directories, ...hindiDirectories]) {
  const filePath = path.join(ROOT, directory.file);
  assert.ok(fs.existsSync(filePath), "Missing ranking directory: " + directory.file);
  const html = fs.readFileSync(filePath, "utf8");
  const rows = [...html.matchAll(/<tr\b[^>]*class="ranking-row"[^>]*>[\s\S]*?<\/tr>/gi)];
  const actual = rows.map(match => {
    const href = match[0].match(/class="person-link"[^>]*href="\.\/([^"#?]+)"/i);
    assert.ok(href, "Ranking row has no profile link in " + directory.file);
    const slug = decodeURIComponent(href[1]).replace(/\.html?$/i, "");
    assert.ok(bySlug.has(slug), "Ranking row links to an unpublished/missing profile: " + directory.label + " / " + slug);
    return slug;
  });
  assert.equal(new Set(actual).size, actual.length, "Duplicate person/profile rows in " + directory.label + " directory.");

  const expected = published
    .filter(profile => Number.isInteger(directory.rank(profile)) &&
      directory.rank(profile) >= 1 && directory.rank(profile) <= 100 &&
      hasDatedIndividualWealth(profile))
    .sort((a, b) => directory.rank(a) - directory.rank(b))
    .slice(0, 50)
    .map(profile => profile.slug);
  assert.equal(actual.length, expected.length, directory.label + " directory row count does not match reviewed Top 100 data.");
  assert.deepEqual([...actual].sort(), [...expected].sort(), directory.label + " directory does not match the reviewed Top 100 profile set.");

  const genderSelect = html.match(/<select id="ranking-gender"[^>]*>[\s\S]*?<\/select>/i);
  assert.ok(genderSelect, "Directory must expose a gender filter: " + directory.file);
  for (const value of ["Male", "Female", "Not publicly disclosed"]) {
    assert.ok(genderSelect[0].includes('value="' + value + '"'),
      "Directory gender filter must preserve the " + value + " data value: " + directory.file);
  }

  const itemListBlock = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
  assert.ok(itemListBlock, "Directory is missing its structured ItemList: " + directory.file);
  const itemList = JSON.parse(itemListBlock[1]);
  assert.equal(itemList.numberOfItems, actual.length, "Structured ItemList count is stale in " + directory.file);
  assert.equal(itemList.itemListElement.length, actual.length, "Structured ItemList entries are stale in " + directory.file);
  assert.deepEqual(itemList.itemListElement.map(item => item.url.split("/").pop().replace(/\.html?$/i, "")), actual,
    "Structured ItemList order must match visible ranked rows in " + directory.file);
  assert.deepEqual(itemList.itemListElement.map(item => item.position), actual.map((_, index) => index + 1),
    "Structured ItemList positions must follow visible row order in " + directory.file);

  const coverageMatch = html.match(/(\d+)\s*\/\s*100/);
  assert.ok(coverageMatch, "Directory does not visibly disclose source-reviewed coverage: " + directory.file);
  assert.equal(Number(coverageMatch[1]), actual.length, "Visible coverage counter is stale in " + directory.file);
  coverage[directory.label] = actual.length + "/100";
}



const membershipHtml = fs.readFileSync(path.join(ROOT, "membership.html"), "utf8");
assert.ok(membershipHtml.includes("CURRENT PUBLISHED PROFILE COVERAGE · " + published.length + " UNIQUE PROFILES"),
  "Premium page must report the current published profile total.");
for (const label of ["World", "India", "Madhya Pradesh", "Bhopal"]) {
  assert.ok(membershipHtml.includes("<strong>" + label + ":</strong> " + coverage[label]),
    "Premium page coverage for " + label + " must match the reviewed ranking directory.");
}
assert.ok(membershipHtml.includes("Regional directory counts overlap"),
  "Premium page must explain that geographic directory coverage overlaps.");


const unrankedLocalLeaders = published.filter(profile => profile.directory_classification === "public_business_leader");
assert.equal(unrankedLocalLeaders.length, 8, "The supplemental local business-leader directory must contain eight researched profiles.");
for (const profile of unrankedLocalLeaders) {
  assert.equal(profile.compare_eligible, false, "A profile without an individual wealth estimate must not enable a misleading wealth comparison: " + profile.slug);
  assert.ok(!profile.estimated_net_worth && !profile.wealth_estimate_value, "Unranked business leaders must not receive an invented net-worth estimate: " + profile.slug);
  assert.ok(!Number.isInteger(profile.rank_global_2026) && !Number.isInteger(profile.rank_india_2026), "Unranked business leaders must not receive global or India wealth ranks: " + profile.slug);
  assert.ok(!profile.regional_rankings || (!Number.isInteger(profile.regional_rankings.madhya_pradesh_2026) && !Number.isInteger(profile.regional_rankings.bhopal_2026)), "Unranked business leaders must not receive regional wealth ranks: " + profile.slug);
  assert.ok(profile.city && profile.state === "Madhya Pradesh", "Unranked leader needs a cited Madhya Pradesh business base: " + profile.slug);
}
const regionalUnrankedGroups = [
  { file:"madhya-pradesh-top-100.html", slugs:["sanjeev-agrawal","govind-goyal","pradeep-karambelkar","suresh-singh-bhadoria","govind-agrawal","arti-agrawal","siddharth-sethi","tapan-agarwal"] },
  { file:"hi/madhya-pradesh-top-100.html", slugs:["sanjeev-agrawal","govind-goyal","pradeep-karambelkar","suresh-singh-bhadoria","govind-agrawal","arti-agrawal","siddharth-sethi","tapan-agarwal"] },
  { file:"bhopal-top-100.html", slugs:["sanjeev-agrawal","govind-goyal","pradeep-karambelkar"] },
  { file:"hi/bhopal-top-100.html", slugs:["sanjeev-agrawal","govind-goyal","pradeep-karambelkar"] }
];
for (const group of regionalUnrankedGroups) {
  const html = fs.readFileSync(path.join(ROOT,group.file),"utf8");
  assert.ok(html.includes('id="additional-local-business-leaders"'), "Regional page must clearly separate supplemental local business leaders: " + group.file);
  for (const slug of group.slugs) {
    assert.ok(html.includes('data-regional-unranked-profile="' + slug + '"'), "Missing unranked local profile card: " + group.file + " / " + slug);
    assert.ok(html.includes(slug + (group.file.startsWith("hi/") ? ".html" : "")), "Supplemental card must link to its published profile: " + group.file + " / " + slug);
  }
  const sectionStart = html.indexOf('id="additional-local-business-leaders"');
  const sectionEnd = html.indexOf("</section>", sectionStart);
  const section = html.slice(sectionStart, sectionEnd + 10);
  assert.ok(section.includes(group.file.startsWith("hi/") ? "सार्वजनिक रूप से उपलब्ध नहीं" : "Not publicly disclosed"), "Unranked cards must disclose unavailable personal wealth: " + group.file);
  assert.doesNotMatch(section, /class="ranking-row"/, "Unranked profiles must remain outside wealth-ranked table rows: " + group.file);
}
assert.ok(JSON.parse(fs.readFileSync(path.join(ROOT,"data","profile-schema.json"),"utf8")).properties.directory_classification,
  "Profile schema must define the ranked/unranked directory classification.");

const companyRecords = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "companies.json"), "utf8"));
assert.ok(companyRecords.every(company => company && company.name &&
  Array.isArray(company.connections) && company.connections.length > 0 &&
  Array.isArray(company.sources) && company.sources.length > 0),
  "Every Premium company record must include at least one profile connection and source.");
assert.ok(membershipHtml.includes("Company and ownership intelligence — implemented for " +
  companyRecords.length + " source-linked company records; member release is gated"),
  "Premium company-intelligence coverage must match the source-linked company dataset.");
assert.ok(membershipHtml.includes("17 individual dossiers and " + companyRecords.length +
  " source-linked company records."),
  "Premium prepared-content summary must match company dataset coverage.");

assert.ok(membershipHtml.includes("Historical CSV technical analysis remains locked until secure registration and paid member access are enabled."),
  "Historical CSV analysis must be gated by account and Premium access, not a live-data licence.");
assert.ok(membershipHtml.includes("Member-supplied historical data is processed locally in the browser; RICHLIST does not provide a live market-data feed."),
  "Premium copy must distinguish member-supplied CSV analysis from a live market-data service.");
assert.ok(membershipHtml.includes("Once checkout launches, Razorpay will show the authorisation and recurring payment terms before confirmation."),
  "Billing terms must be clearly labelled as future launch behaviour.");
assert.ok(membershipHtml.includes("After account and subscription launch, cancellation will be available through account settings."),
  "Cancellation must not be described as available while accounts are disabled.");
assert.ok(!membershipHtml.includes("lawful market-data licence"),
  "Premium page must not incorrectly imply the user-supplied CSV feature requires a live market-data licence.");

const indiaProfilesWithBilingualShell = [
  "radhakishan-damani-family",
  "bajaj-family",
  "uday-kotak",
  "murali-divi-family",
  "kushal-pal-singh",
  "madhukar-parekh-family",
  "jamshyd-godrej-smita-godrej-crishna",
  "ravi-jaipuria",
  "shapoor-mistry-family",
  "pankaj-patel"
];
for (const slug of indiaProfilesWithBilingualShell) {
  const english = fs.readFileSync(path.join(ROOT, slug + ".html"), "utf8");
  const hindi = fs.readFileSync(path.join(ROOT, "hi", slug + ".html"), "utf8");
  for (const [relative, html] of [[slug + ".html", english], ["hi/" + slug + ".html", hindi]]) {
    assert.match(html, /<header\b[\s\S]*?<\/header>/i, relative + " must preserve the site header.");
    assert.match(html, /<footer\b[\s\S]*?<\/footer>/i, relative + " must preserve the site footer.");
    assert.match(html, /data-prerendered="true"/, relative + " must expose pre-rendered content.");
  }
  assert.ok(english.includes('href="./hi/' + slug + '.html"'), slug + " English page must link to its Hindi counterpart.");
  assert.ok(hindi.includes('href="../' + slug + '"'), slug + " Hindi page must link to its English counterpart.");
}


const worldProfilesWithBilingualShell=[
 "german-larrea-mota-velasco-family","jacqueline-mars","john-mars","lukas-walton",
 "andreas-von-bechtolsheim-family","mark-mateschitz","thomas-frist-jr-family","eduardo-saverin","he-xiangjian-family","ma-huateng"
];
for(const slug of worldProfilesWithBilingualShell){
 const english=fs.readFileSync(path.join(ROOT,slug+".html"),"utf8");
 const hindi=fs.readFileSync(path.join(ROOT,"hi",slug+".html"),"utf8");
 for(const [relative,html] of [[slug+".html",english],["hi/"+slug+".html",hindi]]){
  assert.match(html,/<header\b[\s\S]*?<\/header>/i,relative+" must preserve site header.");
  assert.match(html,/<footer\b[\s\S]*?<\/footer>/i,relative+" must preserve site footer.");
  assert.match(html,/data-prerendered="true"/,relative+" must be pre-rendered.");
 }
 assert.ok(english.includes('href="./hi/'+slug+'.html"'),slug+" English page must link to Hindi counterpart.");
 assert.ok(hindi.includes('href="../'+slug+'"'),slug+" Hindi page must link to English counterpart.");
}

const hindiRankingPages = [
  "hi/global-top-100.html",
  "hi/india-top-100.html",
  "hi/madhya-pradesh-top-100.html",
  "hi/bhopal-top-100.html"
];
for (const relative of hindiRankingPages) {
  const html = fs.readFileSync(path.join(ROOT, relative), "utf8");
  assert.match(html, /<html lang="hi-IN">/, relative + " must declare Hindi locale.");
  assert.match(html, /<option value="Male">पुरुष<\/option>/, relative + " must localize Male without changing the filter value.");
  assert.match(html, /<option value="Female">महिला<\/option>/, relative + " must localize Female without changing the filter value.");
  assert.match(html, /<option value="Not publicly disclosed">सार्वजनिक रूप से उपलब्ध नहीं<\/option>/,
    relative + " must localize undisclosed gender without changing the filter value.");
  assert.doesNotMatch(html, /<td>(?:Male|Female|Not publicly disclosed)<\/td>/,
    relative + " must not expose English gender values in rendered ranking rows.");
  assert.match(html, /<div class="eyebrow" data-snapshot-eyebrow>स्रोत और तारीख सहित संपत्ति चार्ट<\/div>/,
    relative + " must localize the wealth chart label.");
}
const hindiCompare = fs.readFileSync(path.join(ROOT, "hi", "compare.html"), "utf8");
assert.match(hindiCompare, /<option value="Male">पुरुष<\/option>/);
assert.match(hindiCompare, /<option value="Female">महिला<\/option>/);
const hindiRankingScript = fs.readFileSync(path.join(ROOT, "assets", "ranking-directory.js"), "utf8");
assert.ok(hindiRankingScript.includes("genderLabels[profile.gender]"), "Hindi ranking must localize gender values using the original filter keys.");
assert.ok(hindiRankingScript.includes("profile.position_hi"), "Hindi ranking must use reviewed Hindi role labels where available.");
assert.ok(hindiRankingScript.includes("profile.industry_hi"), "Hindi ranking must use reviewed Hindi industry labels where available.");

for (const file of ["compare.html", "hi/compare.html"]) {
  const html = fs.readFileSync(path.join(ROOT, file), "utf8");
  const genderSelect = html.match(/<select id="comparison-gender"[^>]*>[\s\S]*?<\/select>/i);
  assert.ok(genderSelect, "Comparison page must include its gender filter: " + file);
  for (const value of ["Male", "Female", "Not publicly disclosed"]) {
    assert.ok(genderSelect[0].includes('value="' + value + '"'),
      "Comparison gender filter must preserve the " + value + " data value: " + file);
  }
}
console.log("RICHLIST profile-page and directory consistency checks passed.");
console.log(JSON.stringify({ publishedProfiles: published.length, bilingualPages: published.length * 2, coverage }, null, 2));


const personalProfileScript = fs.readFileSync(new URL("../assets/profile.js", import.meta.url), "utf8");
assert.ok(personalProfileScript.includes("profile.rank_global_personal_2026"), "Profile pages must use the personal World rank.");
assert.ok(personalProfileScript.includes("profile.rank_india_personal_2026"), "Profile pages must use the personal India rank.");
assert.ok(personalProfileScript.includes("profile.rank_madhya_pradesh_personal_2026"), "Profile pages must use the personal MP rank.");
assert.ok(personalProfileScript.includes("profile.rank_bhopal_personal_2026"), "Profile pages must use the personal Bhopal rank.");
assert.ok(personalProfileScript.includes("profile.source_rankings?.world") &&
  personalProfileScript.includes("profile.source_rankings?.india") &&
  personalProfileScript.includes("SOURCE RANK"),
  "Profile pages must show publisher-specific source ranks separately from personal wealth ranks.");
assert.ok(personalProfileScript.includes("not the company's share-price return"), "Profile wealth movement must be person-level, not a company share-price change.");

const bloombergProfileSources = {
  "gautam-adani": "https://www.bloomberg.com/billionaires/profiles/gautam-s-adani/",
  "mukesh-ambani": "https://www.bloomberg.com/billionaires/profiles/mukesh-d-ambani/",
  "lakshmi-mittal": "https://www.bloomberg.com/billionaires/profiles/lakshmi-n-mittal/",
  "shiv-nadar": "https://www.bloomberg.com/billionaires/profiles/shiv-nadar/",
  "savitri-jindal": "https://www.bloomberg.com/billionaires/profiles/savitri-d-jindal/",
  "shapoor-mistry-family": "https://www.bloomberg.com/billionaires/profiles/shapoor-p-mistry/",
  "sunil-bharti-mittal": "https://www.bloomberg.com/billionaires/profiles/sunil-b-mittal/",
  "dilip-shanghvi": "https://www.bloomberg.com/billionaires/profiles/dilip-s-shanghvi/",
  "kumar-mangalam-birla": "https://www.bloomberg.com/billionaires/profiles/kumar-m-birla/",
  "uday-kotak": "https://www.bloomberg.com/billionaires/profiles/uday-s-kotak/",
  "cyrus-poonawalla": "https://www.bloomberg.com/billionaires/profiles/cyrus-s-poonawalla/",
  "nusli-wadia": "https://www.bloomberg.com/billionaires/profiles/nusli-n-wadia/",
  "radhakishan-damani-family": "https://www.bloomberg.com/billionaires/profiles/radhakishan-damani/"
};
for (const [slug, url] of Object.entries(bloombergProfileSources)) {
  const profile = data.find(person => person.slug === slug);
  assert.ok(profile, "Bloomberg source mapping must target an existing profile: " + slug);
  const source = (profile.sources || []).find(item => item.publisher === "Bloomberg" && item.url === url);
  assert.ok(source, "Profile must link its verified Bloomberg external profile: " + slug);
  assert.equal(source.accessed_date, "2026-12-30",
    "Bloomberg source link must carry its actual access date: " + slug);
  assert.match(source.title || "", /^Bloomberg Billionaires Index (?:individual )?profile/,
    "Bloomberg links must be labelled as external source references, not copied ranking fields: " + slug);
}


assert.ok(profileSchema.properties.third_party_wealth_estimates,
  "Profile schema must define independently dated third-party wealth estimates.");
assert.ok(profileLoader.includes("profile.third_party_wealth_estimates"),
  "Profile renderer must display separate publisher estimates.");
assert.ok(profileLoader.includes("profile-independent-estimates"),
  "Independent estimates must have a distinct comparison section.");
const currentForbesSnapshots = data.filter(person =>
  person.global_realtime_snapshot?.as_of_date === "2026-12-30" &&
  person.global_realtime_snapshot?.as_of_time === "00:50 EST");
assert.equal(currentForbesSnapshots.length, 20,
  "The 20 displayed Forbes Real-Time profiles must use the dated 30 December snapshot.");
assert.ok(currentForbesSnapshots.every(person =>
  person.global_realtime_snapshot.as_of_time_ist === "11:20 IST" &&
  person.sources?.some(source => source.publisher === "Forbes" &&
    source.published_date === "2026-12-30" &&
    source.url === "https://tollbit.forbes.com/real-time-billionaires")),
  "Each current Forbes snapshot must include its matching source URL and IST time.");
const hurunEstimates = {
  "elon-musk": 792,
  "jeff-bezos": 300,
  "larry-page": 271,
  "jensen-huang": 172,
  "mark-zuckerberg": 234,
  "bill-gates": 115,
  "mukesh-ambani": 109,
  "gautam-adani": 83,
  "cyrus-poonawalla": 33,
  "bernard-arnault-family": 178
};
for (const [slug, expectedValue] of Object.entries(hurunEstimates)) {
  const profile = data.find(person => person.slug === slug);
  assert.ok(profile, "Hurun estimate must target a published profile: " + slug);
  const estimate = (profile.third_party_wealth_estimates || []).find(item =>
    item.publisher === "Hurun Research Institute" &&
    item.list_name === "Hurun Global Rich List 2026");
  assert.ok(estimate, "Profile must have a separately stored Hurun estimate: " + slug);
  assert.equal(estimate.estimate_usd_billion, expectedValue, "Hurun estimate must match the source: " + slug);
  assert.equal(estimate.valuation_date, "2026-01-15", "Hurun valuation date must be explicit: " + slug);
  assert.equal(estimate.published_date, "2026-03-05", "Hurun publication date must be explicit: " + slug);
  assert.ok(estimate.source_url.startsWith("https://"), "Hurun estimate must have an HTTPS source: " + slug);
  assert.ok((profile.sources || []).some(source =>
    source.publisher === "Hurun Research Institute" &&
    source.source_type === "third_party_wealth_estimate" &&
    source.url === estimate.source_url),
    "Hurun estimate must also appear in the profile source register: " + slug);
  for (const relative of [slug + ".html", "hi/" + slug + ".html"]) {
    const html = fs.readFileSync(path.join(ROOT, relative), "utf8");
    assert.match(html, /id="profile-independent-estimates"/,
      relative + " must pre-render independent wealth estimates for search engines.");
    assert.ok(html.includes("Hurun Global Rich List 2026"),
      relative + " must identify the exact Hurun list.");
    assert.ok(html.includes(String(expectedValue) + " billion"),
      relative + " must render the sourced Hurun estimate.");
  }
}
const arnaultHurun = data.find(person => person.slug === "bernard-arnault-family")
  .third_party_wealth_estimates.find(item => item.publisher === "Hurun Research Institute");
assert.match(arnaultHurun.wealth_scope, /family-linked|scope is not identical/i,
  "The Hurun estimate on a family-linked RICHLIST profile must retain the scope caveat.");

// Third-party publisher citations may remain in profile evidence, but there must be no publisher-branded promotional gateway.
const expectedBloombergSlugs = [
  "gautam-adani",
  "mukesh-ambani",
  "savitri-jindal",
  "lakshmi-mittal",
  "sunil-bharti-mittal",
  "cyrus-poonawalla",
  "shiv-nadar",
  "dilip-shanghvi",
  "kumar-mangalam-birla",
  "radhakishan-damani-family",
  "uday-kotak",
  "shapoor-mistry-family",
  "nusli-wadia"
];
assert.equal(new Set(expectedBloombergSlugs).size, 13,
  "Existing publisher citations must remain unique by RICHLIST profile.");
const publisherCitationOwners = [];
for (const slug of expectedBloombergSlugs) {
  const person = data.find(profile => profile.slug === slug);
  assert.ok(person, "Publisher citation must point to an existing RICHLIST profile: " + slug);
  const matches = (person.sources || []).filter(source =>
    source.publisher === "Bloomberg" &&
    /^https:\/\/www\.bloomberg\.com\/billionaires\/profiles\//.test(source.url || ""));
  assert.equal(matches.length, 1,
    "Each independently researched profile must retain exactly one neutral source citation: " + slug);
  publisherCitationOwners.push({ slug, url: matches[0].url });
}
assert.equal(new Set(publisherCitationOwners.map(item => item.url)).size, publisherCitationOwners.length,
  "A third-party profile citation must not map to multiple RICHLIST people.");
assert.ok(!fs.existsSync(path.join(ROOT, "bloomberg-index.html")),
  "Third-party promotional source landing page must be removed.");
assert.ok(!fs.existsSync(path.join(ROOT, "hi", "bloomberg-index.html")),
  "Hindi third-party promotional source landing page must be removed.");
for (const relativePath of ["index.html", "hi/index.html", "global-top-100.html", "hi/global-top-100.html"]) {
  const html = fs.readFileSync(path.join(ROOT, relativePath), "utf8");
  assert.doesNotMatch(html, /bloomberg-index\.html|bloomberg-publisher-panel|https:\/\/www\.bloomberg\.com\/billionaires\//i,
    relativePath + " must not promote a third-party publisher or its index page.");
}

const kiranProfile = data.find(person => person.slug === "kiran-mazumdar-shaw");
assert.ok(kiranProfile?.education?.some(item =>
  /Keck Graduate Institute/i.test(item.institution || "") &&
  /Honorary Doctor of Philosophy/i.test(item.qualification || "") &&
  item.year === "2026" && /^https:\/\//i.test(item.source_url || "")),
  "Kiran Mazumdar-Shaw's 2026 KGI honorary doctorate must remain source-backed.");
function getStaticProfileElement(html, id) {
  const index = html.indexOf('id="' + id + '"');
  if (index < 0) return "";
  const sectionStart = html.lastIndexOf("<section", index);
  const divStart = html.lastIndexOf("<div", index);
  const start = Math.max(sectionStart, divStart);
  if (start < 0) return "";
  const tag = html.startsWith("<section", start) ? "section" : "div";
  const openingEnd = html.indexOf(">", index);
  const closing = html.indexOf("</" + tag + ">", openingEnd);
  return closing < 0 ? "" : html.slice(start, closing + tag.length + 3);
}


const joyProfile = data.find(person => person.slug === "joy-alukkas");
assert.ok(joyProfile?.historical_events?.some(event =>
  event.date === "2026-11-12" && /100 crore/i.test(event.title || "") &&
  /Group charitable allocation, not a personal net-worth figure/i.test(event.description || "") &&
  (event.sources || []).some(source => /302937521/.test(source.url || ""))),
  "Joy Alukkas's dated Joyalukkas Group philanthropy announcement must remain a dated, sourced event.");
const gautamRecordForProfile = published.find(profile => profile.slug === "gautam-adani");
assert.equal(gautamRecordForProfile.source_rankings.india.rank, 1);
assert.equal(gautamRecordForProfile.source_rankings.world.rank, 27);
assert.equal(gautamRecordForProfile.compare_eligible, false);
for (const localePath of ["gautam-adani.html","hi/gautam-adani.html"]) {
  const html = fs.readFileSync(path.join(ROOT, localePath), "utf8");
  assert.ok(html.includes("RANK #1*") || html.includes("रैंक #1*"), localePath + " must label the India family-list source rank.");
  assert.ok(html.includes("RANK #27") || html.includes("रैंक #27"), localePath + " must include the distinct World source rank.");
}
for (const [slug,expectedName,expectedWealth,expectedRank] of [
  ["mangal-prabhat-lodha","Mangal Prabhat Lodha","USD 6.5 billion","INDIA RANK #39"],
  ["anil-agarwal","Anil Agarwal","USD 6.4 billion","INDIA RANK #41"]
]) {
  const profile = data.find(person => person.slug === slug);
  assert.ok(profile?.status === "published", slug + " must remain published.");
  assert.equal(profile.estimated_net_worth, expectedWealth.replace(/^USD /,""),
    slug + " static profile must preserve the source-backed wealth estimate.");
  assert.equal(profile.rank_india_2026, Number(expectedRank.match(/#(\d+)/)?.[1]),
    slug + " static profile must preserve its India rank.");
  for (const relative of [slug + ".html", path.join("hi", slug + ".html")]) {
    const html = fs.readFileSync(path.join(ROOT, relative), "utf8");
    const hindi = relative.startsWith("hi" + path.sep);
    const localizedName = hindi ? (profile.name_hi || expectedName) : expectedName;
    const localizedRank = hindi ? "भारत रैंक #" + profile.rank_india_2026 : expectedRank;
    assert.ok(html.includes(localizedName), relative + " must render the correct localized profile name.");
    assert.ok(html.includes(expectedWealth), relative + " must render the dated wealth estimate.");
    assert.ok(html.includes(localizedRank), relative + " must render the source-backed rank in its profile hero.");
    const nameId = html.indexOf('id="profile-name"');
    const nameOpen = html.lastIndexOf("<h1", nameId);
    const nameOpenEnd = html.indexOf(">", nameOpen);
    const nameEnd = html.indexOf("</h1>", nameOpenEnd);
    const renderedName = nameEnd > nameOpenEnd ? html.slice(nameOpenEnd + 1, nameEnd).trim() : "";
    assert.notEqual(renderedName, "Profile", relative + " must not remain a generic Profile shell.");
    const wealthId = html.indexOf('id="profile-networth"');
    const wealthOpen = html.lastIndexOf("<h3", wealthId);
    const wealthOpenEnd = html.indexOf(">", wealthOpen);
    const wealthEnd = html.indexOf("</h3>", wealthOpenEnd);
    const renderedWealth = wealthEnd > wealthOpenEnd ? html.slice(wealthOpenEnd + 1, wealthEnd).trim() : "";
    assert.notEqual(renderedWealth, "Not published", relative + " must not show Not published when a sourced estimate exists.");
  }
}
for (const relative of ["kiran-mazumdar-shaw.html","hi/kiran-mazumdar-shaw.html"]) {
  const html = fs.readFileSync(path.join(ROOT,relative),"utf8");
  const education = getStaticProfileElement(html, "profile-education");
  assert.ok(education.includes("Honorary Doctor of Philosophy in Applied Life Sciences") &&
    education.includes("Keck Graduate Institute") && education.includes("2026"),
    relative + " must pre-render Kiran's source-backed 2026 honorary doctorate in Education.");
}
for (const relative of ["joy-alukkas.html","hi/joy-alukkas.html"]) {
  const html = fs.readFileSync(path.join(ROOT,relative),"utf8");
  const timeline = getStaticProfileElement(html, "profile-achievements");
  assert.ok(timeline.includes("Announced a ₹100 crore charitable allocation") &&
    timeline.includes("2026-11-12") &&
    timeline.includes("302937521"),
    relative + " must pre-render Joy Alukkas's dated Joyalukkas Group philanthropy event and evidence link.");
}

const publisherGatewaySitemap = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
assert.doesNotMatch(publisherGatewaySitemap, /https:\/\/richlist\.pages\.dev\/(?:hi\/)?bloomberg-index/i,
  "Retired third-party promotional landing URLs must not remain in the sitemap.");

