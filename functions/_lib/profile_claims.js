import { sha256Hex } from "./auth.js";

const CLAIMABLE_PROFILE_TYPES = new Set(["person", "individual"]);
const ALLOWED_EDIT_FIELDS = new Set([
  "name", "name_hi", "position", "position_hi", "organization",
  "summary", "summary_hi", "country", "social_profiles", "education", "achievements"
]);
const SOCIAL_PLATFORMS = new Set([
  "website", "linkedin", "facebook", "instagram", "x", "twitter", "youtube"
]);

export function validPersonSlug(value) {
  return typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

export function httpsUrl(value) {
  if (typeof value !== "string" || value.length > 1200) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function isClaimablePerson(profile) {
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) return false;
  const type = String(profile.profile_type || "person");
  return CLAIMABLE_PROFILE_TYPES.has(type) && profile.status === "published";
}

export function validateClaimInput(body) {
  const errors = [];
  const claimType = String(body?.claimType || "");
  const role = String(body?.representativeRole || "").trim().slice(0, 180);
  const officialUrl = httpsUrl(body?.officialUrl);
  const reason = String(body?.claimReason || "").trim().slice(0, 800);

  if (!["self", "representative"].includes(claimType)) errors.push("Select whether you are the person or an authorised representative.");
  if (!officialUrl) errors.push("Provide an HTTPS page on an official website or public profile that you control.");
  if (claimType === "representative" && role.length < 3) errors.push("Describe your official role or authorisation.");
  if (reason.length < 12) errors.push("Explain why you are entitled to manage this profile (at least 12 characters).");
  if (/[<>]/.test(reason)) errors.push("The explanation must be plain text, not HTML.");

  return {
    errors,
    value: { claimType, representativeRole: role, officialUrl, claimReason: reason }
  };
}

export async function createClaimChallenge() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const suffix = [...bytes].map(value => value.toString(16).padStart(2, "0")).join("").toUpperCase();
  const code = "RICHLIST-" + suffix;
  return { code, codeHash: await sha256Hex(code) };
}

function plainText(value, field, maximum, errors, required = false) {
  if (typeof value !== "string") {
    errors.push(field + " must be plain text.");
    return "";
  }
  const text = value.trim();
  if (required && !text) errors.push(field + " is required.");
  if (text.length > maximum) errors.push(field + " is too long (maximum " + maximum + " characters).");
  if (/[<>\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(text)) errors.push(field + " must not contain HTML or control characters.");
  return text;
}

function validateSocialProfiles(value, errors) {
  if (!Array.isArray(value) || value.length > 10) {
    errors.push("social_profiles must be a list of up to 10 public profile links.");
    return [];
  }
  return value.map((item, index) => {
    const platform = String(item?.platform || "").toLowerCase();
    const url = httpsUrl(item?.url);
    const label = plainText(item?.label || platform, "social_profiles[" + index + "].label", 80, errors, true);
    if (!SOCIAL_PLATFORMS.has(platform)) errors.push("social_profiles[" + index + "] uses an unsupported platform.");
    if (!url) errors.push("social_profiles[" + index + "] needs a valid HTTPS URL.");
    return { platform, label, url: url || "", official: true, platform_verified: false };
  });
}

function validateEducation(value, errors) {
  if (!Array.isArray(value) || value.length > 10) {
    errors.push("education must contain up to 10 entries.");
    return [];
  }
  return value.map((item, index) => {
    const qualification = plainText(item?.qualification, "education[" + index + "].qualification", 180, errors, true);
    const institution = plainText(item?.institution, "education[" + index + "].institution", 180, errors, true);
    const year = plainText(String(item?.year || ""), "education[" + index + "].year", 20, errors);
    const source_url = httpsUrl(item?.source_url);
    if (!source_url) errors.push("Each education entry needs its own HTTPS source URL.");
    return { qualification, institution, year, source_url: source_url || "" };
  });
}

function validateAchievements(value, errors) {
  if (!Array.isArray(value) || value.length > 10) {
    errors.push("achievements must contain up to 10 entries.");
    return [];
  }
  return value.map((item, index) => {
    const title = plainText(item?.title, "achievements[" + index + "].title", 180, errors, true);
    const date = plainText(String(item?.date || ""), "achievements[" + index + "].date", 40, errors);
    const description = plainText(item?.description || "", "achievements[" + index + "].description", 600, errors);
    const source_url = httpsUrl(item?.source_url);
    if (!source_url) errors.push("Each achievement needs its own HTTPS source URL.");
    return { title, date, description, source_url: source_url || "" };
  });
}

export function validateProfileEdit(fields, sourceUrls) {
  const errors = [];
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) {
    return { errors: ["Proposed changes must be an object."] };
  }

  const keys = Object.keys(fields);
  if (!keys.length) errors.push("Add at least one profile change.");
  for (const key of keys) {
    if (!ALLOWED_EDIT_FIELDS.has(key)) errors.push("The field '" + key + "' cannot be changed through a profile claim.");
  }

  const clean = {};
  const stringFields = {
    name: 160, name_hi: 160, position: 240, position_hi: 240,
    organization: 240, summary: 1500, summary_hi: 1500, country: 100
  };
  for (const [key, maximum] of Object.entries(stringFields)) {
    if (Object.prototype.hasOwnProperty.call(fields, key)) {
      clean[key] = plainText(fields[key], key, maximum, errors, true);
    }
  }
  if (Object.prototype.hasOwnProperty.call(fields, "social_profiles")) clean.social_profiles = validateSocialProfiles(fields.social_profiles, errors);
  if (Object.prototype.hasOwnProperty.call(fields, "education")) clean.education = validateEducation(fields.education, errors);
  if (Object.prototype.hasOwnProperty.call(fields, "achievements")) clean.achievements = validateAchievements(fields.achievements, errors);

  const sources = Array.isArray(sourceUrls) ? sourceUrls : [];
  if (sources.length < 1 || sources.length > 8) errors.push("Provide between 1 and 8 supporting HTTPS source URLs.");
  const cleanSources = sources.map((value, index) => {
    const url = httpsUrl(value);
    if (!url) errors.push("Supporting source " + (index + 1) + " is not a valid HTTPS URL.");
    return url || "";
  }).filter(Boolean);

  return { errors, fields: clean, sourceUrls: cleanSources };
}
