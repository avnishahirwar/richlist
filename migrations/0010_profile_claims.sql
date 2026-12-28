-- Additive RICHLIST profile-claim workflow. Apply to the existing RICHDB (richlist-memberships) D1 database.
-- No existing user, session, follow, subscription or published-intelligence rows are altered.
-- Claim verification is separate from editorial publication: verified users can submit proposals only.

CREATE TABLE IF NOT EXISTS profile_claims (
  claim_id TEXT PRIMARY KEY,
  person_slug TEXT NOT NULL,
  person_name TEXT NOT NULL,
  claimant_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  claimant_email TEXT NOT NULL COLLATE NOCASE,
  claimant_name TEXT NOT NULL DEFAULT '',
  claim_type TEXT NOT NULL CHECK (claim_type IN ('self','representative')),
  representative_role TEXT NOT NULL DEFAULT '',
  official_url TEXT NOT NULL,
  challenge_code_hash TEXT NOT NULL,
  claim_reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_verification'
    CHECK (status IN ('pending_verification','verified','rejected','revoked')),
  submitted_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  verified_at INTEGER,
  reviewed_by TEXT,
  reviewed_at INTEGER,
  review_note TEXT NOT NULL DEFAULT '',
  UNIQUE (person_slug, claimant_user_id)
);
CREATE INDEX IF NOT EXISTS idx_profile_claims_review
  ON profile_claims(status, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_profile_claims_person
  ON profile_claims(person_slug, status);
CREATE INDEX IF NOT EXISTS idx_profile_claims_user
  ON profile_claims(claimant_user_id, person_slug);
CREATE UNIQUE INDEX IF NOT EXISTS idx_profile_claims_one_verified_manager
  ON profile_claims(person_slug) WHERE status = 'verified';

CREATE TABLE IF NOT EXISTS profile_edit_requests (
  edit_id TEXT PRIMARY KEY,
  claim_id TEXT NOT NULL REFERENCES profile_claims(claim_id) ON DELETE CASCADE,
  person_slug TEXT NOT NULL,
  requester_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requester_email TEXT NOT NULL COLLATE NOCASE,
  fields_json TEXT NOT NULL CHECK (json_valid(fields_json)),
  source_urls_json TEXT NOT NULL CHECK (json_valid(source_urls_json)),
  change_reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','sent_to_editorial','rejected')),
  editorial_draft_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  reviewed_by TEXT,
  reviewed_at INTEGER,
  review_note TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_profile_edit_requests_review
  ON profile_edit_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_profile_edit_requests_claim
  ON profile_edit_requests(claim_id, created_at DESC);

-- Append-only history of claimant and reviewer actions.
-- Account deletion nulls actor/reference fields but does not erase the security history.
CREATE TABLE IF NOT EXISTS profile_claim_audit (
  event_id TEXT PRIMARY KEY,
  claim_id TEXT REFERENCES profile_claims(claim_id) ON DELETE SET NULL,
  edit_id TEXT REFERENCES profile_edit_requests(edit_id) ON DELETE SET NULL,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL CHECK (actor_role IN ('claimant','reviewer','system')),
  action TEXT NOT NULL CHECK (action IN (
    'claim_submitted','claim_resubmitted','claim_verified','claim_rejected','claim_revoked',
    'edit_submitted','edit_rejected','edit_forwarded'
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
CREATE INDEX IF NOT EXISTS idx_profile_claim_audit_edit
  ON profile_claim_audit(edit_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_profile_claim_audit_actor
  ON profile_claim_audit(actor_user_id,created_at DESC);
