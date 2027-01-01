-- Live Admin publishing overlays.
-- Base intelligence releases remain immutable; this table overlays authorised
-- editorial changes and tombstones without rewriting release snapshots.
CREATE TABLE IF NOT EXISTS intel_live_record_overrides (
  record_type TEXT NOT NULL CHECK (record_type IN ('person','company','country','ownership')),
  record_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('published','deleted')),
  operation TEXT NOT NULL CHECK (operation IN ('created','updated','restored','deleted')),
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  base_release_id TEXT NOT NULL,
  revision_number INTEGER NOT NULL DEFAULT 1 CHECK (revision_number > 0),
  actor_email TEXT NOT NULL,
  change_reason TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (record_type, record_key)
);
CREATE INDEX IF NOT EXISTS idx_intel_live_overrides_status
  ON intel_live_record_overrides(record_type, status, updated_at DESC);
