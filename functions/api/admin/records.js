import { adminGuard, adminResponse, getActiveRelease, parseStoredJson } from "../../_lib/admin.js";

const RECORD_TYPES = {
  person: "person",
  company: "company",
  country: "country"
};

export async function onRequestGet({ request, env }) {
  const access = await adminGuard(request, env);
  if (access.response) return access.response;

  try {
    const release = await getActiveRelease(access.db);
    if (!release) return adminResponse({ error: "No active research release is available." }, 503);
    const params = new URL(request.url).searchParams;
    const type = String(params.get("type") || "person");
    const q = String(params.get("q") || "").trim().slice(0, 120);
    const limit = Math.max(1, Math.min(100, Number(params.get("limit")) || 50));
    const offset = Math.max(0, Math.min(10000, Number(params.get("offset")) || 0));

    if (type === "ownership") {
      const where = "release_id=? AND (?='' OR instr(lower(person_name || ' ' || company_slug || ' ' || relationship),lower(?))>0)";
      const [count, result] = await Promise.all([
        access.db.prepare("SELECT COUNT(*) AS total FROM intel_ownership_relationships WHERE " + where).bind(release.release_id, q, q).first(),
        access.db.prepare(
          "SELECT relationship_id AS record_key,person_name AS name,company_slug,relationship,as_of_date,payload_json " +
          "FROM intel_ownership_relationships WHERE " + where +
          " ORDER BY as_of_date DESC,person_name COLLATE NOCASE LIMIT ? OFFSET ?"
        ).bind(release.release_id, q, q, limit, offset).all()
      ]);
      return adminResponse({
        releaseId: release.release_id,
        type,
        total: Number(count?.total || 0),
        data: (result.results || []).map(row => ({
          recordKey: row.record_key,
          name: row.name,
          company: row.company_slug,
          relationship: row.relationship,
          asOfDate: row.as_of_date,
          payload: parseStoredJson(row.payload_json, {})
        }))
      });
    }

    const recordType = RECORD_TYPES[type];
    if (!recordType) return adminResponse({ error: "Choose person, company, country or ownership." }, 400);
    const where = "release_id=? AND record_type=? AND (?='' OR instr(lower(name || ' ' || country || ' ' || industry || ' ' || record_key),lower(?))>0)";
    const [count, result] = await Promise.all([
      access.db.prepare("SELECT COUNT(*) AS total FROM intel_records WHERE " + where)
        .bind(release.release_id, recordType, q, q).first(),
      access.db.prepare(
        "SELECT record_key,name,country,industry,status,as_of_date,payload_json FROM intel_records WHERE " + where +
        " ORDER BY name COLLATE NOCASE LIMIT ? OFFSET ?"
      ).bind(release.release_id, recordType, q, q, limit, offset).all()
    ]);
    return adminResponse({
      releaseId: release.release_id,
      type,
      total: Number(count?.total || 0),
      data: (result.results || []).map(row => ({
        recordKey: row.record_key,
        name: row.name,
        country: row.country,
        industry: row.industry,
        status: row.status,
        asOfDate: row.as_of_date,
        payload: parseStoredJson(row.payload_json, {})
      }))
    });
  } catch {
    return adminResponse({ error: "Could not read the published research records." }, 503);
  }
}
