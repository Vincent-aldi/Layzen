-- Skema lengkap untuk database BARU (sudah mencakup migrasi 001 sampai 005).
-- Untuk database yang sudah berjalan, jalankan berkas di folder migrations/ sesuai urutan nomor.

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password_hash VARCHAR(255),
  google_sub TEXT UNIQUE,
  avatar_url TEXT,
  preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  status VARCHAR(12) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT users_has_login_method CHECK (password_hash IS NOT NULL OR google_sub IS NOT NULL)
);

-- Email unik tanpa membedakan huruf besar-kecil
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_key ON users (lower(email));

CREATE TABLE IF NOT EXISTS password_resets (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS password_resets_user_idx ON password_resets (user_id);

CREATE TABLE IF NOT EXISTS admin (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Email admin unik tanpa membedakan huruf besar-kecil
CREATE UNIQUE INDEX IF NOT EXISTS admin_email_lower_key ON admin (lower(email));

CREATE TABLE IF NOT EXISTS website_templates (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  category VARCHAR(50),
  description TEXT,
  structure JSONB NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT false,
  source_type VARCHAR(10) NOT NULL DEFAULT 'manual' CHECK (source_type IN ('manual', 'url', 'zip')),
  source_url TEXT,
  credit TEXT,
  -- Hapus lunak: terisi saat dipindahkan ke Sampah (lihat migrations/010_trash.sql)
  deleted_at TIMESTAMP,
  deleted_by INT REFERENCES admin(id) ON DELETE SET NULL,
  created_by INT REFERENCES admin(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_website_templates_published ON website_templates (is_published, category);

-- Aset (gambar, font, skrip, CSS) milik template hasil impor atau unggahan admin
CREATE TABLE IF NOT EXISTS template_assets (
  id UUID PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('image', 'font', 'script', 'style', 'file')),
  category VARCHAR(10) CHECK (category IN ('foto', 'vektor', 'ilustrasi')),
  mime VARCHAR(100) NOT NULL,
  size INT NOT NULL,
  sha256 CHAR(64) NOT NULL,
  data BYTEA NOT NULL,
  width INT,
  height INT,
  template_id INT REFERENCES website_templates(id) ON DELETE SET NULL,
  credit TEXT,
  -- Tampil di pustaka aset pengguna? NULL = ikuti status terbit template, TRUE = tampil, FALSE = sembunyi
  is_public BOOLEAN,
  -- Hapus lunak: terisi saat dipindahkan ke Sampah (lihat migrations/010_trash.sql)
  deleted_at TIMESTAMP,
  deleted_by INT REFERENCES admin(id) ON DELETE SET NULL,
  created_by INT REFERENCES admin(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_template_assets_template ON template_assets (template_id);
CREATE INDEX IF NOT EXISTS idx_template_assets_kind ON template_assets (kind, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_template_assets_category ON template_assets (category, created_at DESC);

CREATE TABLE IF NOT EXISTS component_templates (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  type VARCHAR(50),
  description TEXT,
  status VARCHAR(10) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'review', 'live')),
  structure JSONB NOT NULL,
  -- Template asal bila komponen ini diekstrak otomatis saat impor template
  source_template_id INT REFERENCES website_templates(id) ON DELETE SET NULL,
  -- Hapus lunak: terisi saat dipindahkan ke Sampah (lihat migrations/010_trash.sql)
  deleted_at TIMESTAMP,
  deleted_by INT REFERENCES admin(id) ON DELETE SET NULL,
  created_by INT REFERENCES admin(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_component_templates_source ON component_templates (source_template_id);

CREATE TABLE IF NOT EXISTS projects (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_name VARCHAR(100) NOT NULL,
  website_template_id INT REFERENCES website_templates(id) ON DELETE SET NULL,
  component_tree JSONB NOT NULL DEFAULT '{}',
  version_number INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  deleted_at TIMESTAMP,
  deleted_by INT REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS assets (
  id SERIAL PRIMARY KEY,
  project_id INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  file_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(255) NOT NULL,
  file_type VARCHAR(50),
  file_size BIGINT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_generations (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id INT REFERENCES projects(id) ON DELETE SET NULL,
  prompt TEXT NOT NULL,
  response JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_user ON projects(user_id);
CREATE INDEX IF NOT EXISTS idx_assets_project ON assets(project_id);
CREATE INDEX IF NOT EXISTS idx_ai_user ON ai_generations(user_id);

CREATE TABLE IF NOT EXISTS admin_activity (
  id         BIGSERIAL PRIMARY KEY,
  admin_id   INT REFERENCES admin(id) ON DELETE SET NULL,
  admin_name VARCHAR(50) NOT NULL,
  action     VARCHAR(80) NOT NULL,
  category   VARCHAR(20) NOT NULL,
  target     VARCHAR(200),
  detail     TEXT,
  level      VARCHAR(12) NOT NULL DEFAULT 'sukses' CHECK (level IN ('info', 'sukses', 'peringatan', 'kritis')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_admin_activity_time ON admin_activity (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_activity_level ON admin_activity (level, created_at DESC);

CREATE TABLE IF NOT EXISTS system_settings (
  key        VARCHAR(50) PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indeks parsial untuk halaman Sampah: hanya baris yang sudah dihapus
CREATE INDEX IF NOT EXISTS idx_website_templates_deleted ON website_templates (deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_component_templates_deleted ON component_templates (deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_template_assets_deleted ON template_assets (deleted_at) WHERE deleted_at IS NOT NULL;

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