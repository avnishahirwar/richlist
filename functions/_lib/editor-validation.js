const RECORD_TYPES = new Set(["person", "company", "country", "ownership"]);
const MIME_TYPES = new Set([
  "image/jpeg", "image/png", "image/webp",
  "application/pdf", "text/plain", "text/csv", "application/json"
]);
const RIGHTS_STATES = new Set(["verified", "public_domain", "restricted", "rejected"]);

export function normaliseIdentity(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("en")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function validateDraftPayload(recordType, recordKey, payload) {
  const errors = [];
  if (!RECORD_TYPES.has(recordType)) errors.push("Unsupported record type.");
  if (typeof recordKey !== "string" || !/^[a-z0-9][a-z0-9:_-]{0,159}$/i.test(recordKey)) {
    errors.push("Record key must be a valid slug or stable record identifier.");
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    errors.push("Record payload must be a JSON object.");
    return errors;
  }

  if (recordType === "person" || recordType === "company") {
    if (typeof payload.name !== "string" || !payload.name.trim()) errors.push("A public display name is required.");
    if (payload.slug && payload.slug !== recordKey) errors.push("Payload slug must match the selected record key.");
  }
  if (recordType === "country") {
    if (typeof payload.name !== "string" || !payload.name.trim()) errors.push("Country name is required.");
    const code = String(payload.iso3 || payload.code || "").toUpperCase();
    if (code && code !== String(recordKey).toUpperCase()) errors.push("Country ISO code must match the record key.");
  }
  if (recordType === "ownership") {
    if (typeof payload.person_slug !== "string" || !payload.person_slug.trim()) errors.push("Ownership record needs a person_slug.");
    if (typeof payload.company_slug !== "string" || !payload.company_slug.trim()) errors.push("Ownership record needs a company_slug.");
    if (payload.ownership_percent !== undefined && payload.ownership_percent !== null &&
        (!Number.isFinite(Number(payload.ownership_percent)) || Number(payload.ownership_percent) < 0 || Number(payload.ownership_percent) > 100)) {
      errors.push("ownership_percent must be between 0 and 100.");
    }
  }
  const verifyUrls = (node, trail = "") => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach((item, index) => verifyUrls(item, trail + "[" + index + "]"));
      return;
    }
    for (const [key, value] of Object.entries(node)) {
      const field = trail ? trail + "." + key : key;
      if (typeof value === "string" && (key === "url" || key.endsWith("_url"))) {
        if (!isHttps(value)) errors.push(field + " must be a valid HTTPS URL.");
      } else if (value && typeof value === "object") verifyUrls(value, field);
    }
  };
  verifyUrls(payload);
  if (recordType === "ownership" && !(
    payload.source_url || payload.source_id ||
    (Array.isArray(payload.sources) && payload.sources.some(item => item && (item.url || item.source_url)))
  )) errors.push("Ownership records require an evidence URL or source reference.");

  return errors;
}

function isHttps(value) {
  if (!value) return true;
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}

export function validateAssetInput(input) {
  const errors = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) return { errors: ["Asset metadata must be an object."] };

  const assetPath = String(input.assetPath || "");
  const mimeType = String(input.mimeType || "").toLowerCase();
  const byteSize = Number(input.byteSize);
  const hash = String(input.sha256 || "").toLowerCase();
  const permissionStatus = String(input.permissionStatus || "");
  const redistributionAllowed = input.redistributionAllowed === true;
  const commercialUseAllowed = input.commercialUseAllowed === true;
  const licenseName = String(input.licenseName || "").trim();
  const attributionText = String(input.attributionText || "").trim();
  const licenseUrl = String(input.licenseUrl || "").trim();
  const permissionEvidenceUrl = String(input.permissionEvidenceUrl || "").trim();
  const sourceUrl = String(input.sourceUrl || "").trim();

  if (!/^assets\/library\/[a-z0-9._/-]+$/i.test(assetPath) || assetPath.includes("..") || assetPath.includes("//")) {
    errors.push("Asset path must be a safe repository path inside assets/library/.");
  }
  if (!MIME_TYPES.has(mimeType)) errors.push("File type is not in the allowed public-asset list.");
  const extension = assetPath.split("/").pop()?.split(".").pop()?.toLowerCase() || "";
  const expectedExtensions = {
    "image/jpeg": ["jpg", "jpeg"],
    "image/png": ["png"],
    "image/webp": ["webp"],
    "application/pdf": ["pdf"],
    "text/plain": ["txt", "md"],
    "text/csv": ["csv"],
    "application/json": ["json"]
  };
  if (expectedExtensions[mimeType] && !expectedExtensions[mimeType].includes(extension)) {
    errors.push("Asset file extension must match the selected MIME type.");
  }
  if (!Number.isInteger(byteSize) || byteSize < 1 || byteSize > 20 * 1024 * 1024) errors.push("Asset size must be between 1 byte and 20 MiB.");
  if (!/^[a-f0-9]{64}$/.test(hash)) errors.push("A SHA-256 checksum is required.");
  if (!RIGHTS_STATES.has(permissionStatus)) errors.push("A reviewed rights status is required.");
  if (!licenseName) errors.push("Licence or public-domain basis is required.");
  if (!attributionText) errors.push("Attribution text is required.");
  if (!sourceUrl && !permissionEvidenceUrl) errors.push("A source URL or written-permission evidence URL is required.");
  if (!isHttps(licenseUrl) || !isHttps(permissionEvidenceUrl) || !isHttps(sourceUrl)) errors.push("Rights, evidence and source URLs must use HTTPS.");
  if (!redistributionAllowed) errors.push("Only assets cleared for public redistribution may be registered in the public asset library.");
  if (!["verified", "public_domain"].includes(permissionStatus)) errors.push("Asset rights must be verified or public-domain before registration.");
  if (permissionStatus === "verified" && !licenseUrl && !permissionEvidenceUrl) errors.push("Verified rights need a licence URL or written-permission evidence URL.");
  if (commercialUseAllowed && /non.?commercial|nc\b/i.test(licenseName)) errors.push("A non-commercial licence cannot be marked for commercial use.");

  return {
    errors,
    value: {
      assetPath,
      assetKind: mimeType.startsWith("image/") ? "image" : "document",
      originalName: String(input.originalName || assetPath.split("/").pop()).slice(0, 240),
      mimeType,
      byteSize,
      sha256: hash,
      recordType: String(input.recordType || "").slice(0, 40),
      recordKey: String(input.recordKey || "").slice(0, 160),
      sourceUrl,
      rightsHolder: String(input.rightsHolder || "").slice(0, 240),
      licenseName,
      licenseUrl,
      attributionText,
      permissionEvidenceUrl,
      permissionStatus,
      redistributionAllowed: 1,
      commercialUseAllowed: commercialUseAllowed ? 1 : 0,
      notes: String(input.notes || "").slice(0, 2000)
    }
  };
}
