-- Additive Premium personal watchlists. Existing user, session, follow and subscription rows are preserved.
CREATE TABLE IF NOT EXISTS premium_watchlists (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL COLLATE NOCASE,
  description TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (user_id, name)
);

CREATE INDEX IF NOT EXISTS idx_premium_watchlists_user_updated
  ON premium_watchlists(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS premium_watchlist_items (
  watchlist_id TEXT NOT NULL REFERENCES premium_watchlists(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('billionaire', 'company')),
  item_slug TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  PRIMARY KEY (watchlist_id, item_type, item_slug)
);

CREATE INDEX IF NOT EXISTS idx_premium_watchlist_items_type_slug
  ON premium_watchlist_items(item_type, item_slug);
