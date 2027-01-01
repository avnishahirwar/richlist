import { adminGuard, adminResponse, getActiveRelease } from "../../_lib/admin.js";
import { getEffectiveRecords } from "../../_lib/live_overrides.js";

const RECORD_TYPES = new Set(["person","company","country","ownership"]);

export async function onRequestGet({ request, env }) {
  const access = await adminGuard(request, env);
  if (access.response) return access.response;
  try {
    const release = await getActiveRelease(access.db);
    if (!release) return adminResponse({ error: "No active research release is available." }, 503);
    const params = new URL(request.url).searchParams;
    const type = String(params.get("type") || "person");
    if (!RECORD_TYPES.has(type)) return adminResponse({ error: "Choose person, company, country or ownership." }, 400);
    const q = String(params.get("q") || "").trim().slice(0, 120).toLowerCase();
    const limit = Math.max(1, Math.min(100, Number(params.get("limit")) || 50));
    const offset = Math.max(0, Math.min(10000, Number(params.get("offset")) || 0));

    const effective = await getEffectiveRecords(access.db, release.release_id, type);
    let data = effective.records.map(item => {
      const payload = item.payload || {};
      return {
        recordKey: item.recordKey,
        name: type === "ownership" ? (payload.person_name || payload.person_slug || item.recordKey) : (payload.name || item.recordKey),
        country: payload.country || "",
        company: payload.company_slug || "",
        industry: payload.industry || "",
        relationship: payload.relationship || "",
        status: payload.status || (item.isLiveOverride ? "published" : ""),
        isLiveOverride: item.isLiveOverride === true,
        revisionNumber: item.revisionNumber || 0,
        updatedAt: item.updatedAt,
        payload
      };
    });
    if (q) {
      data = data.filter(row => [
        row.recordKey,row.name,row.country,row.company,row.industry,row.relationship
      ].filter(Boolean).join(" ").toLowerCase().includes(q));
    }
    data.sort((a,b) => String(a.name || "").localeCompare(String(b.name || "")));
    return adminResponse({
      releaseId: release.release_id,
      type,
      total: data.length,
      data: data.slice(offset,offset+limit),
      deletedKeys: effective.deletedKeys
    });
  } catch {
    return adminResponse({ error: "Could not read the published research records. Confirm migration 0012 is applied." }, 503);
  }
}
