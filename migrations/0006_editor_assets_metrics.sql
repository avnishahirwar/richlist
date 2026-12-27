-- Additive first-party editorial workflow, asset rights registry and API telemetry.
-- This migration does not alter or delete user, session, subscription, follow or published research rows.

CREATE TABLE IF NOT EXISTS intel_editor_drafts (
  draft_id TEXT PRIMARY KEY,
  record_type TEXT NOT NULL CHECK (record_type IN ('person','company','country','ownership')),
  record_key TEXT NOT NULL,
  base_release_id TEXT NOT NULL DEFAULT '',
  base_payload_sha256 TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  change_reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','ready_for_export','rejected','exported')),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  reviewed_by TEXT,
  reviewed_at TEXT,
  review_note TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_intel_editor_drafts_status
  ON intel_editor_drafts(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_intel_editor_drafts_record
  ON intel_editor_drafts(record_type, record_key, updated_at DESC);

CREATE TABLE IF NOT EXISTS intel_editor_revisions (
  revision_id TEXT PRIMARY KEY,
  draft_id TEXT NOT NULL REFERENCES intel_editor_drafts(draft_id),
  action TEXT NOT NULL,
  before_json TEXT CHECK (before_json IS NULL OR json_valid(before_json)),
  after_json TEXT NOT NULL CHECK (json_valid(after_json)),
  reason TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_intel_editor_revisions_draft
  ON intel_editor_revisions(draft_id, created_at DESC);

CREATE TABLE IF NOT EXISTS intel_assets (
  asset_id TEXT PRIMARY KEY,
  storage_type TEXT NOT NULL DEFAULT 'repository'
    CHECK (storage_type IN ('repository')),
  asset_path TEXT NOT NULL UNIQUE,
  asset_kind TEXT NOT NULL CHECK (asset_kind IN ('image','document')),
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL CHECK (byte_size > 0 AND byte_size <= 20971520),
  sha256 TEXT NOT NULL CHECK (length(sha256) = 64),
  record_type TEXT NOT NULL DEFAULT '',
  record_key TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL DEFAULT '',
  rights_holder TEXT NOT NULL DEFAULT '',
  license_name TEXT NOT NULL,
  license_url TEXT NOT NULL DEFAULT '',
  attribution_text TEXT NOT NULL,
  permission_evidence_url TEXT NOT NULL DEFAULT '',
  permission_status TEXT NOT NULL
    CHECK (permission_status IN ('verified','public_domain','restricted','rejected')),
  redistribution_allowed INTEGER NOT NULL DEFAULT 0 CHECK (redistribution_allowed IN (0,1)),
  commercial_use_allowed INTEGER NOT NULL DEFAULT 0 CHECK (commercial_use_allowed IN (0,1)),
  verified_by TEXT NOT NULL,
  verified_at TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_intel_assets_record
  ON intel_assets(record_type, record_key);
CREATE INDEX IF NOT EXISTS idx_intel_assets_rights
  ON intel_assets(permission_status, redistribution_allowed);

CREATE TABLE IF NOT EXISTS intel_admin_audit (
  audit_id TEXT PRIMARY KEY,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_key TEXT NOT NULL,
  before_json TEXT CHECK (before_json IS NULL OR json_valid(before_json)),
  after_json TEXT CHECK (after_json IS NULL OR json_valid(after_json)),
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_intel_admin_audit_entity
  ON intel_admin_audit(entity_type, entity_key, created_at DESC);

-- Aggregated, privacy-minimised API telemetry. No IP address, email, query string or user-agent is stored.
CREATE TABLE IF NOT EXISTS intel_api_metrics (
  minute_start INTEGER NOT NULL,
  route_key TEXT NOT NULL,
  method TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  total_duration_ms INTEGER NOT NULL DEFAULT 0,
  max_duration_ms INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (minute_start, route_key, method, status_code)
);
CREATE INDEX IF NOT EXISTS idx_intel_api_metrics_minute
  ON intel_api_metrics(minute_start DESC);
