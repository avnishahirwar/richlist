import assert from "node:assert/strict";
import {
  normaliseIdentity,
  validateDraftPayload,
  validateAssetInput
} from "../functions/_lib/editor-validation.js";
import { auditDatasets } from "./audit-intelligence-quality.js";
import { validatePersonEvent } from "../functions/_lib/person_updates.js";

assert.equal(normaliseIdentity("  GÁUTAM   ADÁNI "), "gautam adani");

assert.deepEqual(
  validateDraftPayload("person", "elon-musk", { slug: "elon-musk", name: "Elon Musk" }),
  []
);
assert.ok(
  validateDraftPayload("person", "elon-musk", { slug: "jeff-bezos", name: "Jeff Bezos" }).some(message => message.includes("match"))
);
assert.ok(
  validateDraftPayload("country", "IND", { name: "India", iso3: "USA" }).length > 0
);
assert.ok(
  validateDraftPayload("ownership", "abc123", { person_slug: "elon-musk", company_slug: "tesla", ownership_percent: 120 }).length > 0
);

const validAsset = {
  assetPath: "assets/library/people/elon-musk/portrait.webp",
  originalName: "portrait.webp",
  mimeType: "image/webp",
  byteSize: 1024,
  sha256: "a".repeat(64),
  sourceUrl: "https://commons.wikimedia.org/example",
  rightsHolder: "Creator",
  licenseName: "CC BY 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  attributionText: "Creator / source",
  permissionEvidenceUrl: "",
  permissionStatus: "verified",
  redistributionAllowed: true,
  commercialUseAllowed: false
};
assert.deepEqual(validateAssetInput(validAsset).errors, []);
assert.ok(validateAssetInput({ ...validAsset, assetPath: "assets/library/../../private.pdf" }).errors.length > 0);
assert.ok(validateAssetInput({ ...validAsset, permissionStatus: "restricted" }).errors.length > 0);
assert.ok(validateAssetInput({ ...validAsset, sha256: "not-a-hash" }).errors.length > 0);

const validEvent = {
  personSlug: "elon-musk",
  title: "Public company shareholder meeting",
  description: "A publicly announced company event.",
  startsAt: "2027-01-15T10:00:00+05:30",
  endsAt: "2027-01-15T12:00:00+05:30",
  timeZone: "Asia/Kolkata",
  eventUrl: "https://company.example/events/meeting",
  sourceName: "Official company newsroom",
  sourceUrl: "https://company.example/newsroom/meeting",
  status: "draft"
};
assert.deepEqual(validatePersonEvent(validEvent).error, undefined);
assert.ok(validatePersonEvent({ ...validEvent, eventUrl: "http://unsafe.example/event" }).error);
assert.ok(validatePersonEvent({ ...validEvent, sourceUrl: "" }).error);
assert.ok(validatePersonEvent({ ...validEvent, sourceUrl: validEvent.eventUrl }).error);
assert.ok(validatePersonEvent({ ...validEvent, startsAt: "2027-01-15T10:00:00" }).error);
assert.ok(validatePersonEvent({ ...validEvent, timeZone: "Not/A_Timezone" }).error);

const audit = auditDatasets({
  people: [{ slug: "one", name: "Same Person", status: "published", sources: [{ url: "https://example.com" }] },
           { slug: "two", name: "Same Person", status: "published", sources: [{ url: "https://example.com" }] }],
  companies: [{ slug: "co-a", name: "Company A", connections: [] }],
  countryDirectory: { countries: [{ name: "India", iso3: "IND" }], additional_areas: [] },
  dossiers: [],
  today: {},
  secIssuers: [],
  secFilings: {}
});
assert.ok(audit.issues.some(item => item.code === "duplicate_person_name"));
assert.equal(audit.counts.people, 2);

console.log("RICHLIST editor validation and data-quality unit tests passed.");
