BEGIN;
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS google_sub text UNIQUE,
  ADD COLUMN IF NOT EXISTS avatar_url text;
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE users ADD CONSTRAINT users_has_login_method
  CHECK (password_hash IS NOT NULL OR google_sub IS NOT NULL);
COMMIT;
