-- Jalankan dengan: psql -v ON_ERROR_STOP=1 -U postgres -h localhost -p 5433 -d webbuilder -f migrations/004_template_gallery.sql
BEGIN;

ALTER TABLE website_templates
  ADD COLUMN IF NOT EXISTS description  TEXT,
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_website_templates_published ON website_templates (is_published, category);

-- Email admin unik tanpa membedakan huruf besar-kecil
CREATE UNIQUE INDEX IF NOT EXISTS admin_email_lower_key ON admin (lower(email));

COMMIT;
