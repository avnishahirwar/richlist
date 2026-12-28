import { adminGuard, adminResponse, readJsonLimited } from "../../_lib/admin.js";

async function writeAudit(db, actor, action, entityType, entityKey, after, reason) {
  try {
    await db.prepare(
      "INSERT INTO intel_admin_audit (audit_id,actor_email,action,entity_type,entity_key,before_json,after_json,reason,created_at) " +
      "VALUES (?,?,?,?,?,NULL,?,?,?)"
    ).bind(crypto.randomUUID(),actor,action,entityType,entityKey,JSON.stringify(after),reason,new Date().toISOString()).run();
    return true;
  } catch {
    return false;
  }
}

export async function onRequestPost({ request, env }) {
  const access = await adminGuard(request, env, { write: true });
  if (access.response) return access.response;
  const parsed = await readJsonLimited(request, 8000);
  if (parsed.error) return adminResponse({ error: parsed.error },parsed.status);
  const body = parsed.body;
  const type = String(body.type || "");
  const id = String(body.id || "").trim();
  const decision = String(body.decision || "");
  const reviewNote = String(body.reviewNote || "").trim().slice(0,500);
  if (!id || !["claim","suggestion"].includes(type)) {
    return adminResponse({ error: "Choose a profile claim or correction request." },400);
  }
  if (reviewNote.length < 8) return adminResponse({ error: "Enter a review note of at least 8 characters." },400);

  const now = Math.floor(Date.now()/1000);
  try {
    if (type === "claim") {
      if (!["approve","reject","revoke"].includes(decision)) {
        return adminResponse({ error: "Choose approve, reject or revoke." },400);
      }
      const claim = await env.RICHDB.prepare(
        "SELECT claim_id,person_slug,user_id,proof_method,proof_url,status FROM profile_claims WHERE claim_id=? LIMIT 1"
      ).bind(id).first();
      if (!claim) return adminResponse({ error: "Profile claim not found." },404);
      if (decision === "approve") {
        if (claim.status !== "pending_review" || !claim.proof_url) {
          return adminResponse({ error: "Only a claim with submitted proof can be approved." },409);
        }
        if (body.proofReviewed !== true) {
          return adminResponse({ error: "Confirm that you manually checked the one-time code on the official channel." },400);
        }
      } else if (decision === "reject" && claim.status !== "pending_review") {
        return adminResponse({ error: "Only a claim pending review can be rejected." },409);
      } else if (decision === "revoke" && claim.status !== "approved") {
        return adminResponse({ error: "Only an approved claim can be revoked." },409);
      }

      const status = decision === "approve" ? "approved" : decision === "reject" ? "rejected" : "revoked";
      const auditAction = decision === "approve" ? "claim_approved" : decision === "reject" ? "claim_rejected" : "claim_revoked";
      const auditSummary = "Reviewer set profile claim status to " + status + ".";
      const auditMeta = JSON.stringify({personSlug:claim.person_slug,proofMethod:claim.proof_method,reviewNote});
      const [update,audit] = await env.RICHDB.batch([
        env.RICHDB.prepare(
          "UPDATE profile_claims SET status=?,reviewed_by=?,reviewed_at=?,review_note=?,verified_at=?,updated_at=? " +
          "WHERE claim_id=? AND status=?"
        ).bind(status,access.user.email,now,reviewNote,decision === "approve" ? now : null,now,id,claim.status),
        env.RICHDB.prepare(
          "INSERT INTO profile_claim_audit (event_id,claim_id,actor_user_id,actor_role,action,entity_key,summary,metadata_json,created_at) " +
          "SELECT ?,?,?, 'reviewer',?,?,?,?,? WHERE EXISTS " +
          "(SELECT 1 FROM profile_claims WHERE claim_id=? AND status=? AND reviewed_by=? AND reviewed_at=?)"
        ).bind(crypto.randomUUID(),id,access.user.id,auditAction,claim.person_slug,auditSummary,auditMeta,now,id,status,access.user.email,now)
      ]);
      if (!Number(update.meta?.changes || 0)) return adminResponse({ error: "The claim changed while it was being reviewed. Refresh the queue." },409);
      if (!Number(audit.meta?.changes || 0)) return adminResponse({ error: "The claim status was saved but its RICHDB audit event was not written. Stop further reviews and inspect the audit store." },503);

      const editorialAuditLogged = await writeAudit(
        access.db,access.user.email,"profile_claim_"+status,"profile_claim",id,
        { personSlug:claim.person_slug,status,proofMethod:claim.proof_method },reviewNote
      );
      return adminResponse({
        ok:true,type,status,auditLogged:true,editorialAuditLogged,
        note: decision === "approve"
          ? "Person claim verified. The public profile can now show the Verified Person badge; the claimant can submit correction suggestions."
          : decision === "revoke"
            ? "Verification revoked. The public verified state has been removed."
            : "Claim rejected. The profile remains unchanged."
      });
    }

    if (!["accept_for_editorial_review","reject"].includes(decision)) {
      return adminResponse({ error: "Choose accept for editorial review or reject." },400);
    }
    const suggestion = await env.RICHDB.prepare(
      "SELECT s.suggestion_id,s.person_slug,s.claim_id,s.field_key,s.status,c.status AS claim_status " +
      "FROM profile_change_suggestions s JOIN profile_claims c ON c.claim_id=s.claim_id WHERE s.suggestion_id=? LIMIT 1"
    ).bind(id).first();
    if (!suggestion) return adminResponse({ error: "Correction request not found." },404);
    if (suggestion.status !== "pending_review" || suggestion.claim_status !== "approved") {
      return adminResponse({ error: "This correction is no longer eligible for review." },409);
    }
    const nextStatus = decision === "accept_for_editorial_review" ? "accepted_for_editorial_review" : "rejected";
    const auditAction = decision === "accept_for_editorial_review"
      ? "correction_accepted_for_editorial_review" : "correction_rejected";
    const auditSummary = "Reviewer set correction status to " + nextStatus + ".";
    const auditMeta = JSON.stringify({personSlug:suggestion.person_slug,fieldKey:suggestion.field_key,reviewNote});
    const [update,audit] = await env.RICHDB.batch([
      env.RICHDB.prepare(
        "UPDATE profile_change_suggestions SET status=?,reviewed_by=?,reviewed_at=?,review_note=?,updated_at=? " +
        "WHERE suggestion_id=? AND status='pending_review'"
      ).bind(nextStatus,access.user.email,now,reviewNote,now,id),
      env.RICHDB.prepare(
        "INSERT INTO profile_claim_audit (event_id,claim_id,suggestion_id,actor_user_id,actor_role,action,entity_key,summary,metadata_json,created_at) " +
        "SELECT ?,?,?,?, 'reviewer',?,?,?,?,? WHERE EXISTS " +
        "(SELECT 1 FROM profile_change_suggestions WHERE suggestion_id=? AND status=? AND reviewed_by=? AND reviewed_at=?)"
      ).bind(crypto.randomUUID(),suggestion.claim_id,id,access.user.id,auditAction,id,auditSummary,auditMeta,now,id,nextStatus,access.user.email,now)
    ]);
    if (!Number(update.meta?.changes || 0)) return adminResponse({ error: "The correction changed while it was being reviewed. Refresh the queue." },409);
    if (!Number(audit.meta?.changes || 0)) return adminResponse({ error: "The correction status was saved but its RICHDB audit event was not written. Stop further reviews and inspect the audit store." },503);

    const editorialAuditLogged = await writeAudit(
      access.db,access.user.email,"profile_suggestion_"+nextStatus,"profile_suggestion",id,
      { personSlug:suggestion.person_slug,fieldKey:suggestion.field_key,status:nextStatus },reviewNote
    );
    return adminResponse({
      ok:true,type,status:nextStatus,auditLogged:true,editorialAuditLogged,
      note: decision === "accept_for_editorial_review"
        ? "Correction sent to the editorial queue. It is not published; an editor must verify the evidence and complete the normal profile-draft and GitHub publishing process."
        : "Correction rejected. The published profile remains unchanged."
    });
  } catch (error) {
    if (/unique|constraint/i.test(String(error?.message || ""))) {
      return adminResponse({ error: "Another claim is already verified for this profile. Review the existing verification before approving a competing claim." },409);
    }
    return adminResponse({ error: "Profile review could not be saved. Confirm migration 0010 is applied to RICHDB." },503);
  }
}