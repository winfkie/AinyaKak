-- 004: Booking boleh dipesan ulang setelah cancelled/expired.
-- Mengganti UNIQUE (spot_code, event_date) dengan partial unique index
-- yang hanya berlaku untuk booking aktif (pending/paid).
-- Semua baris lama dipertahankan (termasuk riwayat cancelled/expired).

CREATE TABLE bookings_new (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  code         TEXT NOT NULL UNIQUE,
  spot_code    TEXT NOT NULL,
  event_date   TEXT NOT NULL,
  name         TEXT NOT NULL,
  business_type TEXT NOT NULL,
  wa_number    TEXT NOT NULL,
  amount_idr   INTEGER NOT NULL,
  status       TEXT NOT NULL DEFAULT 'pending',
  payment_method TEXT NOT NULL DEFAULT 'qris',
  payment_ref  TEXT,
  snap_url     TEXT,
  payment_provider TEXT NOT NULL DEFAULT 'midtrans',
  payment_url  TEXT,
  payment_id   TEXT,
  payment_fee_idr INTEGER,
  payment_net_idr INTEGER,
  customer_total_idr INTEGER,
  payment_status TEXT,
  last_webhook_event_id TEXT,
  last_webhook_at TEXT,
  paid_at      TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO bookings_new (
  id, code, spot_code, event_date, name, business_type, wa_number, amount_idr, status,
  payment_method, payment_ref, snap_url, payment_provider, payment_url, payment_id,
  payment_fee_idr, payment_net_idr, customer_total_idr, payment_status,
  last_webhook_event_id, last_webhook_at, paid_at, created_at
)
SELECT
  id, code, spot_code, event_date, name, business_type, wa_number, amount_idr, status,
  payment_method, payment_ref, snap_url, payment_provider, payment_url, payment_id,
  payment_fee_idr, payment_net_idr, customer_total_idr, payment_status,
  last_webhook_event_id, last_webhook_at, paid_at, created_at
FROM bookings;

DROP TABLE bookings;
ALTER TABLE bookings_new RENAME TO bookings;

CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings (event_date);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings (event_date, status);
CREATE INDEX IF NOT EXISTS idx_bookings_payment_id ON bookings (payment_id);
CREATE INDEX IF NOT EXISTS idx_bookings_webhook_event ON bookings (last_webhook_event_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_active_unique
  ON bookings (spot_code, event_date) WHERE status IN ('pending', 'paid');
