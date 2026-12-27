import { adminGuard, adminResponse, parseStoredJson } from "../../_lib/admin.js";

export async function onRequestGet({ env }) {
  const access = await adminGuard(new Request("https://richlist.pages.dev/api/admin/drafts-export"), env);
  if (access.response) return access.response;
  try {
    const result = await access.db.prepare(
      "SELECT draft_id,record_type,record_key,base_release_id,base_payload_sha256,payload_json,change_reason,reviewed_by,reviewed_at,review_note " +
      "FROM intel_editor_drafts WHERE status='ready_for_export' ORDER BY updated_at ASC LIMIT 500"
    ).all();
    const data = (result.results || []).map(row => ({
      draftId: row.draft_id,
      recordType: row.record_type,
      recordKey: row.record_key,
      baseReleaseId: row.base_release_id,
      basePayloadSha256: row.base_payload_sha256,
      changeReason: row.change_reason,
      reviewedBy: row.reviewed_by,
      reviewedAt: row.reviewed_at,
      reviewNote: row.review_note,
      payload: parseStoredJson(row.payload_json, {})
    }));
    return adminResponse({
      exportedAt: new Date().toISOString(),
      count: data.length,
      publishMethod: "Apply these reviewed JSON changes to the repository data files through a GitHub pull request, run the validation workflow, merge, then run the first-party dataset sync. This export does not publish website data.",
      data
    });
  } catch {
    return adminResponse({ error: "Approved editorial changes could not be exported." },503);
  }
}
