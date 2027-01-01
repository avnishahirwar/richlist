import { adminGuard, adminResponse, getActiveRelease, readJsonLimited, parseStoredJson } from "../../_lib/admin.js";
import { sha256Hex } from "../../_lib/auth.js";
import { validateDraftPayload } from "../../_lib/editor-validation.js";
import { getEffectiveRecords } from "../../_lib/live_overrides.js";

const RECORD_TYPES = new Set(["person", "company", "country", "ownership"]);
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const PERSONAL_RANK_PATHS = [
  ["rank_global_personal_2026"],
  ["rank_india_personal_2026"],
  ["regional_rankings","madhya_pradesh_2026"],
  ["regional_rankings","bhopal_2026"]
];
function readRank(payload,path) {
  return path.reduce((value,key)=>value && typeof value==="object" ? value[key] : undefined,payload);
}
function isFamilyLinked(payload) {
  return /family|group|joint|combined/i.test(String(payload.wealth_scope || "")) ||
    payload.compare_eligible === false;
}
const KEY_PATTERN = /^[a-z0-9][a-z0-9:_-]{0,159}$/i;

function hasHttpsEvidence(payload) {
  const urls = [];
  const walk = node => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === "string" && (key === "url" || key.endsWith("_url"))) urls.push(value);
      else if (value && typeof value === "object") walk(value);
    }
  };
  walk(payload);
  return urls.some(value => {
    try { return new URL(value).protocol === "https:"; } catch { return false; }
  });
}

export function validateForPublic(recordType, recordKey, payload) {
  const errors = validateDraftPayload(recordType, recordKey, payload);
  if (recordType === "person" || recordType === "company") {
    if (!hasHttpsEvidence(payload)) errors.push("Add at least one HTTPS public source before publishing.");
    if (payload.slug !== recordKey) errors.push("The payload slug must exactly match the record key.");
  }
  if (recordType === "person") {
    if (payload.status !== "published") errors.push("A person can be published only when status is set to published.");
    const hasEstimate = payload.estimated_net_worth !== undefined && payload.estimated_net_worth !== null &&
      String(payload.estimated_net_worth).trim();
    if (hasEstimate) {
      const date = String(payload.as_of_date || "");
      const parsed = DATE_ONLY.test(date) ? new Date(date + "T00:00:00.000Z") : null;
      if (!parsed || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== date) {
        errors.push("A published wealth estimate requires a valid ISO valuation date (YYYY-MM-DD).");
      }
      if (!String(payload.currency || "").trim()) errors.push("A published wealth estimate requires its currency.");
      if (!String(payload.wealth_scope || "").trim()) errors.push("A published wealth estimate requires an explicit wealth scope.");
    }
    const hasPersonalRank = PERSONAL_RANK_PATHS.some(path => {
      const value = readRank(payload,path);
      return Number.isInteger(value) && value > 0;
    });
    if (hasPersonalRank && (!hasEstimate || !DATE_ONLY.test(String(payload.as_of_date || "")) ||
        !hasHttpsEvidence(payload) || isFamilyLinked(payload))) {
      errors.push("Personal ranks require a dated, individually attributable personal-wealth estimate and an HTTPS source; family/group-linked estimates cannot be ranked.");
    }
  }
  if (recordType === "country") {
    if (!payload.iso3 && !payload.code) errors.push("A country record must retain its ISO code.");
    if (!hasHttpsEvidence(payload)) errors.push("Add at least one HTTPS public source before publishing.");
  }
  return [...new Set(errors)];
}

async function readBasePayload(db, releaseId, recordType, recordKey) {
  if (recordType === "ownership") {
    const row = await db.prepare(
      "SELECT payload_json FROM intel_ownership_relationships WHERE release_id=? AND relationship_id=? LIMIT 1"
    ).bind(releaseId, recordKey).first();
    return row ? parseStoredJson(row.payload_json, {}) : null;
  }
  const row = await db.prepare(
    "SELECT payload_json FROM intel_records WHERE release_id=? AND record_type=? AND record_key=? LIMIT 1"
  ).bind(releaseId, recordType, recordKey).first();
  return row ? parseStoredJson(row.payload_json, {}) : null;
}

async function existsEffective(db, releaseId, recordType, recordKey) {
  const current = await getEffectiveRecords(db, releaseId, recordType);
  return current.records.some(item => item.recordKey === recordKey);
}

async function accessSourceExists(db, releaseId, sourceId) {
  const row = await db.prepare(
    "SELECT source_id FROM intel_sources WHERE release_id=? AND source_id=? LIMIT 1"
  ).bind(releaseId,sourceId).first();
  return row ? "" : "The selected source reference is not present in the active release.";
}

async function validateOwnershipLinks(db, releaseId, payload) {
  const [person, company] = await Promise.all([
    existsEffective(db, releaseId, "person", payload.person_slug),
    existsEffective(db, releaseId, "company", payload.company_slug)
  ]);
  if (!person || !company) {
    return "Ownership records must reference a published person and company in the current release.";
  }
  if (!hasHttpsEvidence(payload)) {
    const sourceId = String(payload.source_id || "").trim();
    if (!sourceId) return "Ownership changes need a verified HTTPS source URL or source reference.";
    return accessSourceExists(db,releaseId,sourceId);
  }
  return "";
}

export async function onRequestPost({ request, env }) {
  const access = await adminGuard(request, env, { write: true });
  if (access.response) return access.response;

  const parsed = await readJsonLimited(request, 160000);
  if (parsed.error) return adminResponse({ error: parsed.error }, parsed.status);
  const body = parsed.body || {};
  const recordType = String(body.recordType || "");
  const recordKey = String(body.recordKey || "").trim();
  const operation = String(body.operation || "upsert");
  const reason = String(body.changeReason || "").trim().slice(0, 500);
  const suppliedReleaseId = String(body.baseReleaseId || "").trim();

  if (!RECORD_TYPES.has(recordType)) return adminResponse({ error: "Choose person, company, country or ownership." }, 400);
  if (!KEY_PATTERN.test(recordKey)) return adminResponse({ error: "Record key must be a valid stable slug or identifier." }, 400);
  if (!["upsert", "delete"].includes(operation)) return adminResponse({ error: "Unsupported publishing operation." }, 400);
  if (reason.length < 8) return adminResponse({ error: "Explain the change (at least 8 characters)." }, 400);
  if (operation === "delete" && recordType === "country") {
    return adminResponse({ error: "Country directory entries cannot be deleted from Admin; the 195-country ISO baseline must remain intact." }, 400);
  }

  try {
    const release = await getActiveRelease(access.db);
    if (!release) return adminResponse({ error: "No active research release is available." }, 503);
    if (!suppliedReleaseId || suppliedReleaseId !== release.release_id) {
      return adminResponse({ error: "The active data release changed. Refresh Records and retry against the latest version." }, 409);
    }

    const existingOverride = await access.db.prepare(
      "SELECT status,payload_json,revision_number FROM intel_live_record_overrides WHERE record_type=? AND record_key=? LIMIT 1"
    ).bind(recordType, recordKey).first();
    const baseline = await readBasePayload(access.db, release.release_id, recordType, recordKey);
    const beforePayload = existingOverride && existingOverride.status === "published"
      ? parseStoredJson(existingOverride.payload_json, {})
      : baseline;
    const currentlyExists = Boolean(beforePayload);

    if (operation === "delete") {
      if (!currentlyExists || existingOverride?.status === "deleted") {
        return adminResponse({ error: "This record is already deleted or does not exist." }, 404);
      }
      if (recordType === "person" || recordType === "company") {
        const activeOwnerships = await getEffectiveRecords(access.db, release.release_id, "ownership");
        const linked = activeOwnerships.records.some(item =>
          item.payload?.person_slug === recordKey || item.payload?.company_slug === recordKey
        );
        if (linked) return adminResponse({
          error: "This record is still referenced by published ownership evidence. Remove or revise those ownership links first."
        }, 409);
      }
      const now = new Date().toISOString();
      const revision = Number(existingOverride?.revision_number || 0) + 1;
      const payloadJson = JSON.stringify(beforePayload);
      await access.db.batch([
        access.db.prepare(
          "INSERT INTO intel_live_record_overrides (record_type,record_key,status,operation,payload_json,base_release_id,revision_number,actor_email,change_reason,created_at,updated_at) " +
          "VALUES (?,?,'deleted','deleted',?,?,?,?,?,?,?) ON CONFLICT(record_type,record_key) DO UPDATE SET status='deleted',operation='deleted',payload_json=excluded.payload_json,base_release_id=excluded.base_release_id,revision_number=excluded.revision_number,actor_email=excluded.actor_email,change_reason=excluded.change_reason,updated_at=excluded.updated_at"
        ).bind(recordType, recordKey, payloadJson, release.release_id, revision, access.user.email, reason, now, now),
        access.db.prepare(
          "INSERT INTO intel_admin_audit (audit_id,actor_email,action,entity_type,entity_key,before_json,after_json,reason,created_at) VALUES (?,?,?,?,?,?,?,?,?)"
        ).bind(crypto.randomUUID(), access.user.email, "published_delete", recordType, recordKey, payloadJson, null, reason, now)
      ]);
      return adminResponse({
        ok: true, operation: "deleted", recordType, recordKey, revisionNumber: revision,
        publishState: "live", message: "Record removed from public API lists. The original release and audit history remain intact."
      });
    }

    if (typeof body.payload !== "object" || body.payload === null || Array.isArray(body.payload)) {
      return adminResponse({ error: "Record payload must be a JSON object." }, 400);
    }
    const payload = { ...body.payload };
    if (recordType === "ownership") {
      const linkError = await validateOwnershipLinks(access.db, release.release_id, payload);
      if (linkError) return adminResponse({ error: linkError }, 400);
    } else {
      const errors = validateForPublic(recordType, recordKey, payload);
      if (errors.length) return adminResponse({ error: errors.join(" ") }, 400);
    }

    if (recordType === "country" && !baseline) {
      return adminResponse({ error: "Adding countries is disabled to protect the canonical 195-country ISO baseline. Existing countries can be edited." }, 400);
    }
    const payloadJson = JSON.stringify(payload);
    if (new TextEncoder().encode(payloadJson).byteLength > 131072) {
      return adminResponse({ error: "A record must be 128 KiB or smaller." }, 413);
    }

    const action = existingOverride?.status === "deleted" ? "restored"
      : currentlyExists ? "updated" : "created";
    if (action === "created" && recordType === "country") {
      return adminResponse({ error: "Country creation is disabled to preserve the canonical 195-country baseline." }, 400);
    }
    const now = new Date().toISOString();
    const revision = Number(existingOverride?.revision_number || 0) + 1;
    const beforeJson = beforePayload ? JSON.stringify(beforePayload) : null;
    const afterHash = await sha256Hex(payloadJson);
    await access.db.batch([
      access.db.prepare(
        "INSERT INTO intel_live_record_overrides (record_type,record_key,status,operation,payload_json,base_release_id,revision_number,actor_email,change_reason,created_at,updated_at) " +
        "VALUES (?,?,'published',?,?,?,?,?,?,?,?) ON CONFLICT(record_type,record_key) DO UPDATE SET status='published',operation=excluded.operation,payload_json=excluded.payload_json,base_release_id=excluded.base_release_id,revision_number=excluded.revision_number,actor_email=excluded.actor_email,change_reason=excluded.change_reason,updated_at=excluded.updated_at"
      ).bind(recordType, recordKey, action, payloadJson, release.release_id, revision, access.user.email, reason, now, now),
      access.db.prepare(
        "INSERT INTO intel_admin_audit (audit_id,actor_email,action,entity_type,entity_key,before_json,after_json,reason,created_at) VALUES (?,?,?,?,?,?,?,?,?)"
      ).bind(crypto.randomUUID(), access.user.email, "published_" + action, recordType, recordKey, beforeJson, payloadJson, reason, now)
    ]);

    return adminResponse({
      ok: true, operation: action, recordType, recordKey, revisionNumber: revision,
      releaseId: release.release_id, contentHash: afterHash, publishState: "live",
      publicUrl: recordType === "person" ? "/profile.html?slug=" + encodeURIComponent(recordKey) : null,
      message: "Saved to the live publishing layer. Public API readers now return this version."
    }, action === "created" ? 201 : 200);
  } catch (error) {
    return adminResponse({ error: error?.message || "Live publishing failed." }, 503);
  }
}
