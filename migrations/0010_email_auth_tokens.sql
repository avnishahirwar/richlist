-- First-party RICHLIST email OTP and password-recovery tokens.
-- Apply only to the dedicated richlist-memberships D1 database.
CREATE TABLE IF NOT EXISTS auth_email_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  email TEXT NOT NULL COLLATE NOCASE,
  purpose TEXT NOT NULL CHECK (purpose IN ('email_otp', 'password_reset')),
  token_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_auth_email_tokens_email_purpose
  ON auth_email_tokens(email, purpose, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_auth_email_tokens_expiry
  ON auth_email_tokens(expires_at);
