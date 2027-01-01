import assert from "node:assert/strict";
import { mergeLiveRecordRows } from "../functions/_lib/live_overrides.js";
import { validateForPublic } from "../functions/api/admin/publish-record.js";

const merged = mergeLiveRecordRows(
  [
    { record_key: "existing-one", payload_json: JSON.stringify({ slug: "existing-one", name: "Old name" }) },
    { record_key: "existing-two", payload_json: JSON.stringify({ slug: "existing-two", name: "To remove" }) }
  ],
  [
    { record_key: "existing-one", status: "published", payload_json: JSON.stringify({ slug: "existing-one", name: "Updated name" }), revision_number: 2, updated_at: "2027-01-01T12:00:00Z" },
    { record_key: "existing-two", status: "deleted", payload_json: JSON.stringify({ slug: "existing-two", name: "To remove" }), revision_number: 1, updated_at: "2027-01-01T12:01:00Z" },
    { record_key: "brand-new", status: "published", payload_json: JSON.stringify({ slug: "brand-new", name: "New profile" }), revision_number: 1, updated_at: "2027-01-01T12:02:00Z" }
  ]
);
assert.deepEqual(merged.records.map(item => item.recordKey).sort(), ["brand-new","existing-one"]);
assert.equal(merged.records.find(item => item.recordKey === "existing-one").payload.name, "Updated name");
assert.equal(merged.records.find(item => item.recordKey === "existing-one").isLiveOverride, true);
assert.equal(merged.records.find(item => item.recordKey === "brand-new").isLiveOverride, true);
assert.deepEqual(merged.deletedKeys, ["existing-two"]);

const validPerson = {
  slug: "example-person",
  name: "Example Person",
  status: "published",
  country: "India",
  industry: "Technology",
  estimated_net_worth: null,
  sources: [{ title: "Official company biography", url: "https://example.com/biography" }]
};
assert.deepEqual(validateForPublic("person","example-person",validPerson), []);
assert.ok(validateForPublic("person","example-person",{...validPerson,status:"draft"}).some(item => item.includes("status")));
assert.ok(validateForPublic("person","example-person",{...validPerson,sources:[{url:"http://example.com"}]}).some(item => item.includes("HTTPS")));
assert.ok(validateForPublic("person","wrong-key",validPerson).some(item => item.includes("slug")));
assert.ok(validateForPublic("person","example-person",{
  ...validPerson,
  estimated_net_worth:"₹500 crore",
  as_of_date:"",
  currency:"INR",
  wealth_scope:"individual"
}).some(item => item.includes("valuation date")));
assert.deepEqual(validateForPublic("company","example-company",{
  slug:"example-company",
  name:"Example Company",
  sources:[{url:"https://example.com/company"}]
}),[]);
assert.ok(validateForPublic("company","example-company",{
  slug:"example-company",
  name:"Example Company",
  sources:[{url:"http://example.com/company"}]
}).some(item => item.includes("HTTPS")));
const rankedPerson = {
  ...validPerson,
  estimated_net_worth: "₹500 crore",
  currency: "INR",
  as_of_date: "2026-09-24",
  wealth_scope: "individual",
  regional_rankings: { bhopal_2026: 1 },
  compare_eligible: true
};
assert.deepEqual(validateForPublic("person","example-person",rankedPerson),[]);
assert.ok(validateForPublic("person","example-person",{
  ...rankedPerson,
  wealth_scope:"family-shared wealth"
}).some(item=>item.includes("family/group-linked")));
assert.ok(validateForPublic("person","example-person",{
  ...rankedPerson,
  sources:[{url:"https://example.com/source"}],
  as_of_date:"2026-02-31"
}).some(item=>item.includes("ISO valuation date")));
assert.ok(validateForPublic("person","example-person",{
  ...validPerson,
  rank_global_personal_2026: 1,
  estimated_net_worth: null
}).some(item=>item.includes("Personal ranks require")));


console.log("RICHLIST live Admin overlay and publishing validation checks passed.");
