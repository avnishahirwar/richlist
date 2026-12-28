import { adminGuard, adminResponse, readJsonLimited } from "../../_lib/admin.js";
import { sha256Hex } from "../../_lib/auth.js";

export async function onRequestGet({ request, env }) {
  const access = await adminGuard(request, env);
  if (access.response) return access.response;
  if (!env.RICHDB) return adminResponse({ error: "Profile-claim storage is not configured." }, 503);

  const params = new URL(request.url).searchParams;
  const status = params.get("status") || "pending_verification";
  const allowed = ["pending_verification", "verified", "rejected", "revoked", "all"];
  if (!allowed.includes(status)) return adminResponse({ error: "Invalid claim status filter." }, 400);

  try {
    const result = await env.RICHDB.prepare(
      "SELECT claim_id,person_slug,person_name,claimant_user_id,claimant_email,claimant_name,claim_type,representative_role,official_url,claim_reason,status,submitted_at,updated_at,expires_at,verified_at,reviewed_by,reviewed_at,review_note " +
      "FROM profile_claims " + (status === "all" ? "" : "WHERE status=? ") +
      "ORDER BY submitted_at DESC LIMIT 200"
    ).bind(...(status === "all" ? [] : [status])).all();
    return adminResponse({ claims: result.results || [], status });
  } catch {
    return adminResponse({ error: "Claim queue is not ready. Apply migrations/0010_profile_claims.sql to RICHDB." }, 503);
  }
}

export async function onRequestPost({ request, env }) {
  const access = await adminGuard(request, env, { write: true });
  if (access.response) return access.response;
  if (!env.RICHDB) return adminResponse({ error: "Profile-claim storage is not configured." }, 503);

  const parsed = await readJsonLimited(request, 10000);
  if (parsed.error) return adminResponse({ error: parsed.error }, parsed.status);
  const body = parsed.body || {};
  const claimId = String(body.claimId || "").trim();
  const action = String(body.action || "");
  const reviewNote = String(body.reviewNote || "").trim().slice(0, 800);
  if (!/^[0-9a-f-]{36}$/i.test(claimId)) return adminResponse({ error: "Invalid claim ID." }, 400);
  if (!["verify", "reject", "revoke"].includes(action)) return adminResponse({ error: "Choose verify, reject or revoke." }, 400);
  if (reviewNote.length < 8) return adminResponse({ error: "Add a review note of at least 8 characters." }, 400);

  const claim = await env.RICHDB.prepare(
    "SELECT claim_id,person_slug,claimant_user_id,claimant_email,claim_type,status,challenge_code_hash,expires_at " +
    "FROM profile_claims WHERE claim_id=? LIMIT 1"
  ).bind(claimId).first();
  if (!claim) return adminResponse({ error: "The profile claim was not found." }, 404);

  const now = Math.floor(Date.now() / 1000);
  if (action === "verify") {
    if (claim.status !== "pending_verification") return adminResponse({ error: "Only a pending claim can be verified." }, 409);
    if (Number(claim.expires_at) <= now) return adminResponse({ error: "The verification code has expired. Ask the claimant to submit a fresh code." }, 409);
    const submittedCode = String(body.verificationCode || "").trim().toUpperCase();
    if (!submittedCode || (await sha256Hex(submittedCode)) !== claim.challenge_code_hash) {
      return adminResponse({ error: "The code observed on the submitted official URL does not match this claim." }, 400);
    }
    const existing = await env.RICHDB.prepare(
      "SELECT claim_id FROM profile_claims WHERE person_slug=? AND status='verified' LIMIT 1"
    ).bind(claim.person_slug).first();
    if (existing) return adminResponse({ error: "This person profile already has an active verified manager. Revoke the existing claim only after an independently documented review." }, 409);
  } else if (action === "reject" && claim.status !== "pending_verification") {
    return adminResponse({ error: "Only a pending claim can be rejected." }, 409);
  } else if (action === "revoke" && claim.status !== "verified") {
    return adminResponse({ error: "Only an active verified claim can be revoked." }, 409);
  }

  const nextStatus = action === "verify" ? "verified" : action === "reject" ? "rejected" : "revoked";
  try {
    const auditAction = action === "verify" ? "claim_verified" : action === "reject" ? "claim_rejected" : "claim_revoked";
    const auditSummary = "Reviewer set profile claim status to " + nextStatus + ".";
    const auditMetadata = JSON.stringify({claimType:claim.claim_type,reviewNote});
    const [update,audit] = await env.RICHDB.batch([
      env.RICHDB.prepare(
        "UPDATE profile_claims SET status=?,verified_at=?,reviewed_by=?,reviewed_at=?,review_note=?,updated_at=? WHERE claim_id=? AND status=?"
      ).bind(nextStatus, action === "verify" ? now : null, access.user.email, now, reviewNote, now, claimId, claim.status),
      env.RICHDB.prepare(
        "INSERT INTO profile_claim_audit (event_id,claim_id,actor_user_id,actor_role,action,entity_key,summary,metadata_json,created_at) " +
        "SELECT ?,?,?,'reviewer',?,?,?,?,? WHERE EXISTS " +
        "(SELECT 1 FROM profile_claims WHERE claim_id=? AND status=? AND reviewed_by=? AND reviewed_at=?)"
      ).bind(
        crypto.randomUUID(),claimId,access.user.id,auditAction,claim.person_slug,auditSummary,auditMetadata,now,
        claimId,nextStatus,access.user.email,now
      )
    ]);
    if (!Number(update.meta?.changes || 0)) return adminResponse({ error: "The claim changed during review. Refresh the queue." },409);
    if (!Number(audit.meta?.changes || 0)) return adminResponse({ error: "Claim state was saved but its append-only audit event was not written. Stop further reviews and inspect RICHDB." },503);

    let auditLogged = false;
    try {
      await access.db.prepare(
        "INSERT INTO intel_admin_audit (audit_id,actor_email,action,entity_type,entity_key,before_json,after_json,reason,created_at) VALUES (?,?,?,?,?,?,?,?,?)"
      ).bind(
        crypto.randomUUID(), access.user.email, "profile_claim_" + action, "profile_claim", claimId,
        JSON.stringify({ status: claim.status }),
        JSON.stringify({ status: nextStatus, personSlug: claim.person_slug, claimantEmail: claim.claimant_email }),
        reviewNote, new Date().toISOString()
      ).run();
      auditLogged = true;
    } catch {
      // Claim status is stored in RICHDB; audit logging is reported separately.
    }

    return adminResponse({
      ok: true,
      claimId,
      status: nextStatus,
      auditLogged,
      note: action === "verify"
        ? "Identity/authority verified. The badge reflects profile-manager verification only; it does not verify wealth, rank or company ownership."
        : action === "revoke"
          ? "Verified claim revoked. The public verification badge will disappear."
          : "Claim rejected. No profile content was changed."
    });
  } catch (error) {
    return adminResponse({ error: error.message || "Claim review could not be saved." }, 503);
  }
}
