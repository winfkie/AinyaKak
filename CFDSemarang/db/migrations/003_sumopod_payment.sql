-- Sumo Pod Managed Payment: simpan data gateway tanpa menghapus data Midtrans lama.
-- Diterapkan sekali ke D1 remote setelah migrasi 002.
ALTER TABLE bookings ADD COLUMN payment_provider TEXT NOT NULL DEFAULT 'midtrans';
ALTER TABLE bookings ADD COLUMN payment_url TEXT;
ALTER TABLE bookings ADD COLUMN payment_id TEXT;
ALTER TABLE bookings ADD COLUMN payment_fee_idr INTEGER;
ALTER TABLE bookings ADD COLUMN payment_net_idr INTEGER;
ALTER TABLE bookings ADD COLUMN customer_total_idr INTEGER;
ALTER TABLE bookings ADD COLUMN payment_status TEXT;
ALTER TABLE bookings ADD COLUMN last_webhook_event_id TEXT;
ALTER TABLE bookings ADD COLUMN last_webhook_at TEXT;

-- Backfill hanya URL; booking legacy tetap memakai payment_provider='midtrans'.
UPDATE bookings SET payment_url = snap_url WHERE payment_url IS NULL AND snap_url IS NOT NULL AND snap_url != '';

CREATE TABLE IF NOT EXISTS payment_events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id     TEXT UNIQUE,
  event_type   TEXT,
  order_id     TEXT,
  payment_id   TEXT,
  status       TEXT,
  verified     INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT,
  received_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_bookings_payment_id ON bookings (payment_id);
CREATE INDEX IF NOT EXISTS idx_bookings_webhook_event ON bookings (last_webhook_event_id);
CREATE INDEX IF NOT EXISTS idx_payment_events_order ON payment_events (order_id, received_at DESC);
