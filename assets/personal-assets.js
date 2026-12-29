const ALLOWED_TYPES = new Set(["car","private_jet","business_aircraft","helicopter","yacht","cruise_ship","other_vessel","property"]);
const ALLOWED_VEHICLE_CATEGORIES = new Set(["luxury_car","supercar","hypercar","sports_car","limousine","classic_car","electric_car","other"]);
const PROPERTY_TYPES = new Set(["mansion","estate","villa","penthouse","ranch","castle","luxury_residence","residential_compound"]);
const ALLOWED_RELATIONSHIPS = new Set(["personal_ownership","beneficial_ownership","family_owned","family_residence","company_owned","leased","chartered","associated_use_only"]);
const ALLOWED_STATUSES = new Set(["active","sold","transferred","destroyed","demolished","written_off","scrapped","unknown"]);
const ALLOWED_VERIFICATION = new Set(["verified","reported","unverified"]);

export function isPropertyAsset(asset) {
  return Boolean(asset && asset.asset_type === "property");
}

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
  if (isPropertyAsset(asset)) {
    if (!String(asset.property_name || asset.public_name || "").trim()) errors.push("A public property name is required.");
    if (!PROPERTY_TYPES.has(asset.property_type)) errors.push("Unsupported property_type.");
    if (!String(asset.location_region || "").trim()) errors.push("A public city/region is required.");
    if (asset.land_area_value !== undefined && (!Number.isFinite(asset.land_area_value) || asset.land_area_value <= 0)) errors.push("land_area_value must be a positive number.");
    if (asset.built_up_area_value !== undefined && (!Number.isFinite(asset.built_up_area_value) || asset.built_up_area_value <= 0)) errors.push("built_up_area_value must be a positive number.");
    if (asset.floor_count !== undefined && (!Number.isInteger(asset.floor_count) || asset.floor_count < 1)) errors.push("floor_count must be a positive integer.");
    const forbidden = ["address","street_address","exact_address","postal_code","coordinates","latitude","longitude","live_location","tracking_url","security_details","floor_plan","entrance_details","access_code"];
    for (const key of forbidden) if (Object.hasOwn(asset,key)) errors.push("Sensitive location/security field is not allowed: " + key + ".");
  } else {
    if (!String(asset.manufacturer || "").trim()) errors.push("Manufacturer is required.");
    if (!String(asset.model || "").trim()) errors.push("Model is required.");
    if (asset.asset_type === "car" && asset.vehicle_category && !ALLOWED_VEHICLE_CATEGORIES.has(asset.vehicle_category)) errors.push("Unsupported vehicle_category.");
    if (asset.asset_type === "car" && asset.model_year !== undefined && (!Number.isInteger(asset.model_year) || asset.model_year < 1886 || asset.model_year > 2100)) errors.push("model_year must be a valid four-digit model year.");
  }
  if (!ALLOWED_RELATIONSHIPS.has(asset.relationship)) errors.push("A documented ownership/use relationship is required.");
  if (!ALLOWED_STATUSES.has(asset.lifecycle_status)) errors.push("Unsupported lifecycle_status.");
  if (!ALLOWED_VERIFICATION.has(asset.verification_status)) errors.push("Unsupported verification_status.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(asset.reviewed_at || ""))) errors.push("reviewed_at must be an ISO date.");
  if (!Array.isArray(asset.sources) || !asset.sources.some(source => source && isHttps(source.url))) errors.push("At least one HTTPS evidence source is required.");
  const eventDate = String(asset.event_date || "");
  const eventDateShape = /^(?:\d{4}|\d{4}-(?:0[1-9]|1[0-2])|\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]))$/.test(eventDate);
  const eventDateValid = eventDateShape && (eventDate.length < 10 || (() => { const parsed = new Date(eventDate + "T00:00:00Z"); return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0,10) === eventDate; })());
  if (asset.lifecycle_status !== "active" && asset.lifecycle_status !== "unknown" && !eventDateValid) errors.push("A lifecycle event date or year/month precision is required for documented non-active lifecycle events.");
  if (asset.verification_status === "verified" && (!Array.isArray(asset.sources) || !asset.sources.length)) errors.push("Verified assets need source evidence.");
  const privateVehicleAndLocationFields = ["license_plate","registration_number","vehicle_registration","vin","vehicle_identification_number","garage_address","storage_location","exact_location","live_location","tracking_url","security_details"];
  for (const key of privateVehicleAndLocationFields) if (Object.hasOwn(asset,key)) errors.push("Sensitive vehicle/location field is not allowed: " + key + ".");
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
    ["verified","reported"].includes(asset.verification_status) &&
    ["sold","transferred","destroyed","demolished","written_off","scrapped"].includes(asset.lifecycle_status)
  );
}


export function getReportedCurrentPersonalAssets(assets) {
  if (!Array.isArray(assets)) return [];
  return assets.filter(asset =>
    validatePersonalAsset(asset).length === 0 &&
    asset.verification_status === "reported" &&
    asset.lifecycle_status === "active"
  );
}

export function getUnconfirmedStatusPersonalAssets(assets) {
  if (!Array.isArray(assets)) return [];
  return assets.filter(asset =>
    validatePersonalAsset(asset).length === 0 &&
    ["verified", "reported"].includes(asset.verification_status) &&
    asset.lifecycle_status === "unknown"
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
