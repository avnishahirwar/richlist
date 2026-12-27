import assert from "node:assert/strict";
import { validateWatchlistName, validateWatchlistItem, isValidWatchlistId } from "../functions/_lib/watchlists.js";

assert.equal(validateWatchlistName("  Family Office  "), "Family Office");
assert.equal(validateWatchlistName("A"), null);
assert.equal(validateWatchlistName("x".repeat(61)), null);
assert.equal(validateWatchlistName("Bad\nName"), null);

assert.deepEqual(validateWatchlistItem({ itemType: "billionaire", slug: "elon-musk", note: "Track filings" }), {
  itemType: "billionaire", slug: "elon-musk", note: "Track filings"
});
assert.deepEqual(validateWatchlistItem({ itemType: "company", slug: "reliance-industries" }), {
  itemType: "company", slug: "reliance-industries", note: ""
});
assert.equal(validateWatchlistItem({ itemType: "user", slug: "elon-musk" }), null);
assert.equal(validateWatchlistItem({ itemType: "company", slug: "../private" }), null);
assert.equal(isValidWatchlistId("550e8400-e29b-41d4-a716-446655440000"), true);
assert.equal(isValidWatchlistId("not-a-uuid"), false);

console.log("Premium watchlist validation tests passed.");
