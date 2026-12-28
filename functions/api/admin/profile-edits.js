import { adminGuard, adminResponse, getActiveRelease, parseStoredJson, readJsonLimited } from "../../_lib/admin.js";
import { sha256Hex } from "../../_lib/auth.js";
import { validateDraftPayload } from "../../_lib/editor-validation.js";
import { validateProfileEdit } from "../../_lib/profile_claims.js";

export async function onRequestGet({ request, env }) {
  const access = await adminGuard(request, env);
  if (access.response) return access.response;
  if (!env.RICHDB) return adminResponse({ error: "Profile-claim storage is not configured." }, 503);
  const status = new URL(request.url).searchParams.get("status") || "pending";
  if (!["pending", "sent_to_editorial", "rejected", "all"].includes(status)) {
    return adminResponse({ error: "Invalid profile edit status filter." }, 400);
  }
  try {
    const result = await env.RICHDB.prepare(
      "SELECT edit_id,claim_id,person_slug,requester_user_id,requester_email,fields_json,source_urls_json,change_reason,status,editorial_draft_id,created_at,updated_at,reviewed_by,reviewed_at,review_note " +
      "FROM profile_edit_requests " + (status === "all" ? "" : "WHERE status=? ") +
      "ORDER BY created_at DESC LIMIT 200"
    ).bind(...(status === "all" ? [] : [status])).all();
    return adminResponse({
      edits: (result.results || []).map(row => ({
        ...row,
        fields: parseStoredJson(row.fields_json, {}),
        sourceUrls: parseStoredJson(row.source_urls_json, [])
      })),
      status
    });
  } catch {
    return adminResponse({ error: "Profile edit queue is not ready. Apply migrations/0010_profile_claims.sql to RICHDB." }, 503);
  }
}

export async function onRequestPost({ request, env }) {
  const access = await adminGuard(request, env, { write: true });
  if (access.response) return access.response;
  if (!env.RICHDB) return adminResponse({ error: "Profile-claim storage is not configured." }, 503);
  const parsed = await readJsonLimited(request, 10000);
  if (parsed.error) return adminResponse({ error: parsed.error }, parsed.status);
  const body = parsed.body || {};
  const editId = String(body.editId || "").trim();
  const action = String(body.action || "");
  const reviewNote = String(body.reviewNote || "").trim().slice(0, 800);
  if (!/^[0-9a-f-]{36}$/i.test(editId)) return adminResponse({ error: "Invalid profile edit ID." }, 400);
  if (!["forward_to_editorial", "reject"].includes(action)) return adminResponse({ error: "Choose forward_to_editorial or reject." }, 400);
  if (reviewNote.length < 8) return adminResponse({ error: "Add a review note of at least 8 characters." }, 400);

  try {
    const edit = await env.RICHDB.prepare(
      "SELECT * FROM profile_edit_requests WHERE edit_id=? LIMIT 1"
    ).bind(editId).first();
    if (!edit || edit.status !== "pending") return adminResponse({ error: "Only a pending profile edit can be reviewed." }, 409);

    if (action === "reject") {
      const now = Math.floor(Date.now() / 1000);
      const [update,audit] = await env.RICHDB.batch([
        env.RICHDB.prepare(
          "UPDATE profile_edit_requests SET status='rejected',reviewed_by=?,reviewed_at=?,review_note=?,updated_at=? WHERE edit_id=? AND status='pending'"
        ).bind(access.user.email,now,reviewNote,now,editId),
        env.RICHDB.prepare(
          "INSERT INTO profile_claim_audit (event_id,claim_id,edit_id,actor_user_id,actor_role,action,entity_key,summary,metadata_json,created_at) " +
          "SELECT ?,?,?,?,'reviewer','edit_rejected',?,?,?,?,? WHERE EXISTS " +
          "(SELECT 1 FROM profile_edit_requests WHERE edit_id=? AND status='rejected' AND reviewed_by=? AND reviewed_at=?)"
        ).bind(
          crypto.randomUUID(),edit.claim_id,editId,access.user.id,edit.person_slug,
          "Reviewer rejected a profile edit proposal.",JSON.stringify({reviewNote}),now,
          editId,"rejected",access.user.email,now
        )
      ]);
      if (!Number(update.meta?.changes || 0)) return adminResponse({ error: "The edit request changed during review. Refresh the queue." },409);
      if (!Number(audit.meta?.changes || 0)) return adminResponse({ error: "The edit was rejected but its RICHDB audit event was not written. Stop further reviews and inspect RICHDB." },503);
      return adminResponse({ ok: true, editId, status: "rejected", auditLogged: true, note: "The suggestion was rejected. The published profile is unchanged." });
    }

    const claim = await env.RICHDB.prepare(
      "SELECT status FROM profile_claims WHERE claim_id=? AND person_slug=? AND claimant_user_id=? LIMIT 1"
    ).bind(edit.claim_id,edit.person_slug,edit.requester_user_id).first();
    if (!claim || claim.status !== "verified") {
      return adminResponse({ error: "The profile claim is no longer verified; this proposal cannot be forwarded." }, 403);
    }

    const release = await getActiveRelease(access.db);
    if (!release) return adminResponse({ error: "No active research release is available." }, 503);
    const record = await access.db.prepare(
      "SELECT payload_json,status FROM intel_records WHERE release_id=? AND record_type='person' AND record_key=? LIMIT 1"
    ).bind(release.release_id,edit.person_slug).first();
    if (!record || record.status !== "published") return adminResponse({ error: "The person is no longer in the active published release." }, 404);

    const baseline = parseStoredJson(record.payload_json, {});
    const fields = parseStoredJson(edit.fields_json, {});
    const sourceUrls = parseStoredJson(edit.source_urls_json, []);
    const ownerChanges = validateProfileEdit(fields, sourceUrls);
    if (ownerChanges.errors.length) return adminResponse({ error: ownerChanges.errors.join(" ") }, 400);

    const accessedDate = new Date().toISOString().slice(0, 10);
    const evidence = ownerChanges.sourceUrls.map((url,index) => ({
      title: "Profile claim evidence " + (index + 1),
      publisher: "Evidence submitted by verified profile manager",
      url,
      published_date: "",
      accessed_date: accessedDate,
      source_type: "profile_claim_evidence"
    }));
    const merged = {
      ...baseline,
      ...ownerChanges.fields,
      sources: [
        ...(Array.isArray(baseline.sources) ? baseline.sources : []),
        ...evidence
      ]
    };
    const validation = validateDraftPayload("person",edit.person_slug,merged);
    if (validation.length) return adminResponse({ error: validation.join(" ") }, 400);

    const now = new Date().toISOString();
    const draftId = "claim-" + editId;
    const existingDraft = await access.db.prepare(
      "SELECT draft_id,status FROM intel_editor_drafts WHERE draft_id=? LIMIT 1"
    ).bind(draftId).first();
    if (!existingDraft) {
      const baselineJson = JSON.stringify(baseline);
      const payloadJson = JSON.stringify(merged);
      const baseHash = await sha256Hex(baselineJson);
      const reason = ("Verified profile manager suggestion: " + edit.change_reason + " | " + reviewNote).slice(0, 500);
      await access.db.batch([
        access.db.prepare(
          "INSERT INTO intel_editor_drafts (draft_id,record_type,record_key,base_release_id,base_payload_sha256,payload_json,change_reason,status,created_by,created_at,updated_at) VALUES (?,'person',?,?,?,?,?,'draft',?,?,?)"
        ).bind(draftId,edit.person_slug,release.release_id,baseHash,payloadJson,reason,edit.requester_email,now,now),
        access.db.prepare(
          "INSERT INTO intel_editor_revisions (revision_id,draft_id,action,before_json,after_json,reason,actor_email,created_at) VALUES (?,?,?, ?,?,?,?,?)"
        ).bind(crypto.randomUUID(),draftId,"profile_claim_forwarded",baselineJson,payloadJson,reason,edit.requester_email,now)
      ]);
    } else if (existingDraft.status !== "draft") {
      return adminResponse({ error: "An editorial draft already exists for this request but is no longer open. Review it in the editorial drafts panel." }, 409);
    }

    const epoch = Math.floor(Date.now() / 1000);
    const [update,audit] = await env.RICHDB.batch([
      env.RICHDB.prepare(
        "UPDATE profile_edit_requests SET status='sent_to_editorial',editorial_draft_id=?,reviewed_by=?,reviewed_at=?,review_note=?,updated_at=? WHERE edit_id=? AND status='pending'"
      ).bind(draftId,access.user.email,epoch,reviewNote,epoch,editId),
      env.RICHDB.prepare(
        "INSERT INTO profile_claim_audit (event_id,claim_id,edit_id,actor_user_id,actor_role,action,entity_key,summary,metadata_json,created_at) " +
        "SELECT ?,?,?,?,'reviewer','edit_forwarded',?,?,?,?,? WHERE EXISTS " +
        "(SELECT 1 FROM profile_edit_requests WHERE edit_id=? AND status='sent_to_editorial' AND reviewed_by=? AND reviewed_at=?)"
      ).bind(
        crypto.randomUUID(),edit.claim_id,editId,access.user.id,edit.person_slug,
        "Reviewer forwarded an accepted profile edit to the editorial draft queue.",
        JSON.stringify({editorialDraftId:draftId,reviewNote}),epoch,
        editId,"sent_to_editorial",access.user.email,epoch
      )
    ]);
    if (!Number(update.meta?.changes || 0)) return adminResponse({ error: "The edit request changed during review. Refresh the queue." },409);
    if (!Number(audit.meta?.changes || 0)) return adminResponse({ error: "The edit was forwarded but its RICHDB audit event was not written. Stop further reviews and inspect RICHDB." },503);

    try {
      await access.db.prepare(
        "INSERT INTO intel_admin_audit (audit_id,actor_email,action,entity_type,entity_key,before_json,after_json,reason,created_at) VALUES (?,?,?,?,?,?,?,?,?)"
      ).bind(
        crypto.randomUUID(),access.user.email,"profile_edit_forwarded","profile_edit_request",editId,
        JSON.stringify({ status: "pending" }),
        JSON.stringify({ status: "sent_to_editorial", editorialDraftId: draftId }),
        reviewNote,now
      ).run();
    } catch {
      // The draft and request status are authoritative; audit metadata is supplementary.
    }

    return adminResponse({
      ok: true,
      editId,
      status: "sent_to_editorial",
      editorialDraftId: draftId,
      note: "Forwarded to the existing editorial draft queue. It remains unpublished until an editor reviews, exports and syncs the release."
    });
  } catch (error) {
    return adminResponse({ error: error.message || "The profile edit could not be reviewed." }, 503);
  }
}
