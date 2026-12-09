-- Jalankan dengan: psql -v ON_ERROR_STOP=1 -U postgres -h localhost -p 5433 -d webbuilder -f migrations/011_user_assets.sql
BEGIN;

-- Aset gambar milik pengguna (halaman Aset di dasbor pengguna).
CREATE TABLE IF NOT EXISTS user_assets (
  id UUID PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  folder VARCHAR(100) NOT NULL DEFAULT 'Hero & Banner',
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('foto', 'vektor', 'ilustrasi')),
  format VARCHAR(5) NOT NULL CHECK (format IN ('JPG', 'PNG', 'WEBP', 'SVG', 'GIF')),
  mime VARCHAR(100) NOT NULL,
  size INT NOT NULL,
  sha256 CHAR(64) NOT NULL,
  data BYTEA NOT NULL,
  width INT,
  height INT,
  created_at TIMESTAMP DEFAULT NOW(),
  deleted_at TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_user_assets_user ON user_assets (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS user_asset_folders (
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  PRIMARY KEY (user_id, name)
);

COMMIT;