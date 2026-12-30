import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const BASE_URL = "https://richlist.pages.dev";
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "billionaires.json"), "utf8"));
const sitemap = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
const profileLoader = fs.readFileSync(path.join(ROOT, "assets", "profile.js"), "utf8");
const profileSchema = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "profile-schema.json"), "utf8"));
const staticProfileSync = fs.readFileSync(path.join(ROOT, "scripts", "sync-profile-static-content.js"), "utf8");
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
  const optionalReferences = ["linkedin","x"];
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

    assert.ok(!/<ol\b[^>]*class=["']source-list["'][^>]*>[\s\S]*?<div\b[^>]*id=["']profile-sources["']/i.test(html),
      localePath + " must not retain an empty profile-sources placeholder inside its source list.");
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

const directories = [
  { file: "global-top-100.html", label: "World", rank: profile => profile.rank_global_2026 },
  { file: "india-top-100.html", label: "India", rank: profile => profile.rank_scope === "India" ? profile.rank_india_2026 : null },
  { file: "madhya-pradesh-top-100.html", label: "Madhya Pradesh", rank: profile => profile.regional_rankings?.madhya_pradesh_2026 },
  { file: "bhopal-top-100.html", label: "Bhopal", rank: profile => profile.regional_rankings?.bhopal_2026 }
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
    .filter(profile => Number.isInteger(directory.rank(profile)) && directory.rank(profile) >= 1 && directory.rank(profile) <= 100)
    .sort((a, b) => directory.rank(a) - directory.rank(b))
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
assert.ok(personalProfileScript.includes("not the company's share-price return"), "Profile wealth movement must be person-level, not a company share-price change.");


// Remote Wikimedia portraits require a Commons file page, a reusable licence,
// a credited author and an upload.wikimedia.org image. Do not attach an
// individual portrait to a combined family-wealth record.
const remotePortraits = published.filter(profile =>
  profile.image?.storage === "wikimedia_commons_remote" ||
  profile.image?.source_storage === "wikimedia_commons_remote"
);
assert.ok(profileLoader.includes("function isReusableWikimediaPortrait"), "Runtime profile rendering must support validated remote Wikimedia portraits.");
assert.ok(profileLoader.includes("isReusableWikimediaPortrait(profile.image)"), "Runtime rendering must preserve remote portraits after API hydration.");
assert.ok(staticProfileSync.includes("wikimedia_commons_remote"), "Static prerendering must support remote Wikimedia Commons portraits.");
assert.ok(staticProfileSync.includes("cc0 1\\.0 universal public domain dedication"), "Static prerendering must accept the verified CC0 1.0 licence.");
const expectedPortraitSlugs = ["anand-mahindra", "ma-yusuff-ali", "venu-srinivasan", "joy-alukkas"];
const expectedPortraitSet = new Set(expectedPortraitSlugs);
const updatedPortraits = remotePortraits.filter(profile => expectedPortraitSet.has(profile.slug));
assert.equal(updatedPortraits.length, expectedPortraitSlugs.length,
  "The four targeted India profiles must retain their licensed Wikimedia source records.");
for (const profile of remotePortraits) {
  const image = profile.image;
  const originStorage = image.source_storage || image.storage;
  if (expectedPortraitSet.has(profile.slug)) {
    assert.notEqual(profile.profile_type, "family_wealth_group",
      "New individual portrait must not be attached to a family wealth group: " + profile.slug);
  }
  assert.equal(originStorage, "wikimedia_commons_remote", "Portrait source must remain recorded as Wikimedia Commons: " + profile.slug);
  assert.ok(/^https:\/\/upload\.wikimedia\.org\//i.test(image.original_url), "Portrait must retain its original file URL: " + profile.slug);
  assert.ok(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/i.test(image.source_url), "Portrait must cite its Commons file page: " + profile.slug);
  assert.ok(/^https:\/\//i.test(image.license_url), "Portrait must link its licence/source terms: " + profile.slug);
  if (expectedPortraitSet.has(profile.slug)) {
    assert.ok(/^https:\/\/creativecommons\.org\//i.test(image.license_url),
      "New portraits must link the Creative Commons licence: " + profile.slug);
  }
  assert.ok(image.credit && image.alt && /^image\/(?:jpeg|webp)$/i.test(image.mime_type || ""), "Portrait needs attribution, alt text and an image MIME type: " + profile.slug);
  if (image.storage === "wikimedia_commons_remote") {
    assert.ok(/^https:\/\/upload\.wikimedia\.org\//i.test(image.url), "Remote portrait must use the Wikimedia image host: " + profile.slug);
  } else {
    assert.ok(/^https:\/\/richlist\.pages\.dev\/assets\/library\/people\//i.test(image.url), "Materialized portrait must use the first-party asset host: " + profile.slug);
  }
  assert.ok(/^(creative commons attribution(?:-sharealike)? (?:2\.0|3\.0|4\.0)(?: generic| unported| international)?|cc0 1\.0 universal public domain dedication|public domain|government open data license - india(?: \(godl-india\))?|pib copyright policy: free reproduction of pib-owned material; third-party materials excluded)$/i.test(image.license),
    "Portrait licence is outside the approved reuse allowlist: " + profile.slug);
}
for (const slug of expectedPortraitSlugs) {
  assert.ok(updatedPortraits.some(profile => profile.slug === slug), "Licensed portrait coverage missing for " + slug);
}
