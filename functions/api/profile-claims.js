import { getSessionUser, json, sameOrigin } from "../_lib/auth.js";
import { consumeAuthRateLimit } from "../_lib/local_auth.js";
import { getActiveRelease, parseStoredJson, readJsonLimited } from "../_lib/admin.js";
import { createClaimChallenge, isClaimablePerson, validPersonSlug, validateClaimInput } from "../_lib/profile_claims.js";

export async function onRequestGet({ request, env }) {
  const slug = new URL(request.url).searchParams.get("slug") || "";
  if (!validPersonSlug(slug)) return json({ error: "Invalid person profile." }, 400);
  if (!env.RICHDB) return json({ error: "Profile-claim storage is not configured." }, 503);

  try {
    const verified = await env.RICHDB.prepare(
      "SELECT claim_type,representative_role,verified_at FROM profile_claims WHERE person_slug=? AND status='verified' LIMIT 1"
    ).bind(slug).first();
    const user = await getSessionUser(request, env);
    let ownClaim = null;
    if (user) {
      ownClaim = await env.RICHDB.prepare(
        "SELECT claim_id,status,claim_type,representative_role,official_url,submitted_at,expires_at,verified_at,review_note " +
        "FROM profile_claims WHERE person_slug=? AND claimant_user_id=? LIMIT 1"
      ).bind(slug, user.id).first();
    }
    return json({
      claimsEnabled: env.PROFILE_CLAIMS_ENABLED === "true",
      verifiedManager: Boolean(verified),
      verificationType: verified?.claim_type || null,
      verifiedLabel: verified ? (verified.claim_type === "self" ? "Verified Person" : "Verified Representative") : null,
      verifiedAt: verified?.verified_at || null,
      ownClaim: ownClaim ? {
        claimId: ownClaim.claim_id,
        status: ownClaim.status,
        claimType: ownClaim.claim_type,
        representativeRole: ownClaim.representative_role,
        officialUrl: ownClaim.official_url,
        submittedAt: ownClaim.submitted_at,
        expiresAt: ownClaim.expires_at,
        verifiedAt: ownClaim.verified_at,
        reviewNote: ownClaim.review_note
      } : null
    });
  } catch {
    return json({ error: "Profile-claim status is not available yet. The database migration may not be applied." }, 503);
  }
}

export async function onRequestPost({ request, env }) {
  if (env.PROFILE_CLAIMS_ENABLED !== "true") return json({ error: "Profile claims are not open yet." }, 503);
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (!env.RICHDB || !env.INTELDB) return json({ error: "Profile-claim services are not configured." }, 503);

  const user = await getSessionUser(request, env);
  if (!user) return json({ error: "Sign in to your RICHLIST account before claiming a profile." }, 401);

  const parsed = await readJsonLimited(request, 12000);
  if (parsed.error) return json({ error: parsed.error }, parsed.status);
  const body = parsed.body || {};
  const slug = String(body.personSlug || "");
  if (!validPersonSlug(slug)) return json({ error: "Select a valid person profile." }, 400);
  const validation = validateClaimInput(body);
  if (validation.errors.length) return json({ error: validation.errors.join(" ") }, 400);

  const now = Math.floor(Date.now() / 1000);
  try {
    const allowed = await consumeAuthRateLimit(env.RICHDB, "profile_claim", user.id, 4, 3600, now);
    if (!allowed) return json({ error: "Too many claim attempts. Try again later." }, 429);

    const release = await getActiveRelease(env.INTELDB);
    if (!release) return json({ error: "The published profile dataset is temporarily unavailable." }, 503);
    const record = await env.INTELDB.prepare(
      "SELECT name,status,payload_json FROM intel_records WHERE release_id=? AND record_type='person' AND record_key=? LIMIT 1"
    ).bind(release.release_id, slug).first();
    const profile = record ? parseStoredJson(record.payload_json, {}) : null;
    if (!record || !isClaimablePerson({ ...profile, status: record.status || profile?.status })) {
      return json({ error: "This published individual profile is not eligible for a profile claim." }, 404);
    }

    const activeClaim = await env.RICHDB.prepare(
      "SELECT claimant_user_id FROM profile_claims WHERE person_slug=? AND status='verified' LIMIT 1"
    ).bind(slug).first();
    if (activeClaim && activeClaim.claimant_user_id !== user.id) {
      return json({ error: "This profile already has a verified manager. Contact RICHLIST editorial with a correction or ownership dispute and supporting public evidence." }, 409);
    }

    const existing = await env.RICHDB.prepare(
      "SELECT claim_id,status FROM profile_claims WHERE person_slug=? AND claimant_user_id=? LIMIT 1"
    ).bind(slug, user.id).first();
    if (existing?.status === "verified") return json({ error: "Your account already manages this verified profile." }, 409);
    if (existing?.status === "revoked") return json({ error: "This claim was revoked. Contact RICHLIST editorial for a review." }, 409);

    const challenge = await createClaimChallenge();
    const claimId = existing?.claim_id || crypto.randomUUID();
    const name = String(profile.name || record.name || "").slice(0, 180);
    const expiresAt = now + 14*24*60*60;
    const auditAction = existing ? "claim_resubmitted" : "claim_submitted";
    const auditSummary = existing ? "Claimant resubmitted a profile verification request." : "Claimant submitted a profile verification request.";
    const auditMetadata = JSON.stringify({
      claimType: validation.value.claimType,
      representativeRole: validation.value.representativeRole
    });
    if (existing) {
      await env.RICHDB.batch([
        env.RICHDB.prepare(
          "UPDATE profile_claims SET person_name=?,claimant_email=?,claimant_name=?,claim_type=?,representative_role=?,official_url=?,challenge_code_hash=?,claim_reason=?,status='pending_verification',submitted_at=?,updated_at=?,expires_at=?,reviewed_by=NULL,reviewed_at=NULL,review_note='' " +
          "WHERE claim_id=? AND status IN ('pending_verification','rejected')"
        ).bind(
          name,user.email,user.full_name || "",validation.value.claimType,validation.value.representativeRole,
          validation.value.officialUrl,challenge.codeHash,validation.value.claimReason,now,now,expiresAt,claimId
        ),
        env.RICHDB.prepare(
          "INSERT INTO profile_claim_audit (event_id,claim_id,actor_user_id,actor_role,action,entity_key,summary,metadata_json,created_at) " +
          "SELECT ?,?,?,'claimant',?,?,?,?,? WHERE EXISTS " +
          "(SELECT 1 FROM profile_claims WHERE claim_id=? AND claimant_user_id=? AND status='pending_verification' AND challenge_code_hash=?)"
        ).bind(
          crypto.randomUUID(),claimId,user.id,auditAction,slug,auditSummary,auditMetadata,now,
          claimId,user.id,challenge.codeHash
        )
      ]);
    } else {
      await env.RICHDB.batch([
        env.RICHDB.prepare(
          "INSERT INTO profile_claims (claim_id,person_slug,person_name,claimant_user_id,claimant_email,claimant_name,claim_type,representative_role,official_url,challenge_code_hash,claim_reason,status,submitted_at,updated_at,expires_at) " +
          "VALUES (?,?,?,?,?,?,?,?,?,?,?,'pending_verification',?,?,?)"
        ).bind(
          claimId,slug,name,user.id,user.email,user.full_name || "",validation.value.claimType,
          validation.value.representativeRole,validation.value.officialUrl,challenge.codeHash,
          validation.value.claimReason,now,now,expiresAt
        ),
        env.RICHDB.prepare(
          "INSERT INTO profile_claim_audit (event_id,claim_id,actor_user_id,actor_role,action,entity_key,summary,metadata_json,created_at) " +
          "VALUES (?,?,?,'claimant',?,?,?,?,?)"
        ).bind(
          crypto.randomUUID(),claimId,user.id,auditAction,slug,auditSummary,auditMetadata,now
        )
      ]);
    }

    return json({
      ok: true,
      claimId,
      status: "pending_verification",
      challengeCode: challenge.code,
      expiresAt,
      instructions: "Publish this one-time code on the official page you supplied, then keep that page publicly accessible while RICHLIST reviews it. The review team will visit the URL and compare the visible code. The code is shown only once; submit the request again to generate a replacement if you lose it."
    }, existing ? 200 : 201);
  } catch (error) {
    return json({ error: error.message || "The profile claim could not be saved." }, 503);
  }
}
