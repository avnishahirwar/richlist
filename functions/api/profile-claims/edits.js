import { getSessionUser, json, sameOrigin } from "../../_lib/auth.js";
import { consumeAuthRateLimit } from "../../_lib/local_auth.js";
import { readJsonLimited } from "../../_lib/admin.js";
import { validPersonSlug, validateProfileEdit } from "../../_lib/profile_claims.js";

export async function onRequestPost({ request, env }) {
  if (env.PROFILE_CLAIMS_ENABLED !== "true") return json({ error: "Profile claims are not open yet." }, 503);
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (!env.RICHDB) return json({ error: "Profile-claim storage is not configured." }, 503);
  const user = await getSessionUser(request, env);
  if (!user) return json({ error: "Sign in to your RICHLIST account." }, 401);

  const parsed = await readJsonLimited(request, 50000);
  if (parsed.error) return json({ error: parsed.error }, parsed.status);
  const body = parsed.body || {};
  const slug = String(body.personSlug || "");
  if (!validPersonSlug(slug)) return json({ error: "Select a valid person profile." }, 400);
  const reason = String(body.changeReason || "").trim().slice(0, 800);
  if (reason.length < 12 || /[<>]/.test(reason)) return json({ error: "Explain the correction in plain text (at least 12 characters)."}, 400);

  const validation = validateProfileEdit(body.fields, body.sourceUrls);
  if (validation.errors.length) return json({ error: validation.errors.join(" ") }, 400);

  const now = Math.floor(Date.now() / 1000);
  try {
    const allowed = await consumeAuthRateLimit(env.RICHDB, "profile_edit_request", user.id, 10, 3600, now);
    if (!allowed) return json({ error: "Too many profile change requests. Try again later." }, 429);

    const claim = await env.RICHDB.prepare(
      "SELECT claim_id FROM profile_claims WHERE person_slug=? AND claimant_user_id=? AND status='verified' LIMIT 1"
    ).bind(slug, user.id).first();
    if (!claim) return json({ error: "Only the verified person or verified representative for this profile may submit profile changes." }, 403);

    const editId = crypto.randomUUID();
    await env.RICHDB.batch([
      env.RICHDB.prepare(
        "INSERT INTO profile_edit_requests (edit_id,claim_id,person_slug,requester_user_id,requester_email,fields_json,source_urls_json,change_reason,status,created_at,updated_at) " +
        "VALUES (?,?,?,?,?,?,?,?,'pending',?,?)"
      ).bind(
        editId,claim.claim_id,slug,user.id,user.email,JSON.stringify(validation.fields),
        JSON.stringify(validation.sourceUrls),reason,now,now
      ),
      env.RICHDB.prepare(
        "INSERT INTO profile_claim_audit (event_id,claim_id,edit_id,actor_user_id,actor_role,action,entity_key,summary,metadata_json,created_at) " +
        "VALUES (?,?,?,?,'claimant','edit_submitted',?,?,?,?)"
      ).bind(
        crypto.randomUUID(),claim.claim_id,editId,user.id,slug,"Verified profile manager submitted an edit proposal.",
        JSON.stringify({fields:Object.keys(validation.fields),sourceCount:validation.sourceUrls.length}),now
      )
    ]);

    return json({
      ok: true,
      editId,
      status: "pending",
      note: "Your proposed change is in the RICHLIST editorial review queue. It is not yet public and will not change the published profile automatically."
    }, 201);
  } catch (error) {
    return json({ error: error.message || "The profile change request could not be saved." }, 503);
  }
}
