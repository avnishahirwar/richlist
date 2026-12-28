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