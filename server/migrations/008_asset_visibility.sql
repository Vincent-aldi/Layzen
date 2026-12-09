-- Jalankan dengan: psql -v ON_ERROR_STOP=1 -U postgres -h localhost -p 5433 -d webbuilder -f migrations/008_asset_visibility.sql
BEGIN;

-- Apakah aset tampil di pustaka aset pengguna (tab Aset di editor):
--   NULL  = ikuti template: tampil jika template-nya sudah terbit (aset tanpa template: tersembunyi)
--   TRUE  = selalu tampil
--   FALSE = selalu tersembunyi
ALTER TABLE template_assets ADD COLUMN IF NOT EXISTS is_public BOOLEAN;

COMMIT;
