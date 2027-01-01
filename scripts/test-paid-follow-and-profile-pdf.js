import assert from "node:assert/strict";
import { onRequestGet as getFollows, onRequestPost as updateFollows } from "../functions/api/follows/index.js";
import { onRequestGet as getFollowingUpdates } from "../functions/api/follows/updates.js";
import {
  onRequestGet as getFollowPreferences,
  onRequestPost as updateFollowPreferences
} from "../functions/api/follows/preferences.js";
import { onRequestGet as getProfilePdf } from "../functions/api/premium/profile-pdf.js";
import { renderProfilePdfHtml } from "../functions/_lib/profile_pdf.js";

const request = (path, method = "GET", body = null) => new Request(
  "https://richlist.pages.dev" + path,
  {
    method,
    headers: {
      ...(method === "POST" ? { origin: "https://richlist.pages.dev", "content-type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  }
);

const freeEnvironment = {};
for (const [name, handler, req] of [
  ["follow list", getFollows, request("/api/follows")],
  ["follow write", updateFollows, request("/api/follows", "POST", { slug: "elon-musk", action: "follow" })],
  ["private follow updates", getFollowingUpdates, request("/api/follows/updates")],
  ["follow preferences read", getFollowPreferences, request("/api/follows/preferences?slug=elon-musk")],
  ["follow preferences write", updateFollowPreferences, request("/api/follows/preferences", "POST", {
    slug: "elon-musk", newsEnabled: true, eventsEnabled: true, browserEnabled: false
  })],
  ["profile PDF", getProfilePdf, request("/api/premium/profile-pdf?slug=elon-musk")]
]) {
  const response = await handler({ request: req, env: freeEnvironment });
  assert.equal(response.status, 503, name + " must remain closed while Premium features are not released.");
}

const releasedButSignedOut = {
  PREMIUM_FEATURES_LIVE: "true",
  PREMIUM_FOLLOWS_LIVE: "true",
  PREMIUM_REPORTS_LIVE: "true"
};
for (const [name, handler, req] of [
  ["follow list", getFollows, request("/api/follows")],
  ["follow write", updateFollows, request("/api/follows", "POST", { slug: "elon-musk", action: "follow" })],
  ["private follow updates", getFollowingUpdates, request("/api/follows/updates")],
  ["follow preferences read", getFollowPreferences, request("/api/follows/preferences?slug=elon-musk")],
  ["follow preferences write", updateFollowPreferences, request("/api/follows/preferences", "POST", {
    slug: "elon-musk", newsEnabled: true, eventsEnabled: true, browserEnabled: false
  })],
  ["profile PDF", getProfilePdf, request("/api/premium/profile-pdf?slug=elon-musk")]
]) {
  const response = await handler({ request: req, env: releasedButSignedOut });
  assert.equal(response.status, 401, name + " must require a signed-in RICHLIST account.");
}

const html = renderProfilePdfHtml({
  slug: "elon-musk",
  name: "Elon Musk",
  status: "published",
  summary: "A public profile.",
  position: "CEO",
  organization: "Example Corp",
  country: "United States",
  currency: "USD",
  estimated_net_worth: "100 billion",
  as_of_date: "2027-01-01",
  sources: [{ title: "Official source", url: "https://example.com/source" }]
}, {
  name: "Elon Musk",
  executive_snapshot: "A source-reviewed research summary.",
  research_sections: [{ title: "Ownership", body: "Public filing evidence." }],
  limitations: ["The estimate is not liquid cash."],
  sources: [{ title: "Official source", url: "https://example.com/source" }]
});
assert.match(html, /Elon Musk/);
assert.match(html, /A source-reviewed research summary/);
assert.match(html, /https:\/\/example\.com\/source/);
assert.equal((html.match(/https:\/\/example\.com\/source/g) || []).length, 1, "Duplicate source URLs should be listed once.");
assert.match(renderProfilePdfHtml({
  slug: "safe-person",
  name: "<script>alert(1)</script>",
  status: "published",
  summary: "<img src=x onerror=alert(1)>"
}), /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
assert.throws(() => renderProfilePdfHtml({ name: "Draft", status: "draft" }), /published profile/i);

console.log("RICHLIST paid Follow and profile PDF access checks passed.");
