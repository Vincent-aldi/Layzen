BEGIN;
CREATE TABLE IF NOT EXISTS user_avatars (
  user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  id UUID NOT NULL UNIQUE,
  mime VARCHAR(30) NOT NULL CHECK (mime IN ('image/png', 'image/jpeg', 'image/webp')),
  size INT NOT NULL,
  sha256 CHAR(64) NOT NULL,
  data BYTEA NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW()
);
COMMIT;