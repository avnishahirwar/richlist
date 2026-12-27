-- RICHLIST user provider, follows and membership foundations.
-- Existing production D1 has these statements applied. This file records the schema for repeatable environments.
ALTER TABLE users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'google';

CREATE TABLE IF NOT EXISTS follows (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  billionaire_slug TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, billionaire_slug)
);

CREATE INDEX IF NOT EXISTS idx_follows_slug ON follows(billionaire_slug);
CREATE INDEX IF NOT EXISTS idx_follows_user_created ON follows(user_id, created_at DESC);
