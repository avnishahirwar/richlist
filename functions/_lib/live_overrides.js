const TYPE_MAP = {
  person: { table: "intel_records", recordType: "person", key: "record_key" },
  company: { table: "intel_records", recordType: "company", key: "record_key" },
  country: { table: "intel_records", recordType: "country", key: "record_key" },
  ownership: { table: "intel_ownership_relationships", recordType: "ownership", key: "relationship_id" }
};

function parsePayload(value) {
  try { return JSON.parse(value); } catch { return {}; }
}

export function mergeLiveRecordRows(baseRows, overrideRows) {
  const records = new Map();
  for (const row of (baseRows || [])) {
    records.set(row.record_key, {
      recordKey: row.record_key,
      payload: parsePayload(row.payload_json),
      isLiveOverride: false,
      revisionNumber: 0,
      updatedAt: null
    });
  }

  const deletedKeys = [];
  for (const row of (overrideRows || [])) {
    if (row.status === "deleted") {
      records.delete(row.record_key);
      deletedKeys.push(row.record_key);
      continue;
    }
    records.set(row.record_key, {
      recordKey: row.record_key,
      payload: parsePayload(row.payload_json),
      isLiveOverride: true,
      revisionNumber: Number(row.revision_number || 1),
      updatedAt: row.updated_at || null
    });
  }
  return { records: [...records.values()], deletedKeys, overrideCount: (overrideRows || []).length };
}

export async function getEffectiveRecords(db, releaseId, recordType) {
  const definition = TYPE_MAP[recordType];
  if (!definition) throw new Error("Unsupported live record type.");
  const baseSql = recordType === "ownership"
    ? "SELECT relationship_id AS record_key,payload_json FROM intel_ownership_relationships WHERE release_id=?"
    : "SELECT record_key,payload_json FROM intel_records WHERE release_id=? AND record_type=?";
  const base = recordType === "ownership"
    ? await db.prepare(baseSql).bind(releaseId).all()
    : await db.prepare(baseSql).bind(releaseId, definition.recordType).all();

  let overrides = { results: [] };
  try {
    overrides = await db.prepare(
      "SELECT record_key,status,payload_json,revision_number,updated_at FROM intel_live_record_overrides WHERE record_type=?"
    ).bind(recordType).all();
  } catch {
    // Keep legacy releases readable while the additive migration is being applied.
  }
  return mergeLiveRecordRows(base.results || [], overrides.results || []);
}

export function addLiveOverrideMarker(payload, isLiveOverride) {
  return isLiveOverride ? { ...payload, __richlist_live_override: true } : payload;
}
