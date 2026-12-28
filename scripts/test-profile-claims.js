import assert from "node:assert/strict";
import {
  validProfileSlug,
  validateClaimRequest,
  isSafeHttpsUrl,
  validateProofSubmission,
  validateProfileChange,
  makeChallengeCode
} from "../functions/_lib/profile_claims.js";

assert.equal(validProfileSlug("elon-musk"),true);
assert.equal(validProfileSlug("bad/slug"),false);
assert.equal(validProfileSlug(""),false);

assert.deepEqual(
  validateClaimRequest({
    personSlug:"elon-musk",
    proofMethod:"official_website",
    claimantIsSubject:true,
    confirmAccurate:true
  }).errors,
  []
);
assert.ok(validateClaimRequest({
  personSlug:"elon-musk",
  proofMethod:"official_website",
  claimantIsSubject:false,
  confirmAccurate:true
}).errors.length > 0);
assert.ok(validateClaimRequest({
  personSlug:"elon-musk",
  proofMethod:"unknown",
  claimantIsSubject:true,
  confirmAccurate:true
}).errors.length > 0);

assert.equal(isSafeHttpsUrl("https://example.com/verify"),true);
assert.equal(isSafeHttpsUrl("http://example.com/verify"),false);
assert.equal(isSafeHttpsUrl("https://localhost/verify"),false);
assert.equal(isSafeHttpsUrl("https://user:pass@example.com/"),false);

assert.deepEqual(
  validateProofSubmission({
    claimId:"123e4567-e89b-12d3-a456-426614174000",
    proofUrl:"https://example.com/verify"
  }).errors,
  []
);
assert.ok(validateProofSubmission({
  claimId:"invalid",
  proofUrl:"http://example.com/verify"
}).errors.length > 0);

assert.deepEqual(
  validateProfileChange({
    fieldKey:"position",
    proposedValue:"Founder and executive chair",
    evidenceUrl:"https://company.example/leadership",
    explanation:"The company leadership page confirms the current public title."
  }).errors,
  []
);
assert.ok(validateProfileChange({
  fieldKey:"private_email",
  proposedValue:"private@example.com",
  evidenceUrl:"https://example.com",
  explanation:"Please add this private contact detail."
}).errors.length > 0);
assert.ok(validateProfileChange({
  fieldKey:"education",
  proposedValue:"not valid json",
  evidenceUrl:"https://example.com",
  explanation:"The official biography lists an education record that should be added."
}).errors.length > 0);
assert.ok(validateProfileChange({
  fieldKey:"education",
  proposedValue:'{"school":"Example"}',
  evidenceUrl:"https://example.com",
  explanation:"The official biography lists an education record that should be added."
}).errors.length > 0);
assert.deepEqual(validateProfileChange({
  fieldKey:"education",
  proposedValue:'[{"school":"Example"}]',
  evidenceUrl:"https://example.com",
  explanation:"The official biography lists an education record that should be added."
}).errors,[]);
assert.ok(validateProfileChange({
  fieldKey:"date_of_birth",
  proposedValue:"2026-02-30",
  evidenceUrl:"https://example.com",
  explanation:"The official biography shows a different date of birth."
}).errors.length > 0);
assert.ok(validateProfileChange({
  fieldKey:"position",
  proposedValue:"CEO",
  evidenceUrl:"http://example.com",
  explanation:"The company's official page confirms this public role."
}).errors.length > 0);
assert.ok(validateProfileChange({
  fieldKey:"position",
  proposedValue:"My private home address is 123 Main Street",
  evidenceUrl:"https://example.com",
  explanation:"Please publish this information on the profile."
}).errors.length > 0);

assert.match(makeChallengeCode(),/^RICHLIST-VERIFY-[A-F0-9]{16}$/);
console.log("RICHLIST verified person profile-claim tests passed.");