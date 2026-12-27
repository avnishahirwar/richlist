import { adminGuard, adminResponse, getActiveRelease, readJsonLimited } from "../../_lib/admin.js";

export async function onRequestPost({ request, env }) {
  const access = await adminGuard(request, env, { write: true });
  if (access.response) return access.response;
  const parsed = await readJsonLimited(request, 8000);
  if (parsed.error) return adminResponse({ error: parsed.error }, parsed.status);
  const body = parsed.body;
  const draftId = String(body.draftId || "").trim();
  const status = String(body.status || "");
  const reviewNote = String(body.reviewNote || "").trim().slice(0, 500);
  if (!draftId || !["ready_for_export", "rejected"].includes(status)) {
    return adminResponse({ error: "Choose a draft and set its status to ready_for_export or rejected." }, 400);
  }
  if (reviewNote.length < 8) return adminResponse({ error: "Add a review note of at least 8 characters." }, 400);

  try {
    const draft = await access.db.prepare(
      "SELECT draft_id,record_type,record_key,base_release_id,payload_json,status FROM intel_editor_drafts WHERE draft_id=? LIMIT 1"
    ).bind(draftId).first();
    if (!draft || draft.status !== "draft") return adminResponse({ error: "Only an open draft can be reviewed." }, 409);
    if (status === "ready_for_export") {
      const active = await getActiveRelease(access.db);
      if (!active || active.release_id !== draft.base_release_id) {
        return adminResponse({
          error: "The published dataset changed after this draft was created. Re-open the current record and prepare a fresh draft before export."
        },409);
      }
    }

    const now = new Date().toISOString();
    await access.db.batch([
      access.db.prepare(
        "UPDATE intel_editor_drafts SET status=?,reviewed_by=?,reviewed_at=?,review_note=?,updated_at=? WHERE draft_id=? AND status='draft'"
      ).bind(status, access.user.email, now, reviewNote, now, draftId),
      access.db.prepare(
        "INSERT INTO intel_editor_revisions (revision_id,draft_id,action,before_json,after_json,reason,actor_email,created_at) VALUES (?,?,?,?,?,?,?,?)"
      ).bind(crypto.randomUUID(), draftId, status, draft.payload_json, draft.payload_json, reviewNote, access.user.email, now)
    ]);
    return adminResponse({
      ok: true,
      draftId,
      status,
      note: status === "ready_for_export"
        ? "The draft is ready for repository review/export. It has not been published."
        : "The draft was rejected and remains in the audit history."
    });
  } catch {
    return adminResponse({ error: "The draft review could not be saved." }, 503);
  }
}
