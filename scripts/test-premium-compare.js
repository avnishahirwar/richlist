import assert from "node:assert/strict";
import { buildComparison } from "../functions/_lib/premium_compare.js";

const sample = [
  {
    slug: "global-one",
    name: "Global One",
    status: "published",
    rank_scope: "Global",
    rank_global_2026: 1,
    estimated_net_worth: "100 billion",
    currency: "USD",
    as_of_date: "2026-12-27",
    country: "United States",
    sources: [
      {
        title: "Official source",
        publisher: "Publisher",
        url: "https://example.com/source"
      }
    ]
  },
  {
    slug: "india-one",
    name: "India One",
    status: "published",
    rank_scope: "India",
    rank_india_2026: 1,
    estimated_net_worth: "50 billion",
    currency: "USD",
    as_of_date: "2026-09-11",
    country: "India",
    sources: []
  },
  { slug: "draft-person", name: "Draft", status: "draft" }
];

const result = buildComparison(sample, ["global-one", "india-one"]);
assert.equal(result.count, 2);
assert.equal(result.profiles[0].rankScope.label, "Global");
assert.equal(result.profiles[1].rankScope.label, "India");
assert.equal(result.profiles[0].sources[0].url, "https://example.com/source");
assert.throws(
  () => buildComparison(sample, ["global-one"]),
  /between 2 and 4/
);
assert.throws(
  () => buildComparison(sample, ["global-one", "global-one"]),
  /only once/
);
assert.throws(
  () => buildComparison(sample, ["global-one", "draft-person"]),
  /not currently published/
);
assert.throws(
  () => buildComparison(sample, ["global-one", "https://bad.example"]),
  /identifiers are invalid/
);
assert.throws(
  () => buildComparison(sample, ["global-one", "india-one", "missing-person"]),
  /not currently published/
);

console.log("Premium comparison logic tests passed.");
