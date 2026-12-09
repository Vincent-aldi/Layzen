-- Jalankan: psql -v ON_ERROR_STOP=1 -U postgres -h localhost -p 5433 -d webbuilder -f migrations/016_ai_usage.sql
BEGIN;
CREATE TABLE IF NOT EXISTS ai_usage (
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  count INT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
CREATE INDEX IF NOT EXISTS ai_usage_day_idx ON ai_usage (day);
COMMIT;