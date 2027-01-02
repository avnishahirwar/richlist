const RANKING_FIELDS = [
  "rank_global_2026",
  "rank_global_2027",
  "rank_global_personal_2027",
  "global_rank_display_name_2027",
  "rank_india_2026",
  "rank_global_personal_2026",
  "rank_india_personal_2026",
  "rank_madhya_pradesh_personal_2026",
  "rank_bhopal_personal_2026",
  "global_personal_rank_basis",
  "global_personal_rank_as_of",
  "personal_rank_basis",
  "personal_rank_as_of",
  "madhya_pradesh_personal_rank_basis",
  "madhya_pradesh_personal_rank_as_of",
  "bhopal_personal_rank_basis",
  "bhopal_personal_rank_as_of",
  "rank_global_as_of_date",
  "global_estimated_net_worth",
  "global_net_worth_currency",
  "global_net_worth_as_of_date",
  "global_net_worth_source_url",
  "global_wealth_scope_note",
  "global_realtime_snapshot",
  "source_rankings"
];

const REGIONAL_RANK_FIELDS = ["madhya_pradesh_2026", "bhopal_2026"];

function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

/**
 * Apply only editorially reviewed ranking fields from the static public dataset.
 * Existing first-party API facts (name, biography, company and sources) remain
 * authoritative. New published local profiles are appended when D1 is behind.
 */
export function mergeProfileRankingFieldsFromLocal(apiRecords, localRecords) {
  if (!Array.isArray(apiRecords)) throw new TypeError("apiRecords must be an array");
  if (!Array.isArray(localRecords)) return apiRecords;

  const localBySlug = new Map(
    localRecords
      .filter(record => record && record.status === "published" &&
        typeof record.slug === "string" && record.slug.length > 0)
      .map(record => [record.slug, record])
  );

  const merged = apiRecords.map(apiRecord => {
    if (!apiRecord || typeof apiRecord.slug !== "string") return apiRecord;
    const local = localBySlug.get(apiRecord.slug);
    if (!local || apiRecord.__richlist_live_override === true) return apiRecord;

    const next = { ...apiRecord };
    for (const key of RANKING_FIELDS) {
      if (hasOwn(local, key)) next[key] = local[key];
    }

    if (local.regional_rankings && typeof local.regional_rankings === "object" &&
        !Array.isArray(local.regional_rankings)) {
      const regional = { ...(apiRecord.regional_rankings || {}) };
      for (const key of REGIONAL_RANK_FIELDS) {
        if (hasOwn(local.regional_rankings, key)) {
          regional[key] = local.regional_rankings[key];
        }
      }
      next.regional_rankings = regional;
    }
    return next;
  });

  const existingSlugs = new Set(merged
    .map(record => record && record.slug)
    .filter(Boolean));
  for (const local of localBySlug.values()) {
    if (!existingSlugs.has(local.slug)) {
      merged.push(local);
      existingSlugs.add(local.slug);
    }
  }
  return merged;
}
