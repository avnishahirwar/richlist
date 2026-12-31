import assert from "node:assert/strict";
import fs from "node:fs";
import { buildWorldMovers, getWorldMoverPortraitUrl } from "../assets/world-intelligence.js";

const full = "https://richlist.pages.dev/assets/library/people/test/portrait.webp";
const thumbnail = "https://richlist.pages.dev/assets/library/people/test/portrait-128.webp";

assert.equal(
  getWorldMoverPortraitUrl({ url: full, thumbnail_url: thumbnail }),
  thumbnail,
  "A valid thumbnail URL must be assigned as the image source, not its boolean safety result."
);
assert.equal(
  getWorldMoverPortraitUrl({ url: full, thumbnail_url: "http://example.com/unsafe.webp" }),
  full,
  "An unsafe thumbnail must fall back to the verified HTTPS original."
);
assert.equal(
  getWorldMoverPortraitUrl({ url: full }),
  full,
  "A missing thumbnail must use the verified HTTPS original."
);
assert.equal(
  getWorldMoverPortraitUrl({ url: "http://example.com/unsafe.webp", thumbnail_url: thumbnail }),
  null,
  "An unverified original image must not be rendered."
);
assert.equal(getWorldMoverPortraitUrl(null), null);

const profiles = JSON.parse(fs.readFileSync("data/billionaires.json", "utf8"));
const movers = buildWorldMovers(profiles, 5);
assert.ok(movers.gainers.length > 0 || movers.decliners.length > 0,
  "Published global wealth movements must be available in the fixture data.");

const visibleMovers = [...movers.gainers, ...movers.decliners];
for (const row of visibleMovers) {
  if (!row.image) continue;
  const selected = getWorldMoverPortraitUrl(row.image);
  assert.equal(typeof selected, "string", row.name + " image source must be a URL string.");
  assert.match(selected, /^https:\/\//i, row.name + " portrait URL must be HTTPS.");
  assert.ok(selected.includes("/assets/library/people/"),
    row.name + " should use a self-hosted first-party portrait.");
}

const renderer = fs.readFileSync("assets/world-intelligence.js", "utf8");
assert.ok(renderer.includes("portrait.src = currentPortraitUrl"),
  "The portrait renderer must assign the selected URL string.");
assert.ok(renderer.includes("portrait.replaceWith(makeWorldMoverPortraitPlaceholder(displayName))"),
  "A failed thumbnail and original must fall back to a readable initials placeholder.");
assert.doesNotMatch(renderer, /portrait\.src\s*=\s*safeHttps\(/,
  "The boolean HTTPS validator must never be assigned directly to img.src.");

console.log("RICHLIST world wealth mover portrait checks passed: valid URLs, original fallback, safe empty state and current published movers.");
