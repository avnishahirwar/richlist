const ALLOWED_TYPES = new Set(["private_jet","business_aircraft","helicopter","yacht","cruise_ship","other_vessel"]);
const ALLOWED_RELATIONSHIPS = new Set(["personal_ownership","beneficial_ownership","company_owned","leased","chartered","associated_use_only"]);
const ALLOWED_STATUSES = new Set(["active","sold","destroyed","written_off","scrapped","unknown"]);
const ALLOWED_VERIFICATION = new Set(["verified","reported","unverified"]);

function isHttps(value) {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}

export function isReusableAssetImage(image) {
  return Boolean(
    image && isHttps(image.url) && isHttps(image.source_url) &&
    isHttps(image.license_url) && image.credit && image.license && image.alt
  );
}

export function validatePersonalAsset(asset) {
  const errors = [];
  if (!asset || typeof asset !== "object" || Array.isArray(asset)) return ["Asset must be an object."];
  if (!/^[a-z0-9][a-z0-9._-]{0,119}$/.test(String(asset.asset_id || ""))) errors.push("A valid asset_id is required.");
  if (!ALLOWED_TYPES.has(asset.asset_type)) errors.push("Unsupported asset_type.");
  if (!String(asset.manufacturer || "").trim()) errors.push("Manufacturer is required.");
  if (!String(asset.model || "").trim()) errors.push("Model is required.");
  if (!ALLOWED_RELATIONSHIPS.has(asset.relationship)) errors.push("A documented ownership/use relationship is required.");
  if (!ALLOWED_STATUSES.has(asset.lifecycle_status)) errors.push("Unsupported lifecycle_status.");
  if (!ALLOWED_VERIFICATION.has(asset.verification_status)) errors.push("Unsupported verification_status.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(asset.reviewed_at || ""))) errors.push("reviewed_at must be an ISO date.");
  if (!Array.isArray(asset.sources) || !asset.sources.some(source => source && isHttps(source.url))) errors.push("At least one HTTPS evidence source is required.");
  if (asset.lifecycle_status !== "active" && !/^\d{4}-\d{2}-\d{2}$/.test(String(asset.event_date || ""))) errors.push("A lifecycle event date is required for non-active assets.");
  if (asset.verification_status === "verified" && (!Array.isArray(asset.sources) || !asset.sources.length)) errors.push("Verified assets need source evidence.");
  if (asset.image && !isReusableAssetImage(asset.image)) errors.push("Image requires HTTPS URL, source, licence URL, credit, licence and alt text.");
  return errors;
}

export function getCurrentPersonalAssets(assets) {
  if (!Array.isArray(assets)) return [];
  return assets.filter(asset =>
    validatePersonalAsset(asset).length === 0 &&
    asset.verification_status === "verified" &&
    asset.lifecycle_status === "active"
  );
}

export function getArchivedPersonalAssets(assets) {
  if (!Array.isArray(assets)) return [];
  return assets.filter(asset =>
    validatePersonalAsset(asset).length === 0 &&
    asset.verification_status === "verified" &&
    ["sold","destroyed","written_off","scrapped"].includes(asset.lifecycle_status)
  );
}

/**
 * The public profile API is backed by immutable D1 releases. Personal asset
 * lifecycle edits are also published in the Pages JSON dataset so they can
 * be reflected without exposing or depending on a Cloudflare API secret in
 * GitHub Actions. Only this dedicated field is overlaid; all other profile
 * fields continue to come from the first-party API.
 */
export function mergePersonalAssetsFromLocal(apiRecords, localRecords) {
  if (!Array.isArray(apiRecords)) return Array.isArray(localRecords) ? localRecords : [];
  if (!Array.isArray(localRecords)) return apiRecords;
  const localBySlug = new Map(
    localRecords.filter(item => item && typeof item.slug === "string").map(item => [item.slug, item])
  );
  return apiRecords.map(record => {
    if (!record || typeof record.slug !== "string") return record;
    const local = localBySlug.get(record.slug);
    if (!local || !Array.isArray(local.personal_assets)) return record;
    return { ...record, personal_assets: local.personal_assets };
  });
}
