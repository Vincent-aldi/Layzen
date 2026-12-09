ALTER TABLE projects
ADD COLUMN IF NOT EXISTS fonts JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE website_templates
ADD COLUMN IF NOT EXISTS fonts JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS user_fonts (
    id UUID PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    mime TEXT NOT NULL,
    size INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    data BYTEA NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS user_fonts_user_idx ON user_fonts (user_id)
WHERE
    deleted_at IS NULL;