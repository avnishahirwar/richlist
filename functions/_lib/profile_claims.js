const PROFILE_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CLAIM_METHODS = new Set(["official_website", "official_social"]);
const CHANGE_FIELDS = new Set([
  "name",
  "summary",
  "position",
  "organization",
  "country",
  "date_of_birth",
  "gender",
  "education",
  "achievements",
  "official_social_profiles",
  "company_relationships",
  "source_of_wealth"
]);

export function validProfileSlug(value) {
  return typeof value === "string" && value.length <= 120 && PROFILE_SLUG_RE.test(value);
}

export function validateClaimRequest(input) {
  const errors = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { errors: ["Claim details are required."] };
  }
  if (!validProfileSlug(input.personSlug)) errors.push("Select a valid published person profile.");
  if (!CLAIM_METHODS.has(input.proofMethod)) errors.push("Choose an official website or official social profile as proof.");
  if (input.claimantIsSubject !== true) errors.push("Only the person shown in this profile can submit a claim in this version.");
  if (input.confirmAccurate !== true) errors.push("Confirm that your claim and evidence are accurate.");
  return { errors, value: {
    personSlug: input.personSlug,
    proofMethod: input.proofMethod
  }};
}

export function isSafeHttpsUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || !host || url.username || url.password) return false;
    if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return false;
    if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(":")) return false;
    return true;
  } catch {
    return false;
  }
}

export function validateProofSubmission(input) {
  const errors = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { errors: ["Proof details are required."] };
  }
  const claimId = typeof input.claimId === "string" ? input.claimId.trim() : "";
  if (!/^[0-9a-f-]{36}$/i.test(claimId)) errors.push("The claim request is invalid.");
  const proofUrl = typeof input.proofUrl === "string" ? input.proofUrl.trim() : "";
  if (!isSafeHttpsUrl(proofUrl)) errors.push("Add the public HTTPS URL where the one-time verification code is visible.");
  return { errors, value: { claimId, proofUrl }};
}

export function validateProfileChange(input) {
  const errors = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { errors: ["Correction details are required."] };
  }
  const fieldKey = typeof input.fieldKey === "string" ? input.fieldKey.trim() : "";
  const proposedValue = typeof input.proposedValue === "string" ? input.proposedValue.trim() : "";
  const evidenceUrl = typeof input.evidenceUrl === "string" ? input.evidenceUrl.trim() : "";
  const explanation = typeof input.explanation === "string" ? input.explanation.trim() : "";

  if (!CHANGE_FIELDS.has(fieldKey)) errors.push("This profile field cannot be edited through the claim form.");
  if (!proposedValue) errors.push("Enter the information you want RICHLIST to review.");
  if (new TextEncoder().encode(proposedValue).byteLength > 10000) errors.push("The proposed information must be 10 KB or smaller.");
  if (!isSafeHttpsUrl(evidenceUrl)) errors.push("Provide a public HTTPS source supporting the correction.");
  if (explanation.length < 12 || explanation.length > 1200) errors.push("Explain the correction in 12–1,200 characters.");
  if (["education","achievements","official_social_profiles","company_relationships"].includes(fieldKey)) {
    try {
      if (!Array.isArray(JSON.parse(proposedValue))) errors.push(fieldKey + " must be supplied as a JSON array.");
    } catch {
      errors.push(fieldKey + " must be valid JSON representing an array.");
    }
  }
  if (fieldKey === "date_of_birth" && proposedValue) {
    const date = new Date(proposedValue + "T00:00:00Z");
    const isValidIsoDate = /^\\d{4}-\\d{2}-\\d{2}$/.test(proposedValue) &&
      Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === proposedValue;
    if (!isValidIsoDate) errors.push("date_of_birth must be a valid ISO date in YYYY-MM-DD format.");
  }
  if (/(?:private\s+(?:home|residential)\s+address|personal\s+phone|private\s+email|passport|aadhaar|social\s+security|bank\s+account)/i.test(proposedValue + " " + explanation)) {
    errors.push("Do not submit private contact details, home addresses, identity documents or financial account information.");
  }

  return { errors, value: { fieldKey, proposedValue, evidenceUrl, explanation }};
}

export function makeChallengeCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const token = [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
  return "RICHLIST-VERIFY-" + token;
}