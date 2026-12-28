-- RICHLIST verified-person profile claims and correction requests.
-- Apply only to the dedicated RICHDB (richlist-memberships) D1 database.
-- This migration is additive; it does not alter users, sessions, subscriptions, follows or published profiles.

CREATE TABLE IF NOT EXISTS profile_claims (
  claim_id TEXT PRIMARY KEY,
  person_slug TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  proof_method TEXT NOT NULL CHECK (proof_method IN ('official_website','official_social')),
  challenge_code TEXT NOT NULL UNIQUE,
  proof_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'awaiting_proof'
    CHECK (status IN ('awaiting_proof','pending_review','approved','rejected','revoked','expired')),
  claimant_statement INTEGER NOT NULL DEFAULT 0 CHECK (claimant_statement IN (0,1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  reviewed_by TEXT,
  reviewed_at INTEGER,
  review_note TEXT NOT NULL DEFAULT '',
  verified_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_profile_claims_person_status
  ON profile_claims(person_slug,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_profile_claims_user
  ON profile_claims(user_id,updated_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_profile_claims_one_active_per_user
  ON profile_claims(person_slug,user_id)
  WHERE status IN ('awaiting_proof','pending_review','approved');
CREATE UNIQUE INDEX IF NOT EXISTS idx_profile_claims_one_verified_person
  ON profile_claims(person_slug)
  WHERE status='approved';

CREATE TABLE IF NOT EXISTS profile_change_suggestions (
  suggestion_id TEXT PRIMARY KEY,
  claim_id TEXT NOT NULL REFERENCES profile_claims(claim_id) ON DELETE CASCADE,
  person_slug TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  proposed_value TEXT NOT NULL,
  evidence_url TEXT NOT NULL,
  explanation TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review','accepted_for_editorial_review','rejected')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  reviewed_by TEXT,
  reviewed_at INTEGER,
  review_note TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_profile_suggestions_status
  ON profile_change_suggestions(status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_profile_suggestions_person
  ON profile_change_suggestions(person_slug,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_profile_suggestions_claim
  ON profile_change_suggestions(claim_id,created_at DESC);

-- Append-only history for claimant and reviewer actions. Account deletion removes
-- the claim/suggestion rows but leaves the event record with nullable references.
CREATE TABLE IF NOT EXISTS profile_claim_audit (
  event_id TEXT PRIMARY KEY,
  claim_id TEXT REFERENCES profile_claims(claim_id) ON DELETE SET NULL,
  suggestion_id TEXT REFERENCES profile_change_suggestions(suggestion_id) ON DELETE SET NULL,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL CHECK (actor_role IN ('claimant','reviewer','system')),
  action TEXT NOT NULL CHECK (action IN (
    'claim_started','proof_submitted','claim_expired',
    'claim_approved','claim_rejected','claim_revoked',
    'correction_submitted','correction_accepted_for_editorial_review','correction_rejected'
  )),
  entity_key TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  metadata_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(metadata_json)),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_profile_claim_audit_created
  ON profile_claim_audit(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_profile_claim_audit_claim
  ON profile_claim_audit(claim_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_profile_claim_audit_actor
  ON profile_claim_audit(actor_user_id,created_at DESC);
