import assert from "node:assert/strict";
import fs from "node:fs";

const records = JSON.parse(fs.readFileSync(new URL("../data/billionaires.json", import.meta.url), "utf8"));
const published = records.filter(profile => profile.status === "published");

const rankingScript = fs.readFileSync(new URL("../assets/ranking-directory.js", import.meta.url), "utf8");

const globalTop100 = published.filter(profile =>
  profile.rank_scope === "Global" && Number(profile.rank_global_2026) > 0 && Number(profile.rank_global_2026) <= 100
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

assert.equal(globalTop100.length, 20, "World directory should contain twenty currently source-reviewed profiles.");
assert.equal(indiaTop100.length, 20, "India directory should contain twenty currently source-reviewed profiles.");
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
for (const path of ["madhya-pradesh-top-100.html","bhopal-top-100.html","hi/madhya-pradesh-top-100.html","hi/bhopal-top-100.html"]) {
  const html = fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
  assert.ok(html.includes('data-age="59" data-age-band="50-59"'), path + " must show the officially disclosed age.");
  assert.ok(html.includes("59 " + (path.startsWith("hi/") ? "वर्ष" : "years")), path + " must render the correct age label.");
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



const regionalPages = [
  ["global-top-100.html", 20, "Age"],
  ["india-top-100.html", 20, "Age"],
  ["madhya-pradesh-top-100.html", 12, "Age"],
  ["bhopal-top-100.html", 6, "Age"],
  ["hi/global-top-100.html", 20, "आयु"],
  ["hi/india-top-100.html", 20, "आयु"],
  ["hi/madhya-pradesh-top-100.html", 12, "आयु"],
  ["hi/bhopal-top-100.html", 6, "आयु"]
];

for (const [path, expectedRows, ageHeading] of regionalPages) {
  const html = fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
  assert.ok(html.includes('id="ranking-age"'), path + " needs an age-range filter.");
  assert.ok(html.includes('id="ranking-sort"'), path + " needs age sorting.");
  assert.ok(html.includes("assets/age.js"), path + " must use the shared source-aware age helper.");
  assert.ok(html.includes('<th scope="col">' + ageHeading + '</th>'), path + " needs an age column.");
  assert.equal((html.match(/class="ranking-age"/g) || []).length, expectedRows, path + " must show an age value for every published row.");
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


const profileRoutePages = [
  "global-top-100.html","india-top-100.html","madhya-pradesh-top-100.html","bhopal-top-100.html",
  "hi/global-top-100.html","hi/india-top-100.html","hi/madhya-pradesh-top-100.html","hi/bhopal-top-100.html"
];
for (const directoryPage of profileRoutePages) {
  const html = fs.readFileSync(new URL("../" + directoryPage, import.meta.url), "utf8");
  const rows = [...html.matchAll(/<tr class="ranking-row"[\s\S]*?<\/tr>/gi)].map(match => match[0]);
  for (const row of rows) {
    const link = row.match(/<a class="person-link" href="([^"]+)">/i);
    assert.ok(link, directoryPage + " must give every profile a link.");
    const slug = decodeURIComponent(link[1].split("/").pop().replace(/\.html?$/i, ""));
    assert.ok(published.some(profile => profile.slug === slug), directoryPage + " links to a published profile: " + slug);
    assert.ok(fs.existsSync(new URL("../" + slug + ".html", import.meta.url)), slug + " must have an English profile page.");
    assert.ok(fs.existsSync(new URL("../hi/" + slug + ".html", import.meta.url)), slug + " must have a Hindi profile page.");
  }
}
for (const profile of published.filter(item => item.profile_type === "family_wealth_group")) {
  assert.equal(profile.compare_eligible, false, profile.slug + " family wealth must not be compared as one individual's assets.");
}

console.log("Geographic rankings, profile routes, Hindi metadata and family-wealth safeguards passed.");
