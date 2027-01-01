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
  { slug:"mars-individual", name:"Mars Individual", status:"published", country:"United States", rank_global_personal_2026:2,
    rank_scope:"Global", estimated_net_worth:"USD 50 billion", as_of_date:"2026-12-27",
    wealth_scope:"Forbes Real-Time individual estimate; the reported fortune is associated with an individual stake in a family-owned business.",
    compare_eligible:true, sources:[{url:"https://example.org/mars-wealth"}] },
  { slug:"draft-local", name:"Draft Local", status:"draft", country:"India", state:"Madhya Pradesh", city:"Bhopal",
    regional_rankings:{bhopal_2026:3,madhya_pradesh_2026:4}, sources:[{url:"https://example.org/source"}] },
  { slug:"fake-rank", name:"Fake Rank", status:"published", country:"India", state:"Madhya Pradesh", city:"Bhopal",
    regional_rankings:{bhopal_2026:"4",madhya_pradesh_2026:0}, sources:[{url:"https://example.org/source"}] }
];
const coverage = buildRankingCoverage(rows, 50);
const byKey = Object.fromEntries(coverage.scopes.map(scope => [scope.key, scope]));
assert.equal(coverage.target, 50);
assert.equal(coverage.publishedPeopleReviewed, 7);
assert.equal(byKey.bhopal.rankedCount, 1);
assert.equal(byKey.bhopal.fieldRankedCount, 2);
assert.equal(byKey.bhopal.excludedRankEntries, 1);
assert.equal(byKey.bhopal.remaining, 49);
assert.equal(byKey["madhya-pradesh"].rankedCount, 1);
assert.equal(byKey["madhya-pradesh"].fieldRankedCount, 3);
assert.equal(byKey["madhya-pradesh"].excludedRankEntries, 2);
assert.equal(byKey.india.rankedCount, 1);
assert.equal(byKey.world.rankedCount, 2);
assert.equal(byKey.world.ranked[1].slug, "mars-individual");
assert.ok(!byKey.world.candidates.some(person => person.slug === "mars-individual"));
assert.ok(!byKey.bhopal.candidates.some(person => person.slug === "draft-local"));
assert.ok(byKey.bhopal.candidates.some(person => person.slug === "fake-rank"));
assert.ok(byKey.bhopal.candidates.some(person => person.slug === "bhopal-two"));
assert.equal(byKey.bhopal.ranked[0].rank, 1);
assert.ok(byKey.bhopal.ranked.every(person => Number.isInteger(person.rank) && person.rank > 0));
assert.equal(byKey.bhopal.candidates.find(person => person.slug === "fake-rank").hasWealthEstimate, false);
assert.ok(byKey.bhopal.candidates.find(person => person.slug === "bhopal-two").familyLinked);
assert.match(byKey.bhopal.candidates.find(person => person.slug === "bhopal-two").excludedRankReason, /Family\/group-linked/);
assert.equal(byKey.bhopal.ranked[0].slug, "bhopal-one");
assert.equal(buildRankingCoverage(rows, 500).target, 50);
const regionalResearchQueue = JSON.parse(
  fs.readFileSync(new URL("../data/regional-research-leads.json", import.meta.url), "utf8")
);
assert.equal(regionalResearchQueue.reviewed_at, "2027-01-01");
assert.equal(regionalResearchQueue.source.published_date, "2025-10-02");
assert.equal(regionalResearchQueue.candidates.length, 5);
assert.equal(
  new Set(regionalResearchQueue.candidates.map(candidate => candidate.candidate_id)).size,
  regionalResearchQueue.candidates.length,
  "Historical research candidates must have unique stable IDs."
);
for (const candidate of regionalResearchQueue.candidates) {
  assert.ok(candidate.name && candidate.company, "Every historical lead needs a name and business disambiguator.");
  assert.equal(candidate.city, "Indore");
  assert.equal(candidate.state, "Madhya Pradesh");
  assert.equal(candidate.status, "historical_research_candidate");
  assert.ok(["needs_primary_source", "ambiguous_name_collision"].includes(candidate.identity_status));
  assert.ok(!("estimated_net_worth" in candidate), "Historical leads must not receive an invented wealth estimate.");
  assert.ok(!("wealth_estimate_value" in candidate), "Historical leads must not receive a numeric wealth value.");
  assert.ok(!("rank" in candidate) && !("regional_rankings" in candidate),
    "Historical leads must not be assigned a current wealth rank.");
}
const ambiguousLead = regionalResearchQueue.candidates.find(candidate =>
  candidate.candidate_id === "vinod-kumar-agarwal-gr-infra"
);
assert.equal(ambiguousLead?.identity_status, "ambiguous_name_collision");
assert.match(ambiguousLead.review_note, /do not merge/i);


const adminScript = fs.readFileSync(new URL("../assets/admin.js", import.meta.url), "utf8");
assert.ok(adminScript.includes("/data/regional-research-leads.json"),
  "Admin coverage must load the separate historical research queue.");
assert.ok(adminScript.includes("Historical Indore research leads"),
  "Admin coverage must label the historical lead section clearly.");
assert.ok(adminScript.includes("not current RICHLIST wealth ranks"),
  "Admin coverage must distinguish historical leads from current ranks.");
assert.match(coverage.policy, /dated net-worth estimate/);
assert.match(coverage.policy, /family\/group-linked/i);
console.log("RICHLIST four-scope ranking coverage and historical lead tests passed.");
