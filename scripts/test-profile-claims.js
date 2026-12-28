import assert from "node:assert/strict";
import fs from "node:fs";
import { webcrypto } from "node:crypto";
import {
  createClaimChallenge,
  isClaimablePerson,
  validPersonSlug,
  validateClaimInput,
  validateProfileEdit
} from "../functions/_lib/profile_claims.js";
import { sha256Hex } from "../functions/_lib/auth.js";

if (!globalThis.crypto) globalThis.crypto = webcrypto;

assert.equal(validPersonSlug("person-name"), true);
assert.equal(validPersonSlug("../person-name"), false);
assert.equal(validPersonSlug("Person Name"), false);

assert.equal(isClaimablePerson({ status: "published", profile_type: "person" }), true);
assert.equal(isClaimablePerson({ status: "published", profile_type: "family_wealth_group" }), false);
assert.equal(isClaimablePerson({ status: "draft", profile_type: "person" }), false);

const validClaim = validateClaimInput({
  claimType: "self",
  officialUrl: "https://example.com/about",
  claimReason: "I am the person named in this profile and control this official website."
});
assert.deepEqual(validClaim.errors, []);
assert.equal(validateClaimInput({
  claimType: "representative",
  officialUrl: "https://example.com/about",
  claimReason: "I am an official representative."
}).errors.some(message => message.includes("Only the individual named")), true);

const challenge = await createClaimChallenge();
assert.match(challenge.code, /^RICHLIST-[A-F0-9]{24}$/);
assert.equal(challenge.codeHash, await sha256Hex(challenge.code));

const validEdit = validateProfileEdit({
  name: "Publicly used name",
  position: "Chief Executive Officer",
  organization: "Example Group",
  summary: "A public professional biography.",
  social_profiles: [{ platform: "linkedin", label: "Official LinkedIn", url: "https://www.linkedin.com/in/example", official: true }],
  education: [{ qualification: "MBA", institution: "Example University", year: "2010", source_url: "https://example.com/education" }],
  achievements: [{ title: "Founded Example Group", date: "2015", description: "Publicly documented milestone.", source_url: "https://example.com/history" }]
}, ["https://example.com/about"]);
assert.deepEqual(validEdit.errors, []);
assert.equal(validEdit.fields.social_profiles[0].platform_verified, false);

assert.ok(validateProfileEdit({ date_of_birth: "1980-01-01" }, ["https://example.com"]).errors.some(item => item.includes("cannot be changed")));
assert.ok(validateProfileEdit({ estimated_net_worth: "USD 1 billion" }, ["https://example.com"]).errors.some(item => item.includes("cannot be changed")));
assert.ok(validateProfileEdit({ position: "<script>alert(1)</script>" }, ["https://example.com"]).errors.some(item => item.includes("HTML")));
assert.ok(validateProfileEdit({ position: "Founder" }, ["http://example.com"]).errors.some(item => item.includes("HTTPS")));
assert.ok(validateProfileEdit({ position: "Founder" }, []).errors.some(item => item.includes("supporting HTTPS")));

const profilePage = fs.readFileSync(new URL("../assets/profile.js", import.meta.url), "utf8");
const publicApi = fs.readFileSync(new URL("../functions/api/profile-claims.js", import.meta.url), "utf8");
const editApi = fs.readFileSync(new URL("../functions/api/profile-claims/edits.js", import.meta.url), "utf8");
const adminApi = fs.readFileSync(new URL("../functions/api/admin/profile-claims.js", import.meta.url), "utf8");
const adminEditApi = fs.readFileSync(new URL("../functions/api/admin/profile-edits.js", import.meta.url), "utf8");
const adminAuditApi = fs.readFileSync(new URL("../functions/api/admin/audit.js", import.meta.url), "utf8");
const claimMigration = fs.readFileSync(new URL("../migrations/0010_profile_claims.sql", import.meta.url), "utf8");
const claimPage = fs.readFileSync(new URL("../claim-profile.html", import.meta.url), "utf8");

assert.ok(profilePage.includes("Claim this profile"), "Public person profiles must expose the claim action.");
assert.ok(profilePage.includes("/api/profile-claims?slug="), "Public profiles must load verification status.");
assert.ok(publicApi.includes("getSessionUser") && publicApi.includes("sameOrigin"), "Claim submission must require a session and same-origin POST.");
assert.ok(editApi.includes("status='verified'"), "Only a verified profile manager can propose edits.");
assert.ok(adminApi.includes("adminGuard") && adminApi.includes("challenge_code_hash"), "Claim approval must be admin-gated and code-checked.");
assert.ok(adminEditApi.includes("intel_editor_drafts") && adminEditApi.includes("sent_to_editorial"), "Owner changes must be forwarded to the editorial draft queue, not published.");
assert.match(claimPage, /name="robots" content="noindex,nofollow"/i, "Claim workflow pages must remain out of search results.");
assert.ok(publicApi.includes('PROFILE_CLAIMS_ENABLED !== "true"') && publicApi.includes("claimsEnabled"), "Claim submission must stay disabled until an explicit feature flag is enabled.");
assert.ok(editApi.includes('PROFILE_CLAIMS_ENABLED !== "true"'), "Profile edits must stay disabled until the feature flag is enabled.");
assert.ok(profilePage.includes("claimState.claimsEnabled"), "The public claim CTA must be hidden while the workflow is disabled.");
assert.ok(claimMigration.includes("CREATE TABLE IF NOT EXISTS profile_claim_audit"), "The RICHDB migration must add append-only claim audit history.");
assert.ok(adminApi.includes("profile_claim_audit"), "Claim approval and revocation must be recorded in RICHDB audit history.");
assert.ok(adminEditApi.includes("profile_claim_audit"), "Edit rejection and editorial forwarding must be audited.");
assert.ok(adminAuditApi.includes("profile_claim_audit"), "The private admin audit feed must display claim and edit events.");

console.log("RICHLIST verified profile claim and edit workflow tests passed.");
