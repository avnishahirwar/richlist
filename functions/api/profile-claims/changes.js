import { json, sameOrigin, getSessionUser } from "../../_lib/auth.js";
import { consumeAuthRateLimit } from "../../_lib/local_auth.js";
import { readJsonLimited } from "../../_lib/admin.js";
import { validateProfileChange, validProfileSlug } from "../../_lib/profile_claims.js";

export async function onRequestGet({ request, env }) {
  if (!env.RICHDB) return json({ error: "Profile claim storage is not configured." }, 503);
  const user = await getSessionUser(request, env).catch(() => null);
  if (!user) return json({ error: "Sign in to view your correction requests." }, 401);
  const slug = new URL(request.url).searchParams.get("slug") || "";
  if (!validProfileSlug(slug)) return json({ error: "Choose a valid profile." }, 400);
  try {
    const result = await env.RICHDB.prepare(
      "SELECT suggestion_id,field_key,proposed_value,evidence_url,status,created_at,updated_at,review_note " +
      "FROM profile_change_suggestions WHERE person_slug=? AND user_id=? ORDER BY created_at DESC LIMIT 30"
    ).bind(slug,user.id).all();
    return json({ data: result.results || [] });
  } catch {
    return json({ error: "Correction request history is unavailable. Confirm migration 0010 is applied to RICHDB." }, 503);
  }
}

export async function onRequestPost({ request, env }) {
  if (env.PROFILE_CLAIMS_ENABLED !== "true") return json({ error: "Profile corrections are not open yet." }, 503);
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (!env.RICHDB) return json({ error: "Profile claim storage is not configured." }, 503);
  const user = await getSessionUser(request, env).catch(() => null);
  if (!user) return json({ error: "Sign in to your RICHLIST account first." }, 401);

  const parsed = await readJsonLimited(request, 16000);
  if (parsed.error) return json({ error: parsed.error }, parsed.status);
  const slug = typeof parsed.body.personSlug === "string" ? parsed.body.personSlug.trim() : "";
  if (!validProfileSlug(slug)) return json({ error: "Choose a valid person profile." }, 400);
  const validation = validateProfileChange(parsed.body);
  if (validation.errors.length) return json({ error: validation.errors.join(" ") }, 400);
  const { fieldKey, proposedValue, evidenceUrl, explanation } = validation.value;

  try {
    const claim = await env.RICHDB.prepare(
      "SELECT claim_id FROM profile_claims WHERE person_slug=? AND user_id=? AND status='approved' LIMIT 1"
    ).bind(slug,user.id).first();
    if (!claim) return json({ error: "Only the verified person for this profile can submit corrections." }, 403);
    const now = Math.floor(Date.now()/1000);
    const allowed = await consumeAuthRateLimit(env.RICHDB, "profile_change_user", user.id, 20, 86400, now);
    if (!allowed) return json({ error: "The daily correction request limit has been reached." }, 429);

    const suggestionId = crypto.randomUUID();
    await env.RICHDB.batch([
      env.RICHDB.prepare(
        "INSERT INTO profile_change_suggestions (suggestion_id,claim_id,person_slug,user_id,field_key,proposed_value,evidence_url,explanation,status,created_at,updated_at) " +
        "VALUES (?,?,?,?,?,?,?,?, 'pending_review',?,?)"
      ).bind(suggestionId,claim.claim_id,slug,user.id,fieldKey,proposedValue,evidenceUrl,explanation,now,now),
      env.RICHDB.prepare(
        "INSERT INTO profile_claim_audit (event_id,claim_id,suggestion_id,actor_user_id,actor_role,action,entity_key,summary,metadata_json,created_at) " +
        "VALUES (?,?,?,?,'claimant','correction_submitted',?,?,?,?)"
      ).bind(crypto.randomUUID(),claim.claim_id,suggestionId,user.id,suggestionId,"Verified person submitted a profile correction suggestion.",JSON.stringify({personSlug:slug,fieldKey,evidenceUrl}),now)
    ]);

    return json({
      ok: true,
      suggestionId,
      status: "pending_review",
      note: "Correction submitted. Every change is checked by RICHLIST editorial and must pass the normal source-review and repository publishing process."
    },201);
  } catch {
    return json({ error: "Your correction could not be saved. Confirm migration 0010 is applied to RICHDB." },503);
  }
}