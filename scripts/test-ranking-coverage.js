import assert from "node:assert/strict";
import fs from "node:fs";
import { buildRankingCoverage } from "../functions/_lib/ranking-coverage.js";

const rows = [
  { slug:"bhopal-one", name:"Bhopal One", status:"published", country:"India", state:"Madhya Pradesh", city:"Bhopal",
    regional_rankings:{bhopal_2026:1,madhya_pradesh_2026:1}, estimated_net_worth:"₹500 crore", as_of_date:"2026-09-24",
    wealth_scope:"Individual estimate", sources:[{url:"https://example.org/source"}] },
  { slug:"bhopal-two", name:"Bhopal Two", status:"published", country:"India", state:"Madhya Pradesh", city:"Bhopal",
    regional_rankings:{bhopal_2026:2,madhya_pradesh_2026:2}, estimated_net_worth:"₹400 crore", as_of_date:"2026-09-24",
    wealth_scope:"Joint family estimate", compare_eligible:false, sources:[{url:"https://example.org/source"}] },
  { slug:"mp-indore", name:"MP Indore", status:"published", country:"India", state:"Madhya Pradesh", city:"Indore",
    regional_rankings:{madhya_pradesh_2026:3,bhopal_2026:null}, sources:[{url:"https://example.org/role"}] },
  { slug:"india-one", name:"India One", status:"published", country:"India", rank_india_personal_2026:1,
    wealth_scope:"Individual", as_of_date:"2026-09-11", estimated_net_worth:"₹1,000 crore", sources:[{url:"https://example.org/wealth"}] },
  { slug:"world-one", name:"World One", status:"published", country:"United States", rank_global_personal_2026:1,
    rank_scope:"Global", estimated_net_worth:"USD 100 billion", as_of_date:"2026-12-30", sources:[{url:"https://example.org/wealth"}] },
  { slug:"draft-local", name:"Draft Local", status:"draft", country:"India", state:"Madhya Pradesh", city:"Bhopal",
    regional_rankings:{bhopal_2026:3,madhya_pradesh_2026:4}, sources:[{url:"https://example.org/source"}] },
  { slug:"fake-rank", name:"Fake Rank", status:"published", country:"India", state:"Madhya Pradesh", city:"Bhopal",
    regional_rankings:{bhopal_2026:"4",madhya_pradesh_2026:0}, sources:[{url:"https://example.org/source"}] }
];
const coverage = buildRankingCoverage(rows, 50);
const byKey = Object.fromEntries(coverage.scopes.map(scope => [scope.key, scope]));
assert.equal(coverage.target, 50);
assert.equal(coverage.publishedPeopleReviewed, 6);
assert.equal(byKey.bhopal.rankedCount, 1);
assert.equal(byKey.bhopal.fieldRankedCount, 2);
assert.equal(byKey.bhopal.excludedRankEntries, 1);
assert.equal(byKey.bhopal.remaining, 49);
assert.equal(byKey["madhya-pradesh"].rankedCount, 1);
assert.equal(byKey["madhya-pradesh"].fieldRankedCount, 3);
assert.equal(byKey["madhya-pradesh"].excludedRankEntries, 2);
assert.equal(byKey.india.rankedCount, 1);
assert.equal(byKey.world.rankedCount, 1);
assert.ok(!byKey.bhopal.candidates.some(person => person.slug === "draft-local"));
assert.ok(byKey.bhopal.candidates.some(person => person.slug === "fake-rank"));
assert.ok(!byKey.bhopal.candidates.some(person => person.slug === "bhopal-two"),
  "A record with an existing positive rank must not reappear as an unranked research lead.");
assert.equal(byKey.bhopal.excludedRanked.length, 1);
assert.equal(byKey.bhopal.excludedRanked[0].slug, "bhopal-two");
assert.equal(byKey.bhopal.excludedRanked[0].rank, 2);
assert.match(byKey.bhopal.excludedRanked[0].reason, /Family\/group-linked/);
assert.equal(byKey["madhya-pradesh"].excludedRanked.length, 2);
assert.ok(byKey["madhya-pradesh"].excludedRanked.some(person => person.slug === "mp-indore"),
  "A previously ranked profile without a dated wealth estimate belongs in the excluded-ranked audit, not the candidate queue.");
assert.equal(byKey.bhopal.ranked[0].rank, 1);
assert.ok(byKey.bhopal.ranked.every(person => Number.isInteger(person.rank) && person.rank > 0));
assert.equal(byKey.bhopal.candidates.find(person => person.slug === "fake-rank").hasWealthEstimate, false);
assert.equal(byKey.bhopal.ranked[0].slug, "bhopal-one");
assert.equal(buildRankingCoverage(rows, 500).target, 50);
const regionalResearchQueue = JSON.parse(
  fs.readFileSync(new URL("../data/regional-research-leads.json", import.meta.url), "utf8")
);
assert.equal(regionalResearchQueue.reviewed_at, "2027-01-01");
assert.equal(regionalResearchQueue.source.published_date, "2025-10-02");
assert.equal(regionalResearchQueue.candidates.length, 5);
const benchmark = regionalResearchQueue.current_regional_benchmark;
assert.equal(benchmark.reviewed_at, "2027-01-01");
assert.equal(benchmark.economic_entities_count, 11);
assert.equal(benchmark.named_people_count, 12);
assert.equal(benchmark.distribution.indore_entities, 6);
assert.equal(benchmark.distribution.bhopal_entities, 5);
assert.equal(benchmark.entries.length, 11);
assert.equal(benchmark.entries.reduce((total, entry) => total + entry.people.length, 0), 12);
assert.ok(benchmark.sources.length >= 2 && benchmark.sources.every(source => source.url.startsWith("https://")));
const jointBansal = benchmark.entries.find(entry => entry.entry_id === "bhopal-bansal-family");
assert.deepEqual(jointBansal.people, ["Anil Bansal", "Sunil Bansal"]);
assert.equal(jointBansal.source_national_rank, 1139);
assert.match(jointBansal.scope_note, /one joint family wealth estimate/i);
for (const entry of benchmark.entries) {
  assert.ok(entry.people.length > 0 && entry.company && entry.city);
  assert.ok(Number.isInteger(entry.source_national_rank) && entry.source_national_rank > 0);
  assert.ok(entry.profile_slugs.length > 0);
  assert.ok(!("estimated_net_worth" in entry) && !("rank" in entry) && !("regional_rankings" in entry),
    "Source-list benchmarks must not be converted into RICHLIST net-worth or local-rank fields.");
}
assert.equal(
  new Set(regionalResearchQueue.candidates.map(candidate => candidate.candidate_id)).size,
  regionalResearchQueue.candidates.length,
  "Historical research candidates must have unique stable IDs."
);
for (const candidate of regionalResearchQueue.candidates) {
  assert.ok(candidate.name && candidate.company, "Every historical lead needs a name and business disambiguator.");
  assert.equal(candidate.city, "Indore");
  assert.equal(candidate.state, "Madhya Pradesh");
  assert.ok(["historical_research_candidate", "archival_deceased_record"].includes(candidate.status));
  assert.ok([
    "needs_primary_source",
    "ambiguous_name_collision",
    "primary_source_confirmed",
    "secondary_source_confirmed",
    "deceased_primary_source_confirmed"
  ].includes(candidate.identity_status));
  assert.ok(Array.isArray(candidate.evidence_sources) && candidate.evidence_sources.length > 0);
  assert.ok(candidate.evidence_sources.every(source => source.url.startsWith("https://")));
  assert.ok(!("estimated_net_worth" in candidate), "Research leads must not receive a copied wealth estimate.");
  assert.ok(!("wealth_estimate_value" in candidate), "Research leads must not receive a numeric wealth value.");
  assert.ok(!("rank" in candidate) && !("regional_rankings" in candidate),
    "Research leads must not be assigned a current wealth rank.");
}
const deceasedLead = regionalResearchQueue.candidates.find(candidate =>
  candidate.candidate_id === "shyamsunder-mundhra-ujjas-energy"
);
assert.equal(deceasedLead?.status, "archival_deceased_record");
assert.equal(deceasedLead?.identity_status, "deceased_primary_source_confirmed");
assert.equal(deceasedLead?.historical_event_date, "2026-02-01");
assert.equal(deceasedLead?.current_rank_eligibility, "excluded_deceased");
assert.ok(deceasedLead.evidence_sources.some(source => source.source_type === "primary_death_disclosure"));

const ambiguousLead = regionalResearchQueue.candidates.find(candidate =>
  candidate.candidate_id === "vinod-kumar-agarwal-gr-infra"
);
assert.equal(ambiguousLead?.identity_status, "ambiguous_name_collision");
assert.match(ambiguousLead.review_note, /do not merge/i);


const adminScript = fs.readFileSync(new URL("../assets/admin.js", import.meta.url), "utf8");
assert.ok(adminScript.includes("/data/regional-research-leads.json"),
  "Admin coverage must load the separate historical research queue.");
assert.ok(adminScript.includes("2026 Madhya Pradesh source-list benchmark"),
  "Admin coverage must show the current 2026 MP/Bhopal source-list benchmark.");
assert.ok(adminScript.includes("source_national_rank") && adminScript.includes("source_policy"),
  "The Admin benchmark must label source-list ranks and their limitations.");
assert.ok(adminScript.includes("Historical Indore research leads"),
  "Admin coverage must label the historical lead section clearly.");
assert.ok(adminScript.includes("individually attributable personal wealth is not established"),
  "Admin coverage must distinguish historical research records from eligible current ranks.");
assert.match(coverage.policy, /dated net-worth estimate/);
assert.match(coverage.policy, /family\/group-linked/i);
console.log("RICHLIST four-scope ranking coverage and historical lead tests passed.");
