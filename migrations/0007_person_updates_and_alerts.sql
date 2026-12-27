-- Additive RICHLIST person updates and per-follow alert preferences.
-- Apply to the RICHDB (richlist-memberships) D1 database.
-- Existing follows, accounts, sessions and subscriptions are preserved.

CREATE TABLE IF NOT EXISTS person_events (
  event_id TEXT PRIMARY KEY,
  person_slug TEXT NOT NULL,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 4 AND 180),
  description TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  time_zone TEXT NOT NULL DEFAULT 'UTC',
  venue TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  event_url TEXT NOT NULL,
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','published','cancelled')),
  verified_at TEXT,
  created_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_person_events_public
  ON person_events(person_slug,status,starts_at);

CREATE TABLE IF NOT EXISTS follow_alert_preferences (
  user_id TEXT NOT NULL,
  billionaire_slug TEXT NOT NULL,
  news_enabled INTEGER NOT NULL DEFAULT 1 CHECK (news_enabled IN (0,1)),
  events_enabled INTEGER NOT NULL DEFAULT 1 CHECK (events_enabled IN (0,1)),
  browser_enabled INTEGER NOT NULL DEFAULT 0 CHECK (browser_enabled IN (0,1)),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id,billionaire_slug),
  FOREIGN KEY (user_id,billionaire_slug)
    REFERENCES follows(user_id,billionaire_slug) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_follow_alert_preferences_user
  ON follow_alert_preferences(user_id,updated_at DESC);
