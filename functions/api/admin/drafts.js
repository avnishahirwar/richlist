import { adminGuard, adminResponse, getActiveRelease, parseStoredJson } from "../../_lib/admin.js";
import { sha256Hex } from "../../_lib/auth.js";
import { validateDraftPayload } from "../../_lib/editor-validation.js";
import { readJsonLimited } from "../../_lib/admin.js";

const RECORD_TYPES = {
  person: "person",
  company: "company",
  country: "country"
};

async function getBaseRecord(db, releaseId, recordType, recordKey) {
  if (recordType === "ownership") {
    const row = await db.prepare(
      "SELECT payload_json FROM intel_ownership_relationships WHERE release_id=? AND relationship_id=? LIMIT 1"
    ).bind(releaseId, recordKey).first();
    return row ? parseStoredJson(row.payload_json, {}) : null;
  }
  const row = await db.prepare(
    "SELECT payload_json FROM intel_records WHERE release_id=? AND record_type=? AND record_key=? LIMIT 1"
  ).bind(releaseId, RECORD_TYPES[recordType], recordKey).first();
  return row ? parseStoredJson(row.payload_json, {}) : null;
}

export async function onRequestGet({ request, env }) {
  const access = await adminGuard(request, env);
  if (access.response) return access.response;
  try {
    const result = await access.db.prepare(
      "SELECT draft_id,record_type,record_key,base_release_id,base_payload_sha256,payload_json,change_reason,status,created_by,created_at,updated_at,reviewed_by,reviewed_at,review_note " +
      "FROM intel_editor_drafts ORDER BY updated_at DESC LIMIT 200"
    ).all();
    return adminResponse({
      data: (result.results || []).map(row => ({
        ...row,
        payload: parseStoredJson(row.payload_json, {})
      }))
    });
  } catch {
    return adminResponse({ error: "Editorial draft storage is not ready. Apply migration 0006 first." }, 503);
  }
}

export async function onRequestPost({ request, env }) {
  const access = await adminGuard(request, env, { write: true });
  if (access.response) return access.response;
  const parsed = await readJsonLimited(request, 160000);
  if (parsed.error) return adminResponse({ error: parsed.error }, parsed.status);
  const body = parsed.body;
  const recordType = String(body.recordType || "");
  const recordKey = String(body.recordKey || "").trim();
  const payload = body.payload;
  const reason = String(body.changeReason || "").trim().slice(0, 500);
  if (reason.length < 8) return adminResponse({ error: "Explain the reason for this change (at least 8 characters)." }, 400);

  const errors = validateDraftPayload(recordType, recordKey, payload);
  if (errors.length) return adminResponse({ error: errors.join(" ") }, 400);
  let payloadJson;
  try { payloadJson = JSON.stringify(payload); } catch { return adminResponse({ error: "Record payload is not valid JSON." }, 400); }
  if (new TextEncoder().encode(payloadJson).byteLength > 131072) {
    return adminResponse({ error: "A record draft must be 128 KiB or smaller." }, 413);
  }

  try {
    const release = await getActiveRelease(access.db);
    if (!release) return adminResponse({ error: "No active research release is available." }, 503);
    const baseline = await getBaseRecord(access.db, release.release_id, recordType, recordKey);
    if (recordType === "ownership") {
      const [person, company] = await Promise.all([
        access.db.prepare("SELECT 1 AS found FROM intel_records WHERE release_id=? AND record_type='person' AND record_key=? LIMIT 1")
          .bind(release.release_id, payload.person_slug).first(),
        access.db.prepare("SELECT 1 AS found FROM intel_records WHERE release_id=? AND record_type='company' AND record_key=? LIMIT 1")
          .bind(release.release_id, payload.company_slug).first()
      ]);
      if (!person || !company) {
        return adminResponse({ error: "Ownership records must reference a person and company that exist in the active release." }, 400);
      }
      const hasEvidence = Boolean(payload.source_url || payload.source_id ||
        (Array.isArray(payload.sources) && payload.sources.some(item => item && (item.url || item.source_url))));
      if (!hasEvidence) return adminResponse({ error: "Ownership changes need a source URL or evidence reference." }, 400);
    }
    const baselineJson = baseline ? JSON.stringify(baseline) : "";
    const baseHash = baselineJson ? await sha256Hex(baselineJson) : "";
    const now = new Date().toISOString();
    const draftId = String(body.draftId || "").trim();
    let existing = null;
    if (draftId) {
      existing = await access.db.prepare(
        "SELECT draft_id,record_type,record_key,base_release_id,payload_json,status FROM intel_editor_drafts WHERE draft_id=? LIMIT 1"
      ).bind(draftId).first();
      if (!existing || existing.status !== "draft" ||
          existing.record_type !== recordType || existing.record_key !== recordKey) {
        return adminResponse({ error: "The draft ID, record type or record key does not match an open draft." }, 409);
      }
      if (existing.base_release_id !== release.release_id) {
        return adminResponse({ error: "The published release changed after this draft was opened. Reload the latest record and create a fresh draft." }, 409);
      }
    } else {
      existing = await access.db.prepare(
        "SELECT draft_id,record_type,record_key,base_release_id,payload_json,status FROM intel_editor_drafts WHERE record_type=? AND record_key=? AND status='draft' ORDER BY updated_at DESC LIMIT 1"
      ).bind(recordType, recordKey).first();
    }

    const id = existing?.draft_id || crypto.randomUUID();
    const beforeJson = existing?.payload_json || baselineJson || null;
    const draftWrite = existing
      ? access.db.prepare(
          "UPDATE intel_editor_drafts SET base_release_id=?,base_payload_sha256=?,payload_json=?,change_reason=?,updated_at=?,created_by=? WHERE draft_id=? AND status='draft'"
        ).bind(release.release_id, baseHash, payloadJson, reason, now, access.user.email, id)
      : access.db.prepare(
          "INSERT INTO intel_editor_drafts (draft_id,record_type,record_key,base_release_id,base_payload_sha256,payload_json,change_reason,status,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,'draft',?,?,?)"
        ).bind(id, recordType, recordKey, release.release_id, baseHash, payloadJson, reason, access.user.email, now, now);
    const revision = access.db.prepare(
      "INSERT INTO intel_editor_revisions (revision_id,draft_id,action,before_json,after_json,reason,actor_email,created_at) VALUES (?,?,?,?,?,?,?,?)"
    ).bind(crypto.randomUUID(), id, existing ? "draft_updated" : "draft_created", beforeJson, payloadJson, reason, access.user.email, now);
    await access.db.batch([draftWrite, revision]);
    return adminResponse({
      ok: true,
      draftId: id,
      status: "draft",
      baseReleaseId: release.release_id,
      basePayloadSha256: baseHash,
      publishNote: "This change is saved as a draft. Public pages change only after a reviewed repository update and a successful first-party data sync."
    }, existing ? 200 : 201);
  } catch (error) {
    return adminResponse({ error: error.message || "The editorial draft could not be saved." }, 503);
  }
}
