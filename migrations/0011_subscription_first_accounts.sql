-- Pending checkout identity is not a RICHLIST account.
-- A user row is provisioned only when the signed Razorpay webhook verifies the first captured ₹28 INR charge.
CREATE TABLE IF NOT EXISTS pending_subscriptions (
  razorpay_subscription_id TEXT PRIMARY KEY,
  email TEXT NOT NULL COLLATE NOCASE,
  full_name TEXT NOT NULL DEFAULT '',
  plan_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'created',
  payment_verified_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pending_subscriptions_email
  ON pending_subscriptions(email, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pending_subscriptions_status
  ON pending_subscriptions(status, payment_verified_at);
