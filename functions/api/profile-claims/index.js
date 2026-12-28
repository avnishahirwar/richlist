import { json, sameOrigin, getSessionUser } from "../../_lib/auth.js";
import { consumeAuthRateLimit } from "../../_lib/local_auth.js";
import { readJsonLimited } from "../../_lib/admin.js";
import { makeChallengeCode, validateClaimRequest, validProfileSlug } from "../../_lib/profile_claims.js";

async function getPublishedPerson(db, slug) {
  return db.prepare(
    "SELECT i.record_key FROM intel_active_release a " +
    "JOIN intel_records i ON i.release_id=a.release_id " +
    "WHERE a.singleton_id=1 AND i.record_type='person' AND i.record_key=? AND i.status='published' " +
    "AND COALESCE(json_extract(i.payload_json, '$.profile_type'),'person') <> 'family_wealth_group' LIMIT 1"
  ).bind(slug).first();
}

export async function onRequestGet({ request, env }) {
  if (env.PROFILE_CLAIMS_ENABLED !== "true") {
    return json({enabled:false,verifiedPerson:false,myClaim:null,myChanges:[]});
  }
  if (!env.RICHDB || !env.INTELDB) return json({ error: "Profile claim service is not configured." }, 503);
  const slug = new URL(request.url).searchParams.get("slug") || "";
  if (!validProfileSlug(slug)) return json({ error: "Choose a valid published person profile." }, 400);

  try {
    const person = await getPublishedPerson(env.INTELDB, slug);
    if (!person) return json({ error: "This published person profile could not be found." }, 404);
    const verified = await env.RICHDB.prepare(
      "SELECT 1 AS verified FROM profile_claims WHERE person_slug=? AND status='approved' LIMIT 1"
    ).bind(slug).first();

    let myClaim = null;
    let myChanges = [];
    const user = await getSessionUser(request, env).catch(() => null);
    if (user) {
      myClaim = await env.RICHDB.prepare(
        "SELECT claim_id,proof_method,challenge_code,proof_url,status,created_at,updated_at,expires_at,verified_at,review_note " +
        "FROM profile_claims WHERE person_slug=? AND user_id=? ORDER BY updated_at DESC LIMIT 1"
      ).bind(slug, user.id).first();
      if (myClaim && myClaim.status === "awaiting_proof" && Number(myClaim.expires_at) <= Math.floor(Date.now()/1000)) {
        const expiredAt = Math.floor(Date.now()/1000);
        const expiry = await env.RICHDB.prepare(
          "UPDATE profile_claims SET status='expired',updated_at=? WHERE claim_id=? AND status='awaiting_proof'"
        ).bind(expiredAt, myClaim.claim_id).run();
        if (Number(expiry.meta?.changes || 0)) {
          await env.RICHDB.prepare(
            "INSERT INTO profile_claim_audit (event_id,claim_id,actor_user_id,actor_role,action,entity_key,summary,metadata_json,created_at) " +
            "VALUES (?,?,?,'system','claim_expired',?,?,?,?)"
          ).bind(crypto.randomUUID(),myClaim.claim_id,user.id,slug,"The verification code expired before submission.",JSON.stringify({expiresAt:myClaim.expires_at}),expiredAt).run();
        }
        myClaim.status = "expired";
        myClaim.challenge_code = "";
      }
      myChanges = (await env.RICHDB.prepare(
        "SELECT suggestion_id,field_key,proposed_value,evidence_url,status,created_at,updated_at,review_note " +
        "FROM profile_change_suggestions WHERE person_slug=? AND user_id=? ORDER BY created_at DESC LIMIT 30"
      ).bind(slug, user.id).all()).results || [];
    }

    return json({
      enabled: env.PROFILE_CLAIMS_ENABLED === "true",
      verifiedPerson: Boolean(verified),
      myClaim: myClaim ? {
        claimId: myClaim.claim_id,
        proofMethod: myClaim.proof_method,
        challengeCode: myClaim.status === "awaiting_proof" ? myClaim.challenge_code : "",
        proofUrl: myClaim.proof_url,
        status: myClaim.status,
        createdAt: myClaim.created_at,
        updatedAt: myClaim.updated_at,
        expiresAt: myClaim.expires_at,
        verifiedAt: myClaim.verified_at,
        reviewNote: myClaim.review_note
      } : null,
      myChanges
    });
  } catch {
    return json({ error: "Profile claim status could not be loaded. Confirm migration 0010 is applied to RICHDB." }, 503);
  }
}

export async function onRequestPost({ request, env }) {
  if (env.PROFILE_CLAIMS_ENABLED !== "true") return json({ error: "Profile claiming is not open yet. Please check back later." }, 503);
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (!env.RICHDB || !env.INTELDB) return json({ error: "Profile claim service is not configured." }, 503);

  const user = await getSessionUser(request, env).catch(() => null);
  if (!user) return json({ error: "Sign in to your RICHLIST account before claiming a profile." }, 401);

  const parsed = await readJsonLimited(request, 5000);
  if (parsed.error) return json({ error: parsed.error }, parsed.status);
  const validation = validateClaimRequest(parsed.body);
  if (validation.errors.length) return json({ error: validation.errors.join(" ") }, 400);
  const { personSlug, proofMethod } = validation.value;

  try {
    const person = await getPublishedPerson(env.INTELDB, personSlug);
    if (!person) return json({ error: "Only an existing published person profile can be claimed." }, 404);
    const verified = await env.RICHDB.prepare(
      "SELECT 1 AS verified FROM profile_claims WHERE person_slug=? AND status='approved' LIMIT 1"
    ).bind(personSlug).first();
    if (verified) return json({ error: "This profile already has a verified person claim. Contact RICHLIST editorial if the verification needs review." }, 409);

    const existing = await env.RICHDB.prepare(
      "SELECT claim_id,proof_method,challenge_code,status,expires_at FROM profile_claims " +
      "WHERE person_slug=? AND user_id=? AND status IN ('awaiting_proof','pending_review','approved') LIMIT 1"
    ).bind(personSlug, user.id).first();
    if (existing) {
      return json({
        ok: true,
        claimId: existing.claim_id,
        status: existing.status,
        proofMethod: existing.proof_method,
        challengeCode: existing.status === "awaiting_proof" ? existing.challenge_code : "",
        expiresAt: existing.expires_at,
        note: "An active claim request already exists for this account and profile."
      });
    }

    const now = Math.floor(Date.now()/1000);
    const allowed = await consumeAuthRateLimit(env.RICHDB, "profile_claim_user", user.id, 3, 86400, now);
    if (!allowed) return json({ error: "Too many profile claim attempts. Please try again tomorrow." }, 429);

    const claimId = crypto.randomUUID();
    const challengeCode = makeChallengeCode();
    const expiresAt = now + 14 * 86400;
    await env.RICHDB.batch([
      env.RICHDB.prepare(
        "INSERT INTO profile_claims (claim_id,person_slug,user_id,proof_method,challenge_code,status,claimant_statement,created_at,updated_at,expires_at) " +
        "VALUES (?,?,?,?,?,'awaiting_proof',1,?,?,?)"
      ).bind(claimId, personSlug, user.id, proofMethod, challengeCode, now, now, expiresAt),
      env.RICHDB.prepare(
        "INSERT INTO profile_claim_audit (event_id,claim_id,actor_user_id,actor_role,action,entity_key,summary,metadata_json,created_at) " +
        "VALUES (?,?,?,'claimant','claim_started',?,?,?,?)"
      ).bind(crypto.randomUUID(),claimId,user.id,personSlug,"Person profile claim started.",JSON.stringify({proofMethod,expiresAt}),now)
    ]);

    return json({
      ok: true,
      claimId,
      status: "awaiting_proof",
      proofMethod,
      challengeCode,
      expiresAt,
      note: "Publish the one-time code on a public official website or official social profile that you control, then submit its exact HTTPS URL. A RICHLIST reviewer will check it manually."
    }, 201);
  } catch (error) {
    if (/unique|constraint/i.test(String(error?.message || ""))) {
      return json({ error: "An active claim already exists for this profile and account." }, 409);
    }
    return json({ error: "The profile claim could not be started." }, 503);
  }
}