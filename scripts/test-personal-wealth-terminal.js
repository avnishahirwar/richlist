import assert from "node:assert/strict";
import {
  buildPersonalWealthRecord,
  filterPersonalWealthRecords,
  getNetWorth,
  getPublicAge
} from "../assets/personal-wealth-terminal.js";

const now = new Date("2026-12-30T00:00:00.000Z");
const profile = {
  slug: "sample-person",
  name: "Sample Person",
  profile_type: "person",
  country: "United States",
  gender: "Female",
  position: "Founder",
  organization: "Sample Group",
  industry: "Technology",
  source_of_wealth: "Founder equity",
  income_status: "Personal income not publicly disclosed.",
  rank_global_2026: 9,
  rank_global_personal_2026: 7,
  rank_india_personal_2026: 13,
  rank_madhya_pradesh_personal_2026: 4,
  rank_bhopal_personal_2026: 2,
  rank_global_personal_2026: 7,
  rank_india_personal_2026: 13,
  rank_madhya_pradesh_personal_2026: 4,
  rank_bhopal_personal_2026: 2,
  currency: "USD",
  estimated_net_worth: "10 billion",
  as_of_date: "2026-12-27",
  wealth_scope: "Dated third-party estimate.",
  date_of_birth: "1980-04-10",
  date_of_birth_status: "verified",
  date_of_birth_source: { url: "https://example.com/bio" },
  global_realtime_snapshot: {
    net_worth_usd_billion: 10.5,
    currency: "USD",
    as_of_date: "2026-12-29",
    as_of_time_ist: "17:00 IST",
    source_name: "Public ranking snapshot",
    source_url: "https://example.com/snapshot",
    daily_change_usd_million: 1200,
    daily_change_percent: 1.2,
    comparison_basis: "Previous trading close."
  },
  companies: ["Sample Group"]
};
const dossier = {
  slug: "sample-person",
  name: "Sample Person",
  region: "Global",
  reviewed_at: "2026-12-27",
  headline: "Source-led personal research.",
  executive_snapshot: "Personal snapshot.",
  wealth_creation: "Founder equity.",
  ownership_findings: [{
    company_slug: "sample-company",
    scope: "Listed company beneficial ownership",
    finding: "A disclosed ownership position.",
    as_of: "2026-09-30",
    interpretation: "Not liquid cash.",
    source_url: "https://example.com/ownership"
  }],
  research_sections: [{ title: "Capital vs income", body: "Separate wealth from income." }],
  limitations: ["No personal income figure is inferred."],
  sources: [{ title: "Public source", publisher: "Example", url: "https://example.com/research" }]
};
const companies = [{
  slug: "sample-company",
  name: "Sample Holdings Ltd.",
  listing: "NASDAQ: SAMP",
  industry: "Technology",
  connections: [{ person_slug: "sample-person", source_url: "https://example.com/ownership" }]
}];

const built = buildPersonalWealthRecord(dossier, profile, companies, now);
assert.equal(built.name, "Sample Person");
assert.equal(built.rank.label, "World Personal #7");
assert.deepEqual(built.rankings.map(item => item.label), [
  "World Personal #7", "India Personal #13", "MP Personal #4", "Bhopal Personal #2"
]);
assert.equal(built.netWorth.display, "USD 10.5B", "A valid dated daily snapshot should take precedence over an older profile estimate.");
assert.equal(built.netWorth.dailyChange.direction, "up");
assert.equal(built.netWorth.dailyChange.amountUsd, "+$1.20B");
assert.equal(built.netWorth.dailyChange.percentLabel, "+1.20%");
assert.equal(built.age.value, 46);
assert.equal(built.age.dateOfBirth, "1980-04-10");
assert.equal(built.holdings[0].companyName, "Sample Holdings Ltd.");
assert.equal(built.holdings[0].ticker, "NASDAQ: SAMP");
assert.equal(built.holdings[0].kind, "disclosed_holding");
assert.equal(built.associatedBusinesses[0], "Sample Group");
assert.equal(built.profileUrl, "/sample-person");

const filtered = filterPersonalWealthRecords([
  built,
  { ...built, slug: "india-person", name: "India Person", region: "India", rank: { value: 2, label: "India #2" }, netWorth: { dailyChange: null } }
], { region: "Global", query: "sample", sort: "rank" });
assert.equal(filtered.length, 1);
assert.equal(filtered[0].slug, "sample-person");

const unverified = getPublicAge({
  profile_type: "person",
  date_of_birth: "1980-04-10",
  date_of_birth_status: "not_verified",
  date_of_birth_source: { url: "https://example.com/weak" }
}, now);
assert.equal(unverified.value, null, "Unverified birth dates must never be surfaced as age.");
assert.equal(unverified.dateOfBirth, null);

const reportedAge = getPublicAge({
  profile_type: "person",
  date_of_birth_status: "age_reported_only",
  reported_age: 69,
  reported_age_as_of: "2026-12-26",
  reported_age_source: { url: "https://example.com/age" }
}, now);
assert.equal(reportedAge.value, 69);
assert.equal(reportedAge.dateOfBirth, null, "A reported age must not be converted into a guessed DOB.");

const family = getPublicAge({
  profile_type: "family_wealth_group",
  date_of_birth: "1980-04-10",
  date_of_birth_status: "verified",
  date_of_birth_source: { url: "https://example.com/bio" }
}, now);
assert.equal(family.value, null, "A group profile must never inherit one member's age.");
const familyWorth = getNetWorth({
  profile_type: "family_wealth_group",
  currency: "USD",
  estimated_net_worth: "100 billion",
  global_realtime_snapshot: profile.global_realtime_snapshot,
  wealth_scope: "Combined family estimate; not attributable to one individual."
}, dossier);
assert.equal(familyWorth.amount, null, "Joint family wealth must never be counted as one person's net worth.");
assert.equal(familyWorth.dailyChange, null, "Family wealth must not inherit an individual daily market movement.");
assert.equal(familyWorth.kind, "family_or_group_estimate");
const unpricedIndividual = getNetWorth({
  profile_type: "person",
  compare_eligible: false,
  estimated_net_worth: null,
  wealth_scope: "No independently attributable personal net-worth estimate is published."
}, dossier);
assert.equal(unpricedIndividual.kind, "undisclosed", "An unpriced person must not be mislabeled as a family fortune.");
assert.equal(unpricedIndividual.display, "Not publicly disclosed");
const familyWorth = getNetWorth({
  profile_type: "family_wealth_group",
  currency: "USD",
  estimated_net_worth: "100 billion",
  global_realtime_snapshot: profile.global_realtime_snapshot,
  wealth_scope: "Combined family estimate; not attributable to one individual."
}, dossier);
assert.equal(familyWorth.amount, null, "Joint family wealth must never be counted as one person's net worth.");
assert.equal(familyWorth.dailyChange, null, "Family wealth must not inherit an individual daily market movement.");
assert.equal(familyWorth.kind, "family_or_group_estimate");

const incompleteSnapshot = getNetWorth({
  estimated_net_worth: "10 billion",
  currency: "USD",
  as_of_date: "2026-12-27",
  global_realtime_snapshot: { net_worth_usd_billion: 10.5, currency: "USD", as_of_date: "2026-12-29", source_url: "not-a-source" }
}, dossier);
assert.equal(incompleteSnapshot.kind, "dated_estimate", "A snapshot without a valid source must not be treated as a daily market figure.");
assert.equal(incompleteSnapshot.dailyChange, null);

const invalidDossier = buildPersonalWealthRecord({ slug: "another" }, profile, companies, now);
assert.equal(invalidDossier, null);

console.log("RICHLIST personal wealth terminal tests passed.");
