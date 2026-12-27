-- RICHLIST first-party intelligence store.
-- Additive migration: leaves all membership, auth, billing and watchlist tables unchanged.
-- Releases are immutable snapshots; the active pointer changes only after a successful import.

CREATE TABLE IF NOT EXISTS intel_releases (
  release_id TEXT PRIMARY KEY,
  source_commit TEXT NOT NULL DEFAULT '',
  content_sha256 TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('importing','active','superseded','failed')),
  imported_at TEXT NOT NULL,
  manifest_json TEXT NOT NULL CHECK (json_valid(manifest_json))
);

CREATE TABLE IF NOT EXISTS intel_active_release (
  singleton_id INTEGER PRIMARY KEY CHECK (singleton_id = 1),
  release_id TEXT NOT NULL REFERENCES intel_releases(release_id),
  activated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS intel_records (
  release_id TEXT NOT NULL REFERENCES intel_releases(release_id),
  record_type TEXT NOT NULL CHECK (record_type IN (
    'person','company','country','additional_area','country_person','area_person',
    'dossier','today_snapshot','sec_issuer','sec_filings_snapshot'
  )),
  record_key TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  country_code TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT '',
  gender TEXT NOT NULL DEFAULT '',
  date_of_birth TEXT,
  status TEXT NOT NULL DEFAULT '',
  rank_scope TEXT NOT NULL DEFAULT '',
  rank_value INTEGER,
  valuation_value REAL,
  valuation_unit TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT '',
  as_of_date TEXT,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (release_id, record_type, record_key)
);

CREATE INDEX IF NOT EXISTS idx_intel_records_lookup
  ON intel_records(release_id, record_type, status, country, industry);
CREATE INDEX IF NOT EXISTS idx_intel_records_gender
  ON intel_records(release_id, record_type, gender);
CREATE INDEX IF NOT EXISTS idx_intel_records_rank
  ON intel_records(release_id, record_type, rank_scope, rank_value);
CREATE INDEX IF NOT EXISTS idx_intel_records_name
  ON intel_records(release_id, record_type, name);
CREATE INDEX IF NOT EXISTS idx_intel_records_asof
  ON intel_records(release_id, record_type, as_of_date);

CREATE TABLE IF NOT EXISTS intel_sources (
  release_id TEXT NOT NULL REFERENCES intel_releases(release_id),
  source_id TEXT NOT NULL,
  url TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  publisher TEXT NOT NULL DEFAULT '',
  source_type TEXT NOT NULL DEFAULT 'cited-source',
  published_at TEXT,
  accessed_at TEXT,
  license TEXT NOT NULL DEFAULT '',
  rights_note TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  PRIMARY KEY (release_id, source_id),
  UNIQUE (release_id, url)
);
CREATE INDEX IF NOT EXISTS idx_intel_sources_publisher ON intel_sources(release_id, publisher);
CREATE INDEX IF NOT EXISTS idx_intel_sources_type ON intel_sources(release_id, source_type);

CREATE TABLE IF NOT EXISTS intel_record_sources (
  release_id TEXT NOT NULL,
  record_type TEXT NOT NULL,
  record_key TEXT NOT NULL,
  source_id TEXT NOT NULL,
  relation_label TEXT NOT NULL DEFAULT 'supports',
  PRIMARY KEY (release_id, record_type, record_key, source_id, relation_label),
  FOREIGN KEY (release_id, record_type, record_key)
    REFERENCES intel_records(release_id, record_type, record_key),
  FOREIGN KEY (release_id, source_id)
    REFERENCES intel_sources(release_id, source_id)
);

CREATE TABLE IF NOT EXISTS intel_ownership_relationships (
  release_id TEXT NOT NULL,
  relationship_id TEXT NOT NULL,
  person_slug TEXT NOT NULL,
  person_name TEXT NOT NULL DEFAULT '',
  company_slug TEXT NOT NULL,
  relationship TEXT NOT NULL DEFAULT '',
  reported_position TEXT NOT NULL DEFAULT '',
  ownership_percent REAL,
  as_of_date TEXT,
  basis TEXT NOT NULL DEFAULT '',
  interpretation TEXT NOT NULL DEFAULT '',
  source_id TEXT,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  PRIMARY KEY (release_id, relationship_id),
  FOREIGN KEY (release_id) REFERENCES intel_releases(release_id),
  FOREIGN KEY (release_id, source_id)
    REFERENCES intel_sources(release_id, source_id)
);
CREATE INDEX IF NOT EXISTS idx_intel_ownership_person ON intel_ownership_relationships(release_id, person_slug);
CREATE INDEX IF NOT EXISTS idx_intel_ownership_company ON intel_ownership_relationships(release_id, company_slug);

CREATE TABLE IF NOT EXISTS intel_valuations (
  release_id TEXT NOT NULL,
  valuation_id TEXT NOT NULL,
  subject_type TEXT NOT NULL,
  subject_key TEXT NOT NULL,
  subject_name TEXT NOT NULL DEFAULT '',
  amount REAL,
  unit TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT '',
  as_of_date TEXT,
  source_id TEXT,
  scope_note TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  PRIMARY KEY (release_id, valuation_id),
  FOREIGN KEY (release_id) REFERENCES intel_releases(release_id),
  FOREIGN KEY (release_id, source_id)
    REFERENCES intel_sources(release_id, source_id)
);
CREATE INDEX IF NOT EXISTS idx_intel_valuations_subject ON intel_valuations(release_id, subject_type, subject_key, as_of_date);
CREATE INDEX IF NOT EXISTS idx_intel_valuations_date ON intel_valuations(release_id, as_of_date);

CREATE TABLE IF NOT EXISTS intel_import_events (
  event_id TEXT PRIMARY KEY,
  release_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  details_json TEXT NOT NULL CHECK (json_valid(details_json)),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_intel_import_events_release ON intel_import_events(release_id, created_at);
