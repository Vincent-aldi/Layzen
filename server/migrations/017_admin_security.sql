-- Jalankan: psql -v ON_ERROR_STOP=1 -U postgres -h localhost -p 5433 -d webbuilder -f migrations/017_admin_security.sql
BEGIN;

-- Autentikasi dua faktor (TOTP) untuk akun admin.
-- secret_enc : rahasia TOTP terenkripsi AES-256-GCM (kunci diturunkan dari JWT_SECRET)
-- enabled_at : NULL berarti pendaftaran belum dikonfirmasi (2FA belum aktif)
-- recovery   : daftar hash SHA-256 kode pemulihan sekali pakai
CREATE TABLE IF NOT EXISTS admin_2fa (
  admin_id   INT PRIMARY KEY REFERENCES admin(id) ON DELETE CASCADE,
  secret_enc TEXT NOT NULL,
  enabled_at TIMESTAMPTZ,
  recovery   JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_step  BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMIT;
