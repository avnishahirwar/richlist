-- Additive global rate-limit and per-person news cache for GDELT DOC 2.0.
-- Apply to RICHDB (richlist-memberships); existing records are not modified.

CREATE TABLE IF NOT EXISTS person_news_cache (
  person_slug TEXT PRIMARY KEY,
  person_name TEXT NOT NULL,
  articles_json TEXT NOT NULL,
  cached_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_person_news_cache_expiry
  ON person_news_cache(expires_at);

CREATE TABLE IF NOT EXISTS person_news_api_state (
  source TEXT PRIMARY KEY,
  next_allowed_at INTEGER NOT NULL DEFAULT 0,
  last_attempt_at INTEGER,
  last_status TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO person_news_api_state
  (source,next_allowed_at,last_attempt_at,last_status,updated_at)
VALUES ('gdelt',0,NULL,'ready',0);
