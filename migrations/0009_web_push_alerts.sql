-- Additive RICHLIST background Web Push alert support.
-- Apply to the existing RICHDB (richlist-memberships) D1 database.
-- Existing users, follows, preferences, sessions, events and subscriptions are preserved.

ALTER TABLE follow_alert_preferences
  ADD COLUMN push_enabled INTEGER NOT NULL DEFAULT 0
  CHECK (push_enabled IN (0,1));

CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  endpoint_host TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user
  ON push_subscriptions(user_id,updated_at DESC);

CREATE TABLE IF NOT EXISTS push_alert_log (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  person_slug TEXT NOT NULL,
  item_type TEXT NOT NULL CHECK (item_type IN ('news','event')),
  item_id TEXT NOT NULL,
  delivered_at INTEGER NOT NULL,
  PRIMARY KEY (user_id,item_type,item_id)
);
CREATE INDEX IF NOT EXISTS idx_push_alert_log_person
  ON push_alert_log(person_slug,delivered_at DESC);

CREATE TABLE IF NOT EXISTS push_scheduler_state (
  state_key TEXT PRIMARY KEY,
  last_slug TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO push_scheduler_state (state_key,last_slug,updated_at)
VALUES ('news_cursor','',0);
