-- Jalankan dengan: psql -v ON_ERROR_STOP=1 -U postgres -h localhost -p 5433 -d webbuilder -f migrations/007_template_assets.sql
BEGIN;

-- Aset (gambar, font, skrip, CSS) yang dibawa template hasil impor atau diunggah admin.
-- Id dibuat di aplikasi (UUID acak), sehingga tidak perlu ekstensi pgcrypto.
CREATE TABLE IF NOT EXISTS template_assets (
  id UUID PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('image', 'font', 'script', 'style', 'file')),
  mime VARCHAR(100) NOT NULL,
  size INT NOT NULL,
  sha256 CHAR(64) NOT NULL,
  data BYTEA NOT NULL,
  width INT,
  height INT,
  -- Aset tetap ada walau template dihapus, karena project pengguna mungkin masih memakainya
  template_id INT REFERENCES website_templates(id) ON DELETE SET NULL,
  credit TEXT,
  created_by INT REFERENCES admin(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_template_assets_template ON template_assets (template_id);
CREATE INDEX IF NOT EXISTS idx_template_assets_kind ON template_assets (kind, created_at DESC);

-- Sumber atau lisensi template (misalnya atribusi yang diwajibkan pembuat aslinya)
ALTER TABLE website_templates ADD COLUMN IF NOT EXISTS credit TEXT;

COMMIT;
