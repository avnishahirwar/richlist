import { adminGuard, adminResponse } from "../../_lib/admin.js";

export async function onRequestGet({ request, env }) {
  const access = await adminGuard(request, env);
  if (access.response) return access.response;
  try {
    const [claims, suggestions] = await Promise.all([
      env.RICHDB.prepare(
        "SELECT c.claim_id,c.person_slug,c.user_id,c.proof_method,c.challenge_code,c.proof_url,c.status,c.created_at,c.updated_at,c.expires_at," +
        "u.email AS claimant_email,u.full_name AS claimant_name " +
        "FROM profile_claims c JOIN users u ON u.id=c.user_id " +
        "WHERE c.status='pending_review' ORDER BY c.created_at ASC LIMIT 100"
      ).all(),
      env.RICHDB.prepare(
        "SELECT s.suggestion_id,s.claim_id,s.person_slug,s.field_key,s.proposed_value,s.evidence_url,s.explanation,s.status,s.created_at," +
        "u.email AS claimant_email,u.full_name AS claimant_name " +
        "FROM profile_change_suggestions s JOIN users u ON u.id=s.user_id " +
        "WHERE s.status='pending_review' ORDER BY s.created_at ASC LIMIT 100"
      ).all()
    ]);
    return adminResponse({
      claims: claims.results || [],
      suggestions: suggestions.results || [],
      generatedAt: new Date().toISOString()
    });
  } catch {
    return adminResponse({ error: "Profile claim queue is unavailable. Apply migration 0010 to RICHDB." },503);
  }
}