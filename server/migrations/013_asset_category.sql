-- Jalankan dengan: psql -v ON_ERROR_STOP=1 -U postgres -h localhost -p 5433 -d webbuilder -f migrations/013_asset_category.sql
BEGIN;

-- Kategori tampilan untuk aset bergambar (sama dengan tab Aset di dashboard pengguna).
-- NULL untuk font, skrip, dan CSS.
ALTER TABLE template_assets
  ADD COLUMN IF NOT EXISTS category VARCHAR(10)
  CHECK (category IN ('foto', 'vektor', 'ilustrasi'));

-- Isi aset lama: SVG dianggap vektor, gambar lain dianggap foto
UPDATE template_assets
SET category = CASE WHEN mime = 'image/svg+xml' THEN 'vektor' ELSE 'foto' END
WHERE kind = 'image' AND category IS NULL;

CREATE INDEX IF NOT EXISTS idx_template_assets_category ON template_assets (category, created_at DESC);

COMMIT;