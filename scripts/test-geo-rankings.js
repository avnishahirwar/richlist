import assert from "node:assert/strict";
import fs from "node:fs";
import { mergeProfileRankingFieldsFromLocal } from "../assets/profile-ranking-data.js";

function ageFromDateOfBirth(value, now = new Date()) {
  const [year, month, day] = value.split("-").map(Number);
  let age = now.getFullYear() - year;
  if (now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day)) age -= 1;
  return age;
}

const records = JSON.parse(fs.readFileSync(new URL("../data/billionaires.json", import.meta.url), "utf8"));
const published = records.filter(profile => profile.status === "published");

const rankingScript = fs.readFileSync(new URL("../assets/ranking-directory.js", import.meta.url), "utf8");

const globalCandidate = published.find(profile => profile.slug === "mukesh-ambani");
const apiSnapshot = {
  slug: "mukesh-ambani",
  name: "API source name remains authoritative",
  organization: "API source organisation",
  rank_global_2026: null,
  rank_india_2026: null,
  regional_rankings: {}
};
const mergedSnapshot = mergeProfileRankingFieldsFromLocal([apiSnapshot], records);
const mergedMukesh = mergedSnapshot.find(profile => profile.slug === "mukesh-ambani");
assert.equal(mergedMukesh.name, apiSnapshot.name, "The API biography identity must remain authoritative.");
assert.equal(mergedMukesh.organization, apiSnapshot.organization, "The API company field must remain authoritative.");
assert.equal(mergedMukesh.rank_global_2026, globalCandidate.rank_global_2026,
  "The reviewed global rank must supplement a stale API rank.");
assert.equal(mergedMukesh.rank_india_2026, globalCandidate.rank_india_2026,
  "The reviewed India rank must supplement a stale API rank.");
assert.equal(mergedMukesh.global_estimated_net_worth, globalCandidate.global_estimated_net_worth,
  "The dated global estimate must be available on the profile.");
assert.equal(mergedMukesh.global_net_worth_as_of_date, globalCandidate.global_net_worth_as_of_date);
assert.deepEqual(mergedMukesh.regional_rankings, globalCandidate.regional_rankings);
assert.deepEqual(mergedMukesh.global_realtime_snapshot, globalCandidate.global_realtime_snapshot,
  "The new third-party real-time snapshot must supplement the static profile data.");

const apiWithoutNewPerson = [{ slug: "existing-api-person", status: "published", name: "Keep this API record" }];
const mergedWithNewPerson = mergeProfileRankingFieldsFromLocal(apiWithoutNewPerson, records);
assert.ok(mergedWithNewPerson.some(profile => profile.slug === "nitin-agrawal"),
  "Newly reviewed profiles must remain accessible while the D1 release is behind.");
assert.equal(mergedWithNewPerson.find(profile => profile.slug === "existing-api-person").name,
  "Keep this API record");


const globalTop100 = published.filter(profile =>
  Number(profile.rank_global_2026) > 0 && Number(profile.rank_global_2026) <= 100
);
const indiaTop100 = published.filter(profile =>
  profile.rank_scope === "India" && Number(profile.rank_india_2026) > 0 && Number(profile.rank_india_2026) <= 100
);
const madhyaPradesh = published.filter(profile =>
  Number(profile.regional_rankings?.madhya_pradesh_2026) > 0
);
const bhopal = published.filter(profile =>
  Number(profile.regional_rankings?.bhopal_2026) > 0
);

assert.equal(globalTop100.length, 54, "The World Top 100 includes fifty-four profiles with source-reviewed Forbes real-time ranks and estimates.");
assert.equal(indiaTop100.length, 100, "The India Top 100 must include all 100 Forbes India 2026 profiles.");

const annualForbesProfiles = published.filter(profile => Number.isInteger(profile.forbes_annual_rank_2026));
assert.equal(annualForbesProfiles.length, 47,
  "The 47 additional global candidate profiles must be separately identified as Forbes annual-source records.");
for (const profile of annualForbesProfiles) {
  assert.ok(profile.forbes_annual_rank_2026 >= 1 && profile.forbes_annual_rank_2026 <= 100,
    profile.slug + " must retain its Forbes annual source rank.");
  assert.equal(profile.rank_global_2026, null,
    profile.slug + " must not mix the March annual rank into the current World rank field.");
  assert.equal(profile.rank_global_personal_2026, null,
    profile.slug + " must not receive a RICHLIST personal-rank assignment from a third-party annual rank.");
  assert.equal(profile.estimated_net_worth, null,
    profile.slug + " must keep the Forbes annual value in the separate third-party-estimate field.");
  assert.equal(profile.compare_eligible, false,
    profile.slug + " must not enter current-date personal wealth comparisons.");
  const estimate = (profile.third_party_wealth_estimates || []).find(item =>
    item.publisher === "Forbes" && item.list_name === "World's Billionaires 2026");
  assert.ok(estimate, profile.slug + " must retain the separate Forbes annual estimate.");
  assert.equal(estimate.valuation_date, "2026-03-01");
  assert.equal(estimate.published_date, "2026-03-10");
  assert.ok(estimate.source_url && /^https:\/\//.test(estimate.source_url));
}


const newIndiaProfiles = {
  "radhakishan-damani-family": 11,
  "bajaj-family": 12,
  "uday-kotak": 14,
  "murali-divi-family": 15,
  "kushal-pal-singh": 16,
  "madhukar-parekh-family": 17,
  "jamshyd-godrej-smita-godrej-crishna": 19,
  "ravi-jaipuria": 20,
  "shapoor-mistry-family": 21,
  "pankaj-patel": 22
};
for (const [slug, rank] of Object.entries(newIndiaProfiles)) {
  const person = published.find(item => item.slug === slug);
  assert.ok(person, slug + " must be in the source-reviewed India inventory.");
  assert.equal(person.rank_scope, "India");
  assert.equal(person.rank_india_2026, rank);
  assert.ok(person.estimated_net_worth && person.as_of_date === "2026-09-11");
  assert.ok(person.sources.some(source => source.url.includes("forbes.com/profile/") && source.url.includes("india-billionaires")),
    slug + " needs its exact Forbes 2026 India profile source.");
  assert.ok(person.name_hi && person.summary_hi && person.industry_hi);
  assert.ok(fs.existsSync(new URL("../" + slug + ".html", import.meta.url)));
  assert.ok(fs.existsSync(new URL("../hi/" + slug + ".html", import.meta.url)));
  assert.equal(person.compare_eligible, person.profile_type !== "family_wealth_group");
}
assert.equal(Object.keys(newIndiaProfiles).length, 10);

const india2026Expansion = {
  "muthoot-family": [24, 9.2, "family_wealth_group"],
  "ma-yusuff-ali": [47, 5.75, "person"],
  "joy-alukkas": [52, 5.4, "person"],
  "ravi-pillai": [71, 4.1, "person"],
  "sunny-varkey": [75, 4.0, "person"],
  "pnc-menon": [79, 3.8, "person"],
  "ts-kalyanaraman": [87, 3.55, "person"]
};
for (const [slug, [rank, wealth, type]] of Object.entries(india2026Expansion)) {
  const profile = published.find(item => item.slug === slug);
  assert.ok(profile, slug + " must be source-reviewed and published.");
  assert.equal(profile.rank_scope, "India");
  assert.equal(profile.rank_india_2026, rank);
  assert.equal(profile.wealth_estimate_value, wealth);
  assert.equal(profile.wealth_estimate_unit, "billion");
  assert.equal(profile.currency, "USD");
  assert.equal(profile.as_of_date, "2026-09-11");
  assert.equal(profile.profile_type || "person", type);
  assert.ok(profile.sources.length >= 4, slug + " must have independent ranking and role sources.");
  assert.ok(profile.name_hi && profile.summary_hi);
  assert.ok(fs.existsSync(new URL("../" + slug + ".html", import.meta.url)));
  assert.ok(fs.existsSync(new URL("../hi/" + slug + ".html", import.meta.url)));
  assert.equal(profile.compare_eligible, type !== "family_wealth_group");
  if (profile.reported_age !== null) {
    assert.ok(profile.reported_age_as_of);
    if (profile.date_of_birth) {
      assert.equal(profile.date_of_birth_status, "verified", "An exact DOB alongside a reported-age snapshot needs its own source: " + slug);
      assert.ok(profile.date_of_birth_source && profile.date_of_birth_source.url, "A verified DOB needs a source URL: " + slug);
    } else {
      assert.ok(["age_reported_only", "conflicting"].includes(profile.date_of_birth_status), "A reported age without an exact DOB must remain unconverted: " + slug);
    }
  }
}
const muthoot = published.find(item => item.slug === "muthoot-family");
assert.match(muthoot.wealth_scope, /combined family/i);
assert.match(muthoot.wealth_scope, /not attributable to one individual/i);


assert.equal(madhyaPradesh.length, 12, "The source-reviewed Madhya Pradesh inventory currently contains twelve names.");
assert.equal(bhopal.length, 6, "The source-reviewed Bhopal inventory currently contains six names.");

for (const profile of published) {
  assert.ok(profile.name_hi, profile.slug + " needs a Hindi name.");
  assert.ok(profile.summary_hi, profile.slug + " needs a Hindi summary.");
  assert.ok(profile.gender, profile.slug + " needs a gender-filter value.");
}

for (const slug of ["anil-bansal", "sunil-bansal"]) {
  const profile = published.find(item => item.slug === slug);
  assert.ok(profile, slug + " profile is required.");
  assert.equal(profile.compare_eligible, false, "Joint family wealth must not be attributed to an individual.");
  assert.match(profile.wealth_scope, /joint/i, "Joint family wealth must be clearly disclosed.");
}

const vinod = published.find(profile => profile.slug === "vinod-kumar-agarwal");
assert.equal(vinod.currency, "INR");
assert.equal(vinod.wealth_estimate_unit, "crore");
assert.equal(vinod.wealth_estimate_value, 10200);
assert.equal(vinod.regional_rankings.madhya_pradesh_2026, 1);

const dilip = published.find(profile => profile.slug === "dilip-suryavanshi");
assert.equal(dilip.regional_rankings.bhopal_2026, 1);

const sudhirAgarwal = published.find(profile => profile.slug === "sudhir-agarwal");
assert.ok(sudhirAgarwal, "The separately identified D.B. Corp Managing Director profile must exist.");
assert.equal(sudhirAgarwal.rank_india_2026, 1607);
assert.equal(sudhirAgarwal.regional_rankings.madhya_pradesh_2026, 11);
assert.equal(sudhirAgarwal.regional_rankings.bhopal_2026, 6);
assert.equal(sudhirAgarwal.estimated_net_worth, null, "Do not infer individual wealth from family or company holdings.");
assert.equal(sudhirAgarwal.date_of_birth, "1967-07-20");
assert.equal(sudhirAgarwal.date_of_birth_source.publisher, "D.B. Corp Ltd.");
for (const path of ["sudhir-agarwal.html","hi/sudhir-agarwal.html"]) {
  const html = fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
  assert.ok(html.includes('"birthDate":"1967-07-20"'), path + " must retain the source-verified birth date in Person structured data.");
  assert.ok(html.includes("AGM Notice FY 2025-26"), path + " must retain the company's public DOB source.");
  assert.ok(html.includes("No independently attributable personal net-worth estimate") ||
    html.includes("व्यक्तिगत नेट-वर्थ का सत्यापित अनुमान उपलब्ध नहीं"),
    path + " must disclose that a personal wealth estimate is not verified.");
}
for (const path of ["madhya-pradesh-top-100.html","bhopal-top-100.html","hi/madhya-pradesh-top-100.html","hi/bhopal-top-100.html"]) {
  const html = fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
  assert.ok(!html.includes("sudhir-agarwal"), path + " must not rank a person whose individual net-worth estimate is not established.");
}
assert.equal(sudhirAgarwal.compare_eligible, false);

const nitinAgrawal = published.find(profile => profile.slug === "nitin-agrawal");
assert.ok(nitinAgrawal, "The PATH Managing Director profile must exist.");
assert.equal(nitinAgrawal.rank_india_2026, 1139);
assert.equal(nitinAgrawal.regional_rankings.madhya_pradesh_2026, 6);
assert.equal(nitinAgrawal.regional_rankings.bhopal_2026, null);
assert.equal(nitinAgrawal.estimated_net_worth, null);
assert.equal(nitinAgrawal.compare_eligible, false);
assert.equal(nitinAgrawal.date_of_birth_status, "not_verified");
assert.ok(nitinAgrawal.sources.some(source => source.url === "https://www.pathltd.com/about-us/management/"));
assert.ok(nitinAgrawal.sources.some(source => source.url.includes("jagran.com/madhya-pradesh/indore-vinod-agarwal")));
assert.ok(sudhirAgarwal.sources.some(source => source.url === "https://dbcorpltd.com/director-profiles.php"));
assert.ok(sudhirAgarwal.sources.some(source => source.url.includes("jagran.com/madhya-pradesh/indore-vinod-agarwal")));




const globalProfileRanks = {
  "mukesh-ambani": 22,
  "gautam-adani": 27,
  "savitri-jindal": 52,
  "cyrus-poonawalla": 77,
  "shiv-nadar": 80,
  "dilip-shanghvi": 82,
  "lakshmi-mittal": 85
};
for (const [slug, expectedRank] of Object.entries(globalProfileRanks)) {
  const profile = published.find(item => item.slug === slug);
  assert.ok(profile, slug + " profile is required for the World Top 100.");
  assert.equal(profile.rank_global_2026, expectedRank);
  const globalSnapshotDate = slug === "gautam-adani" ? "2026-12-31" : "2026-12-27";
  assert.equal(profile.rank_global_as_of_date, globalSnapshotDate);
  assert.equal(profile.global_net_worth_as_of_date, globalSnapshotDate);
  assert.ok(profile.global_estimated_net_worth, slug + " needs a dated real-time estimate.");
  assert.ok(profile.sources.some(source => source.source_type === "global_rank_and_real_time_net_worth" && source.url === profile.global_net_worth_source_url),
    slug + " needs a Forbes source for the real-time global rank and estimate.");
}

const newGlobalProfiles = {
  "giancarlo-devasini": 21,
  "julia-koch-family": 23,
  "zhang-yiming": 24,
  "jeff-yass": 25,
  "charles-koch-family": 26,
  "zhong-shanshan": 28,
  "tadashi-yanai-family": 29
};
const additionalVerifiedGlobalProfiles = {
  "eric-schmidt": [30, 59.7, 71],
  "ken-griffin": [34, 56.4, 58],
  "aliko-dangote": [35, 53.6, 69],
  "masayoshi-son": [36, 53.5, 69],
  "li-ka-shing": [40, 48.0, 98]
};
for (const [slug, [rank, wealth, age]] of Object.entries(additionalVerifiedGlobalProfiles)) {
  const profile = published.find(item => item.slug === slug);
  assert.ok(profile, slug + " profile must be published.");
  assert.equal(profile.rank_global_2026, rank);
  assert.equal(profile.rank_global_as_of_date, "2026-12-27");
  assert.equal(profile.global_net_worth_as_of_date, "2026-12-27");
  assert.equal(profile.wealth_estimate_value, wealth);
  assert.ok(profile.sources.some(source => source.source_type === "global_rank_and_real_time_net_worth" && source.url === profile.global_net_worth_source_url));
  assert.equal(profile.gender, "Male");
  assert.equal(profile.reported_age ?? (profile.date_of_birth === "1957-08-11" ? 69 : null), age);
}
const globalRanksSeen = new Set();
for (const [slug, expectedRank] of Object.entries(newGlobalProfiles)) {
  const profile = published.find(item => item.slug === slug);
  assert.ok(profile, slug + " profile must be published.");
  assert.equal(profile.rank_scope, "Global");
  assert.equal(profile.rank_global_2026, expectedRank);
  assert.equal(profile.rank_global_as_of_date, "2026-12-27");
  assert.ok(profile.global_estimated_net_worth && profile.global_net_worth_as_of_date,
    slug + " must have a sourced and dated wealth estimate.");
  assert.ok(profile.sources.some(source =>
    source.source_type === "global_rank_and_real_time_net_worth" &&
    source.url === profile.global_net_worth_source_url),
    slug + " must have its exact Forbes Real-Time profile source.");
  assert.ok(profile.name_hi && profile.summary_hi, slug + " must include Hindi content.");
  assert.equal(profile.compare_eligible, profile.profile_type !== "family_wealth_group",
    slug + " family fortunes must not compare as an individual.");
  assert.ok(!globalRanksSeen.has(expectedRank), "New global ranks must not duplicate each other.");
  globalRanksSeen.add(expectedRank);
  for (const path of [slug + ".html", "hi/" + slug + ".html"]) {
    assert.ok(fs.existsSync(new URL("../" + path, import.meta.url)), path + " bilingual route must exist.");
  }
}
assert.equal(globalRanksSeen.size, 7);
assert.equal(globalTop100.filter(profile => profile.profile_type === "family_wealth_group" && profile.rank_global_2026 <= 100)
  .every(profile => profile.compare_eligible === false), true,
  "Combined fortunes must be excluded from individual comparison.");

const currentProfileScript = fs.readFileSync(new URL("../assets/profile.js", import.meta.url), "utf8");
assert.ok(currentProfileScript.includes("supplementalProfiles"), "Profile pages must supplement stale API releases with newly reviewed static profiles.");

const regionalPages = [
  ["global-top-100.html", 37, "Age"],
  ["india-top-100.html", 50, "Age"],
  ["madhya-pradesh-top-100.html", 5, "Age"],
  ["bhopal-top-100.html", 3, "Age"],
  ["hi/global-top-100.html", 37, "आयु"],
  ["hi/india-top-100.html", 50, "आयु"],
  ["hi/madhya-pradesh-top-100.html", 5, "आयु"],
  ["hi/bhopal-top-100.html", 3, "आयु"]
];

for (const [path, expectedRows, ageHeading] of regionalPages) {
  const html = fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
  assert.ok(html.includes('id="ranking-age"'), path + " needs an age-range filter.");
  assert.ok(html.includes('id="ranking-sort"'), path + " needs age sorting.");
  assert.ok(html.includes("assets/age.js"), path + " must use the shared source-aware age helper.");
  assert.ok(html.includes('<th scope="col">' + ageHeading + '</th>'), path + " needs an age column.");
  assert.equal((html.match(/class="ranking-age"/g) || []).length, expectedRows, path + " must show an age value for every published row.");
  const statValues = [...html.matchAll(/<div class="ranking-stat"><strong>(.*?)<\/strong>/g)]
    .map(match => match[1]);
  assert.equal(statValues[0], String(expectedRows), path + " verified profile count must match listed profile rows.");
  assert.equal(statValues[1], "50", path + " must preserve the intended Top 50 list capacity.");
  assert.equal(statValues[2], expectedRows + "/50", path + " coverage badge must match actual list rows and the 50-profile target.");
  const visibleCountText = path.startsWith("hi/") ? expectedRows + " प्रोफ़ाइलें" : expectedRows + " profiles";
  assert.ok(html.includes('id="ranking-result-count">' + visibleCountText),
    path + " visible result count must match the static profile rows.");
  assert.ok(html.includes('value="undisclosed"'), path + " must provide an undisclosed-age filter.");
  assert.ok(rankingScript.includes('String(value).trim()===""'), path + " must not treat undisclosed age as zero.");
  assert.ok(rankingScript.includes('a.dataset.age!==""'), path + " must sort unknown ages after disclosed ages.");
  assert.ok(!html.includes("cfg.scope.toUpperCase"), path + " must not expose an unresolved template token.");
}

const globalHtml = fs.readFileSync(new URL("../global-top-100.html", import.meta.url), "utf8");
for (const [age, label] of [[55,"55 years"],[62,"62 years"],[42,"42 years"],[53,"53 years"]]) {
  assert.ok(globalHtml.includes('data-age="' + age + '"'), "Global list must include source-derived age " + age + ".");
  assert.ok(globalHtml.includes(label), "Global list must render source-derived age label " + label + ".");
}

const globalRows = [...globalHtml.matchAll(/<tr class="ranking-row"[^>]*>[\s\S]*?<\/tr>/gi)].map(match => match[0]);
for (const slug of ["larry-page", "sergey-brin"]) {
  const row = globalRows.find(item =>
    item.includes('href="./' + slug + '"') || item.includes('href="./' + slug + '.html"'));
  assert.ok(row, "Global list must retain the published profile row for " + slug + ".");
  assert.ok(row.includes('data-age="53"'), slug + " must calculate age 53 from its verified date of birth at the valuation date.");
  assert.ok(row.includes("53 years"), slug + " must render the calculated age label.");
}


const directoryRouteChecks = [
  "global-top-100.html","india-top-100.html","madhya-pradesh-top-100.html","bhopal-top-100.html",
  "hi/global-top-100.html","hi/india-top-100.html","hi/madhya-pradesh-top-100.html","hi/bhopal-top-100.html"
];
for (const directoryPath of directoryRouteChecks) {
  const html = fs.readFileSync(new URL("../" + directoryPath, import.meta.url), "utf8");
  const rows = [...html.matchAll(/<tr class="ranking-row"[\s\S]*?<\/tr>/gi)].map(match => match[0]);
  for (const row of rows) {
    const link = row.match(/<a class="person-link" href="([^"]+)">/i);
    assert.ok(link, directoryPath + " must link each listed person.");
    const slug = decodeURIComponent(link[1].split("/").pop().replace(/\.html?$/i, ""));
    assert.ok(published.some(profile => profile.slug === slug), directoryPath + " must link to a published profile record: " + slug);
    assert.ok(fs.existsSync(new URL("../" + slug + ".html", import.meta.url)), slug + " must have an English profile HTML page.");
    assert.ok(fs.existsSync(new URL("../hi/" + slug + ".html", import.meta.url)), slug + " must have a Hindi profile HTML page.");
  }
}
for (const profile of published.filter(item => item.profile_type === "family_wealth_group")) {
  assert.equal(profile.compare_eligible, false, profile.slug + " family or joint wealth must not be compared as an individual fortune.");
}


const worldBatchThree = {
 "german-larrea-mota-velasco-family":[33,56.7,true],
 "jacqueline-mars":[37,50.3,false],
 "john-mars":[37,50.3,false],
 "lukas-walton":[39,49.4,false],
 "andreas-von-bechtolsheim-family":[41,45.8,true],
 "mark-mateschitz":[46,41.5,false],
 "thomas-frist-jr-family":[48,41.4,true],
 "eduardo-saverin":[49,40.7,false],
 "he-xiangjian-family":[50,40.6,true],
 "ma-huateng":[51,40.1,false]
};
for (const [slug,[rank,wealth,isFamily]] of Object.entries(worldBatchThree)) {
 const profile=published.find(item=>item.slug===slug);
 assert.ok(profile,slug+" must be published.");
 assert.equal(profile.rank_scope,"Global");assert.equal(profile.rank_global_2026,rank);
 assert.equal(profile.wealth_estimate_value,wealth);assert.equal(profile.as_of_date,"2026-12-27");
 assert.equal(profile.profile_type==="family_wealth_group",isFamily);assert.equal(profile.compare_eligible,!isFamily);
 assert.ok(profile.sources.some(source=>source.source_type==="global_rank_and_real_time_net_worth"&&source.url===profile.global_net_worth_source_url));
 assert.equal(profile.sources.length,new Set(profile.sources.map(source=>source.url)).size,slug+" source URLs must be unique.");
 if(profile.reported_age!==null)assert.ok(profile.sources.some(source=>source.evidence_types?.includes("reported_age")||source.source_type==="reported_age"),slug+" age must have Forbes evidence.");
 for(const relative of [slug+".html","hi/"+slug+".html"]){
  const html=fs.readFileSync(new URL("../"+relative,import.meta.url),"utf8");
  assert.match(html,/<body[^>]*data-prerendered="true"/,relative+" must be pre-rendered.");
  assert.match(html,/<header\b[\s\S]*?<\/header>/i,relative+" must preserve header.");
  assert.match(html,/<footer\b[\s\S]*?<\/footer>/i,relative+" must preserve footer.");
  assert.ok(profile.sources.every(source=>html.includes(source.url)),relative+" must include every reviewed source link.");
  assert.ok(isFamily?html.includes("Individual comparison unavailable")||html.includes("व्यक्तिगत तुलना उपलब्ध नहीं"):html.includes("Individual wealth comparison")||html.includes("व्यक्तिगत संपत्ति तुलना"),relative+" must disclose comparison eligibility.");
 }
}
const worldHtmlHiBatchThree=fs.readFileSync(new URL("../hi/global-top-100.html",import.meta.url),"utf8");
const strictWorldAgeProfiles = published
  .filter(profile => Number.isInteger(profile.rank_global_personal_2026) &&
    profile.rank_global_personal_2026 > 0 &&
    String(profile.estimated_net_worth || "").trim() &&
    String(profile.as_of_date || "").trim() &&
    profile.compare_eligible !== false &&
    !/family|group|joint|combined/i.test(String(profile.wealth_scope || "")) &&
    profile.sources?.some(source => String(source.url || "").startsWith("https://")))
  .sort((a,b) => a.rank_global_personal_2026 - b.rank_global_personal_2026)
  .slice(0,50);
assert.equal(strictWorldAgeProfiles.length,37);
function expectedAgeAtValuation(profile) {
  const parseDate = value => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
    if (!match) return null;
    const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
    const check = new Date(Date.UTC(year, month - 1, day));
    if (check.getUTCFullYear() !== year || check.getUTCMonth() + 1 !== month || check.getUTCDate() !== day) return null;
    return { year, month, day };
  };
  const valuation = parseDate(profile.global_net_worth_as_of_date || profile.as_of_date || "2026-03-01");
  const birth = profile.date_of_birth_status === "verified" ? parseDate(profile.date_of_birth) : null;
  if (valuation && birth) {
    let age = valuation.year - birth.year;
    if (valuation.month < birth.month || (valuation.month === birth.month && valuation.day < birth.day)) age--;
    return age >= 0 && age < 125 ? age : null;
  }
  if (profile.date_of_birth_status === "age_reported_only" &&
      Number.isInteger(profile.reported_age) && profile.reported_age >= 0 && profile.reported_age < 125 &&
      parseDate(profile.reported_age_as_of)) return profile.reported_age;
  return null;
}
for (const profile of strictWorldAgeProfiles) {
  const age = expectedAgeAtValuation(profile);
  if (age === null) continue;
  assert.ok(globalHtml.includes('data-age="' + age + '"') && globalHtml.includes(age + " years"),
    "English World directory must show the valuation-date age for " + profile.slug + ".");
  assert.ok(worldHtmlHiBatchThree.includes('data-age="' + age + '"') && worldHtmlHiBatchThree.includes(age + " वर्ष"),
    "Hindi World directory must show the valuation-date age for " + profile.slug + ".");
}

const personalRankFieldCounts = {
  world: published.filter(profile => Number.isInteger(profile.rank_global_personal_2026)).length,
  india: published.filter(profile => Number.isInteger(profile.rank_india_personal_2026)).length,
  madhyaPradesh: published.filter(profile => Number.isInteger(profile.rank_madhya_pradesh_personal_2026)).length,
  bhopal: published.filter(profile => Number.isInteger(profile.rank_bhopal_personal_2026)).length
};
assert.deepEqual(personalRankFieldCounts, { world: 41, india: 60, madhyaPradesh: 8, bhopal: 3 },
  "Personal wealth ranks must include only individually attributable, source-backed valuations.");
console.log("Personal wealth ranks, four geographic views, age/gender filters and family safeguards passed.");


const expandedWorldAgeChecks = [[71, "71 years"], [58, "58 years"], [69, "69 years"], [98, "98 years"]];
const globalHtmlHi = fs.readFileSync(new URL("../hi/global-top-100.html", import.meta.url), "utf8");
for (const [age, label] of expandedWorldAgeChecks) {
  assert.ok(globalHtml.includes('data-age="' + age + '"'), "English World list must expose age " + age + ".");
  assert.ok(globalHtml.includes(label), "English World list must display " + label + ".");
  assert.ok(globalHtmlHi.includes('data-age="' + age + '"'), "Hindi World list must expose age " + age + ".");
  assert.ok(globalHtmlHi.includes(age + " वर्ष"), "Hindi World list must display " + age + " वर्ष.");
}


const verifiedWorldBatchTwo = {
  "liang-wenfeng": [31, 59.2, 41, "Male"],
  "dieter-schwarz": [32, 58.7, 87, "Male"],
  "giovanni-ferrero": [42, 44.2, 62, "Male"],
  "abigail-johnson": [45, 41.6, 65, "Female"],
  "stephen-schwarzman": [47, 41.4, 79, "Male"]
};
for (const [slug, [rank, wealth, age, gender]] of Object.entries(verifiedWorldBatchTwo)) {
  const profile = published.find(item => item.slug === slug);
  assert.ok(profile, slug + " profile must be published.");
  assert.equal(profile.rank_global_2026, rank);
  assert.equal(profile.wealth_estimate_value, wealth);
  const displayedAge = profile.date_of_birth ? ageFromDateOfBirth(profile.date_of_birth) : profile.reported_age;
  assert.equal(displayedAge, age);
  assert.equal(profile.gender, gender);
  assert.ok(profile.sources.some(source => source.source_type === "global_rank_and_real_time_net_worth" && source.url === profile.global_net_worth_source_url));
  assert.ok(profile.sources.some(source => source.source_type === "reported_age" || source.evidence_types?.includes("reported_age")));
  for (const path of [slug + ".html", "hi/" + slug + ".html"]) {
    assert.ok(fs.existsSync(new URL("../" + path, import.meta.url)), path + " bilingual route must exist.");
  }
}
const batchTwoAgeChecks = [[41,"41 years"],[87,"87 years"],[62,"62 years"],[65,"65 years"],[79,"79 years"]];
for (const [age, label] of batchTwoAgeChecks) {
  assert.ok(globalHtml.includes('data-age="' + age + '"'), "World directory must expose age " + age + ".");
  assert.ok(globalHtml.includes(label), "World directory must display " + label + ".");
  assert.ok(globalHtmlHi.includes('data-age="' + age + '"'), "Hindi World directory must expose age " + age + ".");
  assert.ok(globalHtmlHi.includes(age + " वर्ष"), "Hindi World directory must display " + age + " वर्ष.");
}


// Regional directories preserve every person-level rank. Bhopal uses one compact
// Rank cell with four stacked values and a scope filter; other directories keep columns.
const fourRankDirectoryCases = [
  { path: "global-top-100.html", scope: "world", count: 37, labels: ["World Personal Rank", "India Personal Rank", "Madhya Pradesh Personal Rank", "Bhopal Personal Rank"] },
  { path: "india-top-100.html", scope: "india", count: 50, labels: ["World Personal Rank", "India Personal Rank", "Madhya Pradesh Personal Rank", "Bhopal Personal Rank"] },
  { path: "madhya-pradesh-top-100.html", scope: "madhya-pradesh", count: 5, labels: ["World Personal Rank", "India Personal Rank", "Madhya Pradesh Personal Rank", "Bhopal Personal Rank"] },
  { path: "bhopal-top-100.html", scope: "bhopal", count: 3, labels: ["Rank"], stacked: true },
  { path: "hi/global-top-100.html", scope: "world", count: 37, labels: ["विश्व व्यक्तिगत रैंक", "भारत व्यक्तिगत रैंक", "मध्य प्रदेश व्यक्तिगत रैंक", "भोपाल व्यक्तिगत रैंक"] },
  { path: "hi/india-top-100.html", scope: "india", count: 50, labels: ["विश्व व्यक्तिगत रैंक", "भारत व्यक्तिगत रैंक", "मध्य प्रदेश व्यक्तिगत रैंक", "भोपाल व्यक्तिगत रैंक"] },
  { path: "hi/madhya-pradesh-top-100.html", scope: "madhya-pradesh", count: 5, labels: ["विश्व व्यक्तिगत रैंक", "भारत व्यक्तिगत रैंक", "मध्य प्रदेश व्यक्तिगत रैंक", "भोपाल व्यक्तिगत रैंक"] },
  { path: "hi/bhopal-top-100.html", scope: "bhopal", count: 3, labels: ["रैंक"], stacked: true }
];
const rankFieldForTest = {
  world: profile => profile.rank_global_personal_2026,
  india: profile => profile.rank_india_personal_2026,
  "madhya-pradesh": profile => profile.rank_madhya_pradesh_personal_2026,
  bhopal: profile => profile.rank_bhopal_personal_2026
};
const rankKeysForTest = ["world", "india", "madhya-pradesh", "bhopal"];
for (const item of fourRankDirectoryCases) {
  const html = fs.readFileSync(new URL("../" + item.path, import.meta.url), "utf8");
  const headers = html.match(/<thead[\s\S]*?<\/thead>/)?.[0] || "";
  for (const label of item.labels) assert.ok(headers.includes(label), item.path + " must show " + label + ".");
  const rows = [...html.matchAll(/<tr class="ranking-row"[\s\S]*?<\/tr>/g)].map(match => match[0]);
  assert.equal(rows.length, item.count, item.path + " must retain every reviewed directory entry.");
  if (item.stacked) {
    assert.ok(html.includes('id="ranking-rank-filter"'), item.path + " must offer rank-scope filters.");
    assert.ok(html.includes('id="ranking-empty-state"'), item.path + " must explain empty rank views.");
    for (const scope of ["all", "world", "india", "madhya-pradesh", "bhopal"]) {
      assert.ok(html.includes('data-rank-scope="' + scope + '"'), item.path + " must include " + scope + " rank filter.");
    }
  }
  for (const row of rows) {
    const href = row.match(/class="person-link" href="([^"]+)"/)?.[1] || "";
    const slug = decodeURIComponent(href.split("/").pop().replace(/\.html?$/i, ""));
    const person = published.find(profile => profile.slug === slug);
    assert.ok(person, item.path + " must link to a published person: " + slug);
    if (item.stacked) {
      const entries = [...row.matchAll(/<span class="rank-entry" data-rank-key="([^"]+)" data-rank-value="([^"]*)"[^>]*>[\s\S]*?<strong class="rank-value(?: rank-number)?">([^<]*)<\/strong><\/span>/g)];
      assert.equal(entries.length, 4, item.path + " must show four stacked rank entries for " + slug + ".");
      const byKey = new Map(entries.map(match => [match[1], match]));
      for (const key of rankKeysForTest) {
        const entry = byKey.get(key);
        assert.ok(entry, item.path + " must show the " + key + " rank for " + slug + ".");
        const numeric = Number(rankFieldForTest[key](person));
        const expected = Number.isInteger(numeric) && numeric > 0 ? String(numeric) : "";
        assert.equal(entry[2], expected, item.path + " must use the reviewed " + key + " rank for " + slug + ".");
        assert.equal(entry[3], expected ? "#" + expected : "—", item.path + " must render missing ranks as a dash, not zero.");
      }
    } else {
      const cells = [...row.matchAll(/<td class="([^"]*rank-cell[^"]*)" data-rank-key="([^"]+)" data-rank-value="([^"]*)"[^>]*>([^<]*)<\/td>/g)];
      assert.equal(cells.length, 4, item.path + " must render exactly four rank cells for " + slug + ".");
      const byKey = new Map(cells.map(match => [match[2], match]));
      for (const key of rankKeysForTest) {
        const cell = byKey.get(key);
        assert.ok(cell, item.path + " must show the " + key + " rank for " + slug + ".");
        const numeric = Number(rankFieldForTest[key](person));
        const expected = Number.isInteger(numeric) && numeric > 0 ? String(numeric) : "";
        assert.equal(cell[3], expected, item.path + " must use the reviewed " + key + " rank for " + slug + ".");
        assert.equal(cell[4], expected ? "#" + expected : "—", item.path + " must render missing ranks as a dash, not zero.");
        if (key === item.scope && expected) assert.equal(cell[3], expected, item.path + " must retain the numeric current personal rank as its sort value.");
      }
    }
  }
}
const rankingDirectoryScript = fs.readFileSync(new URL("../assets/ranking-directory.js", import.meta.url), "utf8");
assert.ok(rankingDirectoryScript.includes("function getRankValue(row,scope)") &&
  rankingDirectoryScript.includes("selectedRankScope") &&
  rankingDirectoryScript.includes("ranking-empty-state"),
  "The regional directory must filter and sort by the selected personal rank scope and explain empty views.");
const profileRankingScript = fs.readFileSync(new URL("../assets/profile.js", import.meta.url), "utf8");
assert.ok(profileRankingScript.includes("function renderProfileRankingSummary"), "Individual profiles must render a four-rank summary.");
assert.ok(profileRankingScript.includes('profile-ranking-summary'), "The four-rank summary must have a stable page anchor.");
assert.ok(profileRankingScript.includes("renderProfileRankingSummary(profile);"), "The four-rank summary must use each person's merged profile data.");


const homepageDirectoryRenderer = fs.readFileSync(new URL("../app.js", import.meta.url), "utf8");
assert.ok(homepageDirectoryRenderer.includes("visible = visible.slice(0, 50);"), "The Home directory must cap every geographic scope at 50 entries.");
assert.ok(homepageDirectoryRenderer.includes("profile.rank_india_personal_2026") &&
  homepageDirectoryRenderer.includes("profile.rank_global_personal_2026"),
  "The homepage rank selector must use person-level ranks rather than source-list ranks.");
const homepageRankBindings = [
  ["world", "World Personal Rank", "profile.rank_global_personal_2026"],
  ["india", "India Personal Rank", "profile.rank_india_personal_2026"],
  ["madhya-pradesh", "Madhya Pradesh Personal Rank", "profile.rank_madhya_pradesh_personal_2026"],
  ["bhopal", "Bhopal Personal Rank", "profile.rank_bhopal_personal_2026"]
];
assert.ok(homepageDirectoryRenderer.includes("const rankValueForScope = {"),
  "Homepage directory must centralise the four reviewed geographic rank fields.");
for (const [scope, label, field] of homepageRankBindings) {
  const property = scope === "madhya-pradesh" ? '"madhya-pradesh"' : scope;
  assert.ok(homepageDirectoryRenderer.includes(property + ": profile => " + field),
    "Homepage directory must map " + label + " to the reviewed person-level field.");
}
assert.ok(homepageDirectoryRenderer.includes("function makeGeographicRankStack(profile)") &&
  homepageDirectoryRenderer.includes("const scope = selectedRankScope;") &&
  homepageDirectoryRenderer.includes("const rankRecord = getHomepageRankRecord(profile, scope);") &&
  homepageDirectoryRenderer.includes("const value = rankRecord.value;") &&
  homepageDirectoryRenderer.includes("entry.dataset.rankKey = scope;") &&
  !homepageDirectoryRenderer.includes("rankScopes.forEach(scope =>"),
  "Homepage must render only one rank: the rank matching the selected geographic scope, with publisher source ranks kept distinct.");
assert.ok(homepageDirectoryRenderer.includes("const selectedRankColumnLabel = rankScopeNames[selectedRankScope] || rankScopeNames.bhopal"),
  "The Rank column heading must identify the currently selected geographic scope.");
assert.ok(homepageDirectoryRenderer.includes("Only source-backed ranks for the selected scope are shown.") &&
  homepageDirectoryRenderer.includes("Forbes India's 2026 list rank for Gautam Adani & family") &&
  homepageDirectoryRenderer.includes("Forbes Real-Time snapshot for 31 December 2026") &&
  homepageDirectoryRenderer.includes("गौतम अडानी का भारत #1") &&
  homepageDirectoryRenderer.includes("गौतम अडानी का World #27"),
  "Homepage notes must attribute Gautam Adani's India and World source ranks with their distinct valuation dates and scopes.");
assert.ok(homepageDirectoryRenderer.includes("Number.isInteger(value) && value > 0") &&
  homepageDirectoryRenderer.includes('"—"'),
  "Homepage directory must display unavailable ranks as a dash, never as zero.");
assert.ok(homepageDirectoryRenderer.includes('world: hindi ? "विश्व व्यक्तिगत रैंक" : "World Personal Rank"') &&
  homepageDirectoryRenderer.includes('india: hindi ? "भारत व्यक्तिगत रैंक" : "India Personal Rank"') &&
  homepageDirectoryRenderer.includes('"madhya-pradesh": hindi ? "मध्य प्रदेश व्यक्तिगत रैंक" : "Madhya Pradesh Personal Rank"') &&
  homepageDirectoryRenderer.includes('bhopal: hindi ? "भोपाल व्यक्तिगत रैंक" : "Bhopal Personal Rank"'),
  "Homepage directory must localise all four geographic rank labels.");

const rankViewRenderer = homepageDirectoryRenderer;
assert.ok(rankViewRenderer.includes('selectedRankScope = document.getElementById("home-rank-scope-filter") ? "bhopal" : "world"'),
  "The homepage must default to Bhopal ranks.");
assert.ok(rankViewRenderer.includes('data-home-rank-scope') &&
  rankViewRenderer.includes('button.dataset.homeRankScope'),
  "The homepage must use accessible scope filter buttons.");
assert.ok(rankViewRenderer.includes("const getHomepageRankRecord = (profile, scope) =>") &&
  rankViewRenderer.includes("personalValue !== null && hasDatedIndividualWealth(profile)") &&
  rankViewRenderer.includes("getHomepageRankRecord(profile, selectedRankScope).value !== null") &&
  rankViewRenderer.includes("const homepageProfiles = profiles.filter(profile =>") &&
  !rankViewRenderer.includes("profile.source_rankings && profile.source_rankings[scope]"),
  "Homepage visibility must require a reviewed personal rank backed by a dated, individually attributable estimate; publisher-only and global featured ranks must not stand in for personal eligibility.");
const gautamAdani = published.find(profile => profile.slug === "gautam-adani");
assert.ok(gautamAdani, "Gautam Adani's reviewed profile record must exist.");
assert.equal(gautamAdani.rank_india_2026, 1, "The Forbes India family-list rank remains separately recorded.");
assert.equal(gautamAdani.rank_global_2026, 27, "The dated Forbes Real-Time World rank remains separately recorded.");
assert.equal(gautamAdani.global_estimated_net_worth, "72.8 billion");
assert.equal(gautamAdani.global_net_worth_as_of_date, "2026-12-31");
assert.equal(gautamAdani.source_rankings.india.rank, 1);
assert.equal(gautamAdani.source_rankings.india.valuation_date, "2026-09-11");
assert.match(gautamAdani.source_rankings.india.wealth_scope, /family-shared/i);
assert.equal(gautamAdani.source_rankings.world.rank, 27);
assert.equal(gautamAdani.source_rankings.world.valuation_date, "2026-12-31");
assert.equal(gautamAdani.source_rankings.world.estimate_usd_billion, 72.8);
const adaniHomepageRank = scope => {
  const source = gautamAdani.source_rankings?.[scope];
  return source?.rank ?? null;
};
assert.equal(adaniHomepageRank("india"), 1, "India view must place Gautam Adani at source rank #1.");
assert.equal(adaniHomepageRank("world"), 27, "World view must place Gautam Adani at source rank #27.");
assert.equal(adaniHomepageRank("madhya-pradesh"), null, "Gautam Adani must not be included in Madhya Pradesh.");
assert.equal(adaniHomepageRank("bhopal"), null, "Gautam Adani must not be included in Bhopal.");
for (const field of ["rank_global_personal_2026","rank_india_personal_2026","rank_madhya_pradesh_personal_2026","rank_bhopal_personal_2026"]) {
  assert.ok(!Number.isInteger(gautamAdani[field]) || gautamAdani[field] <= 0,
    "Gautam Adani must not receive a fabricated personal rank for " + field + ".");
}
assert.deepEqual(gautamAdani.regional_rankings, {},
  "No unsupported Madhya Pradesh or Bhopal ranking may be inferred for Gautam Adani.");
assert.equal(gautamAdani.compare_eligible, false,
  "The family-linked wealth estimate must not be treated as an individual personal-wealth comparison.");
assert.ok(fs.existsSync(new URL("../gautam-adani.html", import.meta.url)) &&
  fs.existsSync(new URL("../hi/gautam-adani.html", import.meta.url)),
  "Gautam Adani's English and Hindi profile pages must remain reachable.");
assert.ok(!rankViewRenderer.includes('selectedRankScope === "all"') &&
  !rankViewRenderer.includes("rankScopeNames.all"),
  "The homepage rank selector must not contain an All-ranks state.");
assert.ok(rankViewRenderer.includes("getHomepageRankRecord(a, selectedRankScope).value - getHomepageRankRecord(b, selectedRankScope).value"),
  "The homepage must sort by the selected scope rank, including an explicitly attributed source rank.");
assert.ok(rankViewRenderer.includes('selectedRankScope = button.dataset.homeRankScope || "bhopal"') &&
  rankViewRenderer.includes("setRankScopeButtonState()"),
  "Changing a rank filter button must refresh the visible profiles and active state.");
assert.ok(rankViewRenderer.includes('selectedRankScope = "bhopal"'),
  "Clear filters must restore Bhopal ranks.");
for (const pagePath of ["index.html","hi/index.html"]) {
  const html = fs.readFileSync(new URL("../" + pagePath, import.meta.url), "utf8");
  const rankScopeOrder = [...html.matchAll(/data-home-rank-scope="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(rankScopeOrder, ["bhopal","madhya-pradesh","india","world"],
    pagePath + " must show Bhopal, Madhya Pradesh, India and World in that order.");
  assert.ok(!html.includes('data-home-rank-scope="all"'),
    pagePath + " must not offer an All-ranks option.");
  assert.match(html, /data-home-rank-scope="bhopal" aria-pressed="true"/,
    pagePath + " must mark Bhopal as the default active rank scope.");
  for (const id of ["home-rank-scope-filter","search-input","country-filter","industry-filter","gender-filter","age-filter","sort-filter","clear-filters","profile-grid","result-count"]) {
    assert.ok(html.includes('id="' + id + '"'), pagePath + " must expose " + id + " for the shared live directory.");
  }
  assert.ok(html.includes('src="/app.js"') || html.includes('src="/app.js?'),
    pagePath + " must load the shared directory renderer.");
}
assert.ok(!rankViewRenderer.includes("rankViewFilter") && !rankViewRenderer.includes("rank-view-filter"),
  "The old single-scope dropdown must be removed.");
const historicalRegional = JSON.parse(fs.readFileSync(new URL("../data/regional-wealth-history-2024.json", import.meta.url), "utf8"));
assert.equal(historicalRegional.source_list_year, 2024);
assert.equal(historicalRegional.article_published_date, "2025-10-02");
assert.equal(historicalRegional.records.length, 13, "The historical Hurun snapshot must retain all 13 names reported for Madhya Pradesh.");
assert.equal(historicalRegional.records.filter(item => item.city === "Indore").length, 10);
assert.equal(historicalRegional.records.filter(item => item.city === "Bhopal").length, 3);
assert.ok(historicalRegional.records.every(item => item.historical_net_worth_inr_crore > 0 &&
  item.wealth_scope.includes("historical") && item.profile_slug !== undefined),
  "Historical valuations must be explicit, attributed and separate from current personal wealth.");
const mpHistoricalHtml = fs.readFileSync(new URL("../madhya-pradesh-top-100.html", import.meta.url), "utf8");
const mpHistoricalHi = fs.readFileSync(new URL("../hi/madhya-pradesh-top-100.html", import.meta.url), "utf8");
const bhopalHistoricalHtml = fs.readFileSync(new URL("../bhopal-top-100.html", import.meta.url), "utf8");
const bhopalHistoricalHi = fs.readFileSync(new URL("../hi/bhopal-top-100.html", import.meta.url), "utf8");
assert.equal((mpHistoricalHtml.match(/data-historical-year="2024"/g) || []).length, 13,
  "MP directory must show 13 separate historical 2024 records.");
assert.equal((mpHistoricalHi.match(/data-historical-year="2024"/g) || []).length, 13,
  "Hindi MP directory must show 13 separate historical 2024 records.");
assert.equal((bhopalHistoricalHtml.match(/data-historical-year="2024"/g) || []).length, 3,
  "Bhopal directory must show the three historical 2024 Bhopal entries only.");
assert.equal((bhopalHistoricalHi.match(/data-historical-year="2024"/g) || []).length, 3,
  "Hindi Bhopal directory must show the three historical 2024 Bhopal entries only.");
for (const html of [mpHistoricalHtml, mpHistoricalHi, bhopalHistoricalHtml, bhopalHistoricalHi]) {
  assert.ok(html.includes(historicalRegional.source_url),
    "Historical regional wealth tables must expose their NDTV/Hurun evidence source.");
  assert.ok(html.includes("not current 2026") || html.includes("2026 की वर्तमान संपत्ति"),
    "Historical wealth tables must state that old estimates are not current 2026 valuations.");
}
console.log("Historical Madhya Pradesh/Bhopal 2024 source snapshot checks passed.");
