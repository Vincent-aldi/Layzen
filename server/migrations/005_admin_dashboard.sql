-- Jalankan dengan: psql -v ON_ERROR_STOP=1 -U postgres -h localhost -p 5433 -d webbuilder -f migrations/005_admin_dashboard.sql
BEGIN;

-- Status akun pengguna: akun yang ditangguhkan tidak bisa masuk dan tokennya langsung ditolak
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS status VARCHAR(12) NOT NULL DEFAULT 'active'
  CHECK (status IN ('active', 'suspended'));

-- Pustaka komponen: deskripsi dan status (draft, review, live). Kolom "type" dipakai sebagai kategori.
ALTER TABLE component_templates
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS status VARCHAR(10) NOT NULL DEFAULT 'draft'
  CHECK (status IN ('draft', 'review', 'live'));

-- Log aktivitas admin
CREATE TABLE IF NOT EXISTS admin_activity (
  id         BIGSERIAL PRIMARY KEY,
  admin_id   INT REFERENCES admin(id) ON DELETE SET NULL,
  admin_name VARCHAR(50) NOT NULL,
  action     VARCHAR(80) NOT NULL,
  category   VARCHAR(20) NOT NULL,
  target     VARCHAR(200),
  detail     TEXT,
  level      VARCHAR(12) NOT NULL DEFAULT 'sukses' CHECK (level IN ('info', 'sukses', 'peringatan', 'kritis')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_admin_activity_time ON admin_activity (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_activity_level ON admin_activity (level, created_at DESC);

-- Pengaturan sistem (satu baris per kunci)
CREATE TABLE IF NOT EXISTS system_settings (
  key        VARCHAR(50) PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMIT;
