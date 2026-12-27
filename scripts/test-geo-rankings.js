import assert from "node:assert/strict";
import fs from "node:fs";

const records = JSON.parse(fs.readFileSync(new URL("../data/billionaires.json", import.meta.url), "utf8"));
const published = records.filter(profile => profile.status === "published");

const rankingScript = fs.readFileSync(new URL("../assets/ranking-directory.js", import.meta.url), "utf8");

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

assert.equal(globalTop100.length, 12, "The source-reviewed World Top 100 inventory currently contains twelve profiles.");
assert.equal(indiaTop100.length, 12, "The source-reviewed India Top 100 inventory currently contains twelve profiles.");
assert.equal(madhyaPradesh.length, 10, "Only independently rankable Madhya Pradesh records receive a regional rank.");
assert.equal(bhopal.length, 5, "Only independently rankable Bhopal records receive a city rank.");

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


const regionalPages = [
  ["global-top-100.html", 12, "Age"],
  ["india-top-100.html", 12, "Age"],
  ["madhya-pradesh-top-100.html", 12, "Age"],
  ["bhopal-top-100.html", 6, "Age"],
  ["hi/global-top-100.html", 12, "आयु"],
  ["hi/india-top-100.html", 12, "आयु"],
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


const nitin = published.find(profile => profile.slug === "nitin-agrawal");
assert.ok(nitin, "Nitin Agrawal's source-reviewed profile is required.");
assert.equal(nitin.rank_india_2026, 1139);
assert.equal(nitin.regional_rankings.madhya_pradesh_2026, null);
assert.equal(nitin.city, "Indore");
assert.equal(nitin.estimated_net_worth, undefined, "Do not publish an unsupported current wealth figure.");

const sudhir = published.find(profile => profile.slug === "sudhir-agarwal");
assert.ok(sudhir, "Sudhir Agarwal's separate DB Corp profile is required.");
assert.equal(sudhir.organization, "D.B. Corp Ltd");
assert.equal(sudhir.regional_rankings.bhopal_2026, null);
assert.notEqual(sudhir.slug, "sudhir-kumar-agarwal", "Do not merge two different people named Sudhir Agarwal.");

for (const slug of ["nitin-agrawal", "sudhir-agarwal"]) {
  for (const path of [slug + ".html", "hi/" + slug + ".html"]) {
    const html = fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
    assert.ok(html.includes('data-profile-slug="' + slug + '"'), path + " must resolve the requested person profile.");
    assert.ok(html.includes('name="robots" content="index,follow"'), path + " must be indexable.");
  }
}
const mpHtml = fs.readFileSync(new URL("../madhya-pradesh-top-100.html", import.meta.url), "utf8");
const bhopalHtml = fs.readFileSync(new URL("../bhopal-top-100.html", import.meta.url), "utf8");
const findPersonRow = (html, slug) => html.split('<tr class="ranking-row"').slice(1)
  .map(part => '<tr class="ranking-row"' + part.split("</tr>")[0] + "</tr>")
  .find(row => row.includes('href="./' + slug + '"') || row.includes('href="./' + slug + '.html"'));
assert.ok(findPersonRow(mpHtml, "nitin-agrawal")?.includes('<td class="rank-number">#—</td>'));
assert.ok(findPersonRow(mpHtml, "sudhir-agarwal")?.includes('<td class="rank-number">#—</td>'));
assert.ok(findPersonRow(bhopalHtml, "sudhir-agarwal")?.includes('<td class="rank-number">#—</td>'));

const profileScript = fs.readFileSync(new URL("../assets/profile.js", import.meta.url), "utf8");
assert.ok(profileScript.includes("supplementalProfiles"), "Static source-reviewed profiles must remain accessible when the D1 release is behind.");

const globalHtml = fs.readFileSync(new URL("../global-top-100.html", import.meta.url), "utf8");
for (const [age, label] of [[55,"55 years"],[62,"62 years"],[42,"42 years"],[53,"53 years"]]) {
  assert.ok(globalHtml.includes('data-age="' + age + '"'), "Global list must include source-derived age " + age + ".");
  assert.ok(globalHtml.includes(label), "Global list must render source-derived age label " + label + ".");
}

console.log("Geographic rankings, Hindi metadata and personal-comparison eligibility tests passed.");
