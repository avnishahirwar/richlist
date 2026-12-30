import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  numberValue,
  filterProfiles,
  wealthValue,
  rankInfo,
  isIndividuallyComparable,
  comparisonMetrics
} from "../assets/compare-core.js";

assert.equal(numberValue("1,234.5"), 1234.5);
assert.equal(numberValue("0"), 0);
assert.equal(numberValue("-1"), null);
assert.equal(numberValue("not a number"), null);

const profiles = JSON.parse(readFileSync(new URL("../data/billionaires.json", import.meta.url), "utf8"));
const published = profiles.filter(profile => profile && profile.status === "published");
const all = filterProfiles(profiles, { scope: "all" });

assert.equal(all.length, published.length, "All lists must include every published profile.");
assert.ok(all.some(profile => profile.compare_eligible === false), "All lists must keep published non-comparable profiles selectable.");
assert.ok(all.some(profile => !rankInfo(profile, "all")), "All lists must keep unranked published profiles selectable.");
assert.ok(all.some(profile => profile.currency === "USD") && all.some(profile => profile.currency === "INR"),
  "The all-profile list must not filter profiles by the user's input currency.");

for (const scope of ["global","india","mp","bhopal"]) {
  const scoped = filterProfiles(profiles, { scope });
  assert.ok(scoped.length > 0, "The " + scope + " scope should return reviewed ranked profiles.");
  assert.ok(scoped.every(profile => rankInfo(profile, scope)), "The " + scope + " scope must include only profiles ranked in that list.");
}

const family = published.find(profile => profile.profile_type === "family_wealth_group") ||
  published.find(profile => profile.compare_eligible === false && /joint family|combined family/i.test(profile.wealth_scope || ""));
assert.ok(family, "The dataset must retain a joint-family example for comparison eligibility tests.");
assert.equal(isIndividuallyComparable(family), false, "Combined family estimates must never be plotted as individual wealth.");

const individual = published.find(profile => isIndividuallyComparable(profile) && wealthValue(profile));
assert.ok(individual, "The dataset must contain a published individually attributable comparison value.");
assert.ok(wealthValue(individual).value > 0, "Individual comparison values must be positive.");
const sameCurrency = comparisonMetrics(individual, 10, individual.currency, "all");
assert.equal(sameCurrency.sameCurrency, true);
assert.ok(Number.isFinite(sameCurrency.difference));
assert.ok(Number.isFinite(sameCurrency.ratio));

const differentCurrencyCode = individual.currency === "INR" ? "USD" : "INR";
const differentCurrency = comparisonMetrics(individual, 10, differentCurrencyCode, "all");
assert.equal(differentCurrency.worth.currency, individual.currency);
assert.equal(differentCurrency.sameCurrency, false);
assert.equal(differentCurrency.difference, null);
assert.equal(differentCurrency.ratio, null);

const searchable = published.find(profile => profile.name);
const searched = filterProfiles(profiles, { scope: "all", query: searchable.name });
assert.ok(searched.some(profile => profile.slug === searchable.slug), "Search must find a published person by name.");

const byGender = published.find(profile => profile.gender && profile.gender !== "Not publicly disclosed");
assert.ok(filterProfiles(profiles, { scope: "all", gender: byGender.gender }).every(profile => profile.gender === byGender.gender));

const ui = readFileSync(new URL("../assets/compare.js", import.meta.url), "utf8");
assert.ok(ui.includes("buildReportCharts") && ui.includes("compare-chart-svg"),
  "The report must render chart SVGs below the comparison form.");
assert.ok(ui.startsWith("import { numberValue,") && ui.includes("numberValue(amountInput.value)"),
  "The comparison form must import and use the validated numeric input parser on submit.");
assert.ok(ui.includes("filterProfiles(profiles") && !ui.includes("wealth.currency !== currency"),
  "Profile discovery must include all currencies in All lists.");
assert.ok(ui.includes('noMatch:"No published profiles match the selected filters."') &&
  ui.includes('noMatch:"चुने गए फ़िल्टर से मेल खाती कोई प्रकाशित प्रोफ़ाइल नहीं मिली।"'),
  "Empty search states must describe active filters, not imply currency-based exclusion.");
assert.ok(ui.includes("report.chartsHtml") && ui.includes("scrollIntoView"),
  "The report must include its charts in exported HTML and scroll into view.");

for (const path of ["../compare.html", "../hi/compare.html"]) {
  const html = readFileSync(new URL(path, import.meta.url), "utf8");
  assert.ok(html.includes('id="comparison-profiles-count"'), path + " must show the published profile count.");
  assert.ok(html.includes('size="12"'), path + " must provide a taller profile selector.");
  assert.ok(html.includes('type="module" src="/assets/compare.js'), path + " must load the shared comparison module.");
}

console.log("RICHLIST comparison directory and chart tests passed.");
