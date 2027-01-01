import assert from "node:assert/strict";
import { applyLiveProfileOverlays } from "../assets/profile-live-overlays.js";

const staticRecords = [
  { slug: "existing-person", name: "Static Name", status: "published", estimated_net_worth: "₹100 crore" },
  { slug: "deleted-person", name: "Deleted Person", status: "published" },
  { slug: "unchanged-person", name: "Unchanged Person", status: "published" }
];

// A normal D1/API response must not replace the source-reviewed static records.
const ordinaryApiRows = [
  { slug: "existing-person", name: "Older API Name", status: "published" },
  { slug: "unchanged-person", name: "Older Unchanged Name", status: "published" }
];
assert.strictEqual(
  applyLiveProfileOverlays(staticRecords, ordinaryApiRows, []),
  staticRecords,
  "Ordinary API records must leave the already-rendered static directory untouched."
);

// An audited Admin edit replaces only the matching static record.
const editedRecord = {
  slug: "existing-person",
  name: "Admin Corrected Name",
  status: "published",
  estimated_net_worth: "₹125 crore",
  __richlist_live_override: true
};
const edited = applyLiveProfileOverlays(
  staticRecords,
  [...ordinaryApiRows, editedRecord],
  []
);
assert.notStrictEqual(edited, staticRecords);
assert.strictEqual(edited.length, staticRecords.length);
assert.strictEqual(edited[0], editedRecord);
assert.strictEqual(edited[0].name, "Admin Corrected Name");
assert.strictEqual(edited[2].name, "Unchanged Person");

// New audited live profiles are appended without dropping static profiles.
const addedRecord = {
  slug: "new-live-person",
  name: "New Live Person",
  status: "published",
  __richlist_live_override: true
};
const withNew = applyLiveProfileOverlays(staticRecords, [addedRecord], []);
assert.equal(withNew.length, staticRecords.length + 1);
assert.strictEqual(withNew.at(-1), addedRecord);

// Soft-deletions are respected, and a deletion wins over a conflicting API row.
const conflictingDeletedRecord = {
  slug: "deleted-person",
  name: "Deleted Person",
  status: "published",
  __richlist_live_override: true
};
const withDeletion = applyLiveProfileOverlays(
  staticRecords,
  [conflictingDeletedRecord],
  ["deleted-person"]
);
assert.equal(withDeletion.some(record => record.slug === "deleted-person"), false);
assert.equal(withDeletion.length, staticRecords.length - 1);

// Drafts and unmarked API rows are never promoted as live public overrides.
const ignored = applyLiveProfileOverlays(staticRecords, [
  { slug: "draft-person", name: "Draft Person", status: "draft", __richlist_live_override: true },
  { slug: "unmarked-person", name: "Unmarked Person", status: "published" }
], []);
assert.strictEqual(ignored, staticRecords);

// Inputs are never mutated.
assert.equal(staticRecords.length, 3);
assert.equal(staticRecords[0].name, "Static Name");

console.log("RICHLIST static-first live profile overlay checks passed.");
