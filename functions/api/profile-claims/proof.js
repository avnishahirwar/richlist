import { json, sameOrigin, getSessionUser } from "../../_lib/auth.js";
import { consumeAuthRateLimit } from "../../_lib/local_auth.js";
import { readJsonLimited } from "../../_lib/admin.js";
import { validateProofSubmission } from "../../_lib/profile_claims.js";

export async function onRequestPost({ request, env }) {
  if (env.PROFILE_CLAIMS_ENABLED !== "true") return json({ error: "Profile claiming is not open yet." }, 503);
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (!env.RICHDB) return json({ error: "Profile claim storage is not configured." }, 503);

  const user = await getSessionUser(request, env).catch(() => null);
  if (!user) return json({ error: "Sign in to your RICHLIST account first." }, 401);
  const parsed = await readJsonLimited(request, 5000);
  if (parsed.error) return json({ error: parsed.error }, parsed.status);
  const validation = validateProofSubmission(parsed.body);
  if (validation.errors.length) return json({ error: validation.errors.join(" ") }, 400);
  const { claimId, proofUrl } = validation.value;

  try {
    const now = Math.floor(Date.now()/1000);
    const allowed = await consumeAuthRateLimit(env.RICHDB, "profile_claim_proof", user.id, 5, 3600, now);
    if (!allowed) return json({ error: "Too many proof submissions. Please try again later." }, 429);
    const claim = await env.RICHDB.prepare(
      "SELECT claim_id,status,expires_at FROM profile_claims WHERE claim_id=? AND user_id=? LIMIT 1"
    ).bind(claimId, user.id).first();
    if (!claim) return json({ error: "This claim request was not found for your account." }, 404);
    if (claim.status !== "awaiting_proof") return json({ error: "This claim is no longer waiting for proof submission." }, 409);
    if (Number(claim.expires_at) <= now) {
      const expired = await env.RICHDB.prepare("UPDATE profile_claims SET status='expired',updated_at=? WHERE claim_id=? AND status='awaiting_proof'")
        .bind(now, claimId).run();
      if (Number(expired.meta?.changes || 0)) {
        await env.RICHDB.prepare(
          "INSERT INTO profile_claim_audit (event_id,claim_id,actor_user_id,actor_role,action,entity_key,summary,metadata_json,created_at) " +
          "VALUES (?,?,?,'system','claim_expired',?,?,?,?)"
        ).bind(crypto.randomUUID(),claimId,user.id,claimId,"The verification code expired before proof was submitted.",JSON.stringify({expiredAt:now}),now).run();
      }
      return json({ error: "This verification code has expired. Start a new claim request." }, 410);
    }

    await env.RICHDB.batch([
      env.RICHDB.prepare(
        "UPDATE profile_claims SET proof_url=?,status='pending_review',updated_at=? WHERE claim_id=? AND user_id=? AND status='awaiting_proof'"
      ).bind(proofUrl, now, claimId, user.id),
      env.RICHDB.prepare(
        "INSERT INTO profile_claim_audit (event_id,claim_id,actor_user_id,actor_role,action,entity_key,summary,metadata_json,created_at) " +
        "SELECT ?,?,?,'claimant','proof_submitted',?,?,?,? WHERE EXISTS " +
        "(SELECT 1 FROM profile_claims WHERE claim_id=? AND user_id=? AND status='pending_review' AND proof_url=?)"
      ).bind(crypto.randomUUID(),claimId,user.id,claimId,"Official-channel proof URL submitted for manual review.",JSON.stringify({proofUrl}),now,claimId,user.id,proofUrl)
    ]);
    return json({
      ok: true,
      status: "pending_review",
      note: "Your proof URL has been submitted. RICHLIST will check that the one-time code is published on the official channel you control. No profile facts are changed while the claim is under review."
    });
  } catch {
    return json({ error: "Proof submission could not be saved. Confirm migration 0010 is applied to RICHDB." }, 503);
  }
}