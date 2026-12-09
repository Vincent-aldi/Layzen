-- Jalankan dengan: psql -v ON_ERROR_STOP=1 -U postgres -h localhost -p 5433 -d webbuilder -f migrations/010_trash.sql
BEGIN;

-- Hapus lunak (soft delete): item yang dihapus admin hanya diberi tanda waktu dan masuk halaman Sampah.
-- Item di Sampah bisa dipulihkan, dan dihapus permanen otomatis setelah 30 hari (TRASH_RETENTION_DAYS).
ALTER TABLE website_templates
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS deleted_by INT REFERENCES admin(id) ON DELETE SET NULL;
ALTER TABLE component_templates
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS deleted_by INT REFERENCES admin(id) ON DELETE SET NULL;
ALTER TABLE template_assets
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS deleted_by INT REFERENCES admin(id) ON DELETE SET NULL;

-- Indeks parsial: hanya baris yang ada di Sampah
CREATE INDEX IF NOT EXISTS idx_website_templates_deleted ON website_templates (deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_component_templates_deleted ON component_templates (deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_template_assets_deleted ON template_assets (deleted_at) WHERE deleted_at IS NOT NULL;

COMMIT;
