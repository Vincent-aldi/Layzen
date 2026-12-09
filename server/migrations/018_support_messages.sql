-- Jalankan: psql -v ON_ERROR_STOP=1 -U postgres -h localhost -p 5433 -d webbuilder -f migrations/018_support_messages.sql
BEGIN;
CREATE TABLE IF NOT EXISTS support_messages (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE SET NULL,
  name VARCHAR(50) NOT NULL,
  email VARCHAR(100) NOT NULL,
  topic VARCHAR(30) NOT NULL,
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 10 AND 3000),
  status VARCHAR(10) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  reply TEXT CHECK (reply IS NULL OR char_length(reply) <= 3000),
  replied_by VARCHAR(50),
  replied_at TIMESTAMP,
  emailed BOOLEAN NOT NULL DEFAULT FALSE,
  reply_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS support_messages_status_idx ON support_messages (status, created_at DESC);
CREATE INDEX IF NOT EXISTS support_messages_user_idx ON support_messages (user_id, created_at DESC);
COMMIT;
