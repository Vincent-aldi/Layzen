-- Jalankan dengan: psql -v ON_ERROR_STOP=1 -U postgres -h localhost -p 5433 -d webbuilder -f migrations/006_template_source.sql
BEGIN;

-- Asal template: dibuat manual di editor, diimpor dari link, atau diimpor dari file ZIP
ALTER TABLE website_templates
  ADD COLUMN IF NOT EXISTS source_type VARCHAR(10) NOT NULL DEFAULT 'manual'
    CHECK (source_type IN ('manual', 'url', 'zip')),
  ADD COLUMN IF NOT EXISTS source_url  TEXT;

COMMIT;
