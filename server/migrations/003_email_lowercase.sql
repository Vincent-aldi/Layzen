-- Jalankan dengan: psql -v ON_ERROR_STOP=1 -U postgres -h localhost -p 5433 -d webbuilder -f migrations/003_email_lowercase.sql
BEGIN;

-- Berhenti dengan pesan jelas jika ada email ganda yang hanya berbeda huruf besar-kecil
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM users GROUP BY lower(trim(email)) HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'Ada email ganda yang hanya berbeda huruf besar-kecil. Gabungkan atau hapus salah satunya secara manual, lalu jalankan ulang migrasi ini.';
  END IF;
END $$;

UPDATE users SET email = lower(trim(email)) WHERE email <> lower(trim(email));

CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_key ON users (lower(email));

COMMIT;
