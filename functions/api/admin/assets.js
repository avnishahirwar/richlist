import { adminGuard, adminResponse, parseStoredJson } from "../../_lib/admin.js";
import { validateAssetInput } from "../../_lib/editor-validation.js";

export async function onRequestGet({ env }) {
  const access = await adminGuard(new Request("https://richlist.pages.dev/api/admin/assets"), env);
  if (access.response) return access.response;
  try {
    const result = await access.db.prepare(
      "SELECT asset_id,storage_type,asset_path,asset_kind,original_name,mime_type,byte_size,sha256,record_type,record_key,source_url,rights_holder,license_name,license_url,attribution_text,permission_evidence_url,permission_status,redistribution_allowed,commercial_use_allowed,verified_by,verified_at,notes,created_at,updated_at " +
      "FROM intel_assets ORDER BY updated_at DESC LIMIT 200"
    ).all();
    return adminResponse({ data: result.results || [] });
  } catch {
    return adminResponse({ error: "Rights-aware asset registry is not ready. Apply migration 0006 first." }, 503);
  }
}

async function parseAssetRequest(request) {
  const size = Number(request.headers.get("Content-Length") || 0);
  if (size > 20000) return { error: "Asset metadata request is too large." };
  try { return { body: await request.json() }; }
  catch { return { error: "Invalid JSON request." }; }
}

export async function onRequestPost({ request, env }) {
  const access = await adminGuard(request, env, { write: true });
  if (access.response) return access.response;
  const parsed = await parseAssetRequest(request);
  if (parsed.error) return adminResponse({ error: parsed.error }, 413);
  const { errors, value } = validateAssetInput(parsed.body);
  if (errors.length) return adminResponse({ error: errors.join(" ") }, 400);
  const reason = String(parsed.body.changeReason || "").trim().slice(0, 500);
  if (reason.length < 8) return adminResponse({ error: "Explain why this asset is being added (at least 8 characters)." }, 400);

  const now = new Date().toISOString();
  const assetId = crypto.randomUUID();
  const metadata = { ...value, storageType: "repository", assetId };
  try {
    await access.db.batch([
      access.db.prepare(
        "INSERT INTO intel_assets (asset_id,storage_type,asset_path,asset_kind,original_name,mime_type,byte_size,sha256,record_type,record_key,source_url,rights_holder,license_name,license_url,attribution_text,permission_evidence_url,permission_status,redistribution_allowed,commercial_use_allowed,verified_by,verified_at,notes,created_by,created_at,updated_at) " +
        "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
      ).bind(
        assetId,"repository",value.assetPath,value.assetKind,value.originalName,value.mimeType,value.byteSize,value.sha256,
        value.recordType,value.recordKey,value.sourceUrl,value.rightsHolder,value.licenseName,value.licenseUrl,
        value.attributionText,value.permissionEvidenceUrl,value.permissionStatus,value.redistributionAllowed,
        value.commercialUseAllowed,access.user.email,now,value.notes,access.user.email,now,now
      ),
      access.db.prepare(
        "INSERT INTO intel_admin_audit (audit_id,actor_email,action,entity_type,entity_key,before_json,after_json,reason,created_at) VALUES (?,?,?,?,?,NULL,?,?,?)"
      ).bind(crypto.randomUUID(),access.user.email,"asset_registered","asset",assetId,JSON.stringify(metadata),reason,now)
    ]);
    return adminResponse({
      ok:true,
      assetId,
      note:"Rights metadata is registered. Add the binary file at the exact repository path in a reviewed GitHub change before referencing it on a public page."
    },201);
  } catch (error) {
    if (/unique|constraint/i.test(String(error?.message || ""))) {
      return adminResponse({ error: "An asset with this path or ID is already registered." },409);
    }
    return adminResponse({ error: "The asset metadata could not be registered." },503);
  }
}

export async function onRequestPatch({ request, env }) {
  const access = await adminGuard(request, env, { write: true });
  if (access.response) return access.response;
  const parsed = await parseAssetRequest(request);
  if (parsed.error) return adminResponse({ error: parsed.error },413);
  const assetId = String(parsed.body.assetId || "");
  const reason = String(parsed.body.changeReason || "").trim().slice(0,500);
  if (!assetId || reason.length < 8) return adminResponse({ error: "Asset ID and a review reason are required." },400);
  const { errors, value } = validateAssetInput(parsed.body);
  if (errors.length) return adminResponse({ error: errors.join(" ") },400);

  try {
    const previous = await access.db.prepare(
      "SELECT * FROM intel_assets WHERE asset_id=? LIMIT 1"
    ).bind(assetId).first();
    if (!previous) return adminResponse({ error: "Asset record not found." },404);
    const now = new Date().toISOString();
    const metadata = { ...value, storageType: "repository", assetId };
    await access.db.batch([
      access.db.prepare(
        "UPDATE intel_assets SET asset_path=?,asset_kind=?,original_name=?,mime_type=?,byte_size=?,sha256=?,record_type=?,record_key=?,source_url=?,rights_holder=?,license_name=?,license_url=?,attribution_text=?,permission_evidence_url=?,permission_status=?,redistribution_allowed=?,commercial_use_allowed=?,verified_by=?,verified_at=?,notes=?,updated_at=? WHERE asset_id=?"
      ).bind(
        value.assetPath,value.assetKind,value.originalName,value.mimeType,value.byteSize,value.sha256,
        value.recordType,value.recordKey,value.sourceUrl,value.rightsHolder,value.licenseName,value.licenseUrl,
        value.attributionText,value.permissionEvidenceUrl,value.permissionStatus,value.redistributionAllowed,
        value.commercialUseAllowed,access.user.email,now,value.notes,now,assetId
      ),
      access.db.prepare(
        "INSERT INTO intel_admin_audit (audit_id,actor_email,action,entity_type,entity_key,before_json,after_json,reason,created_at) VALUES (?,?,?,?,?,?,?,?,?)"
      ).bind(crypto.randomUUID(),access.user.email,"asset_metadata_updated","asset",assetId,
        JSON.stringify(previous),JSON.stringify(metadata),reason,now)
    ]);
    return adminResponse({ ok:true, assetId, note:"Asset rights metadata updated; repository file bytes were not changed." });
  } catch (error) {
    if (/unique|constraint/i.test(String(error?.message || ""))) {
      return adminResponse({ error: "That repository path is already registered to another asset." },409);
    }
    return adminResponse({ error: "The asset metadata could not be updated." },503);
  }
}
