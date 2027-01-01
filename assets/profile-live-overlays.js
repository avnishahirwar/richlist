/**
 * Apply only live Admin overrides to the already-rendered static public directory.
 * Ordinary API rows are deliberately ignored: the static JSON is the reviewed
 * published dataset, while the API contributes audited live edits and deletions.
 */
export function applyLiveProfileOverlays(staticRecords, apiRecords, deletedRecordKeys = []) {
  if (!Array.isArray(staticRecords)) {
    throw new TypeError("staticRecords must be an array");
  }
  if (!Array.isArray(apiRecords)) return staticRecords;

  const deleted = new Set(
    Array.isArray(deletedRecordKeys)
      ? deletedRecordKeys.filter(key => typeof key === "string" && key.length > 0)
      : []
  );
  const overrides = new Map();

  for (const record of apiRecords) {
    if (
      !record ||
      record.__richlist_live_override !== true ||
      record.status !== "published" ||
      typeof record.slug !== "string" ||
      !record.slug ||
      !record.name ||
      deleted.has(record.slug)
    ) continue;
    overrides.set(record.slug, record);
  }

  let changed = false;
  const next = [];

  for (const record of staticRecords) {
    const slug = record && typeof record.slug === "string" ? record.slug : "";
    if (slug && deleted.has(slug)) {
      changed = true;
      continue;
    }

    const override = slug ? overrides.get(slug) : null;
    if (override) {
      overrides.delete(slug);
      if (JSON.stringify(record) !== JSON.stringify(override)) changed = true;
      next.push(override);
    } else {
      next.push(record);
    }
  }

  for (const [slug, override] of overrides) {
    if (deleted.has(slug)) continue;
    next.push(override);
    changed = true;
  }

  // Returning the original array is an intentional no-change signal. The
  // caller uses it to avoid rebuilding the directory after an ordinary API read.
  return changed ? next : staticRecords;
}
