import assert from "node:assert/strict";
import { buildSnapshot, readSourceDatasets } from "./sync-intelligence.js";

const data = readSourceDatasets();
const snapshot = buildSnapshot(data);

assert.equal(data.countryDirectory.countries.length, 195, "The country baseline must remain 195.");
assert.equal((data.countryDirectory.additional_areas || []).length, 3, "Additional areas remain outside the 195-country baseline.");
assert.ok(data.people.length > 0 && data.companies.length > 0 && data.dossiers.length > 0);
assert.ok(snapshot.records.length > 0 && snapshot.sources.length > 0);
assert.ok(snapshot.valuations.length > 0, "Dated valuation records must be normalised.");
assert.ok(snapshot.manifest.counts.countries === 195);
assert.ok(snapshot.manifest.counts.additional_areas === 3);

const keys = new Set();
for (const record of snapshot.records) {
  const id = record.record_type + ":" + record.record_key;
  assert.ok(!keys.has(id), "Duplicate release record: " + id);
  keys.add(id);
  assert.doesNotMatch(record.payload_json, /"password"|"api_key"|"access_token"/i);
}
const sourceIds = new Set(snapshot.sources.map(source => source.source_id));
for (const source of snapshot.sources) assert.match(source.url, /^https:\/\//i);
for (const relation of snapshot.links) {
  assert.ok(keys.has(relation.record_type + ":" + relation.record_key));
  assert.ok(sourceIds.has(relation.source_id));
}
for (const ownership of snapshot.ownerships) {
  assert.ok(ownership.person_slug);
  assert.ok(ownership.company_slug);
}
for (const valuation of snapshot.valuations) {
  assert.ok(valuation.subject_key && valuation.as_of_date && valuation.unit);
}
assert.equal(snapshot.releaseId.length, 24);
assert.equal(snapshot.manifest.counts.people, data.people.length);
assert.equal(snapshot.manifest.counts.companies, data.companies.length);

const sudhirAgarwal = data.people.find(person => person.slug === "sudhir-agarwal");
assert.ok(sudhirAgarwal && sudhirAgarwal.estimated_net_worth === null);
assert.ok(snapshot.ownerships.some(item => item.person_slug === "sudhir-agarwal" && item.company_slug === "db-corp"));
const nitin = data.people.find(person => person.slug === "nitin-agrawal");
assert.ok(nitin && nitin.estimated_net_worth === null);
assert.ok(snapshot.ownerships.some(item => item.person_slug === "nitin-agrawal" && item.company_slug === "path-ltd"));

const unrankedLeaders = data.people.filter(person => person.directory_classification === "public_business_leader");
assert.equal(unrankedLeaders.length, 8, "Eight supplemental MP business leaders must remain represented in the source dataset.");
assert.ok(unrankedLeaders.every(person => person.compare_eligible === false && !person.rank_scope &&
  person.estimated_net_worth == null && person.rank_global_2026 == null && person.rank_india_2026 == null &&
  !person.regional_rankings?.madhya_pradesh_2026 && !person.regional_rankings?.bhopal_2026),
  "Unranked local business leaders must not be included in wealth estimates, scopes or rank positions.");


console.log("RICHLIST first-party data checks passed.");
console.log(JSON.stringify(snapshot.manifest.counts));
