-- Jalankan dengan: psql -v ON_ERROR_STOP=1 -U postgres -h localhost -p 5433 -d webbuilder -f migrations/009_component_source.sql
BEGIN;

-- Template asal komponen yang diekstrak otomatis saat impor (kosong untuk komponen buatan manual)
ALTER TABLE component_templates
  ADD COLUMN IF NOT EXISTS source_template_id INT REFERENCES website_templates(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_component_templates_source ON component_templates (source_template_id);

COMMIT;
