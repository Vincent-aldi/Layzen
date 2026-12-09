const pool = require('../db');

function baseUsername(name, email) {
  const raw = (name || email.split('@')[0])
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return (raw || 'user').slice(0, 40);
}

async function findOrCreateGoogleUser({ sub, email, name, picture }) {
  const mail = email.toLowerCase();

  const bySub = await pool.query('SELECT * FROM users WHERE google_sub = $1', [sub]);
  if (bySub.rows[0]) return bySub.rows[0];

  // Tautkan ke akun email/password yang sudah ada
  const linked = await pool.query(
    `UPDATE users
        SET google_sub = $1, avatar_url = COALESCE(avatar_url, $2), updated_at = now()
      WHERE lower(email) = $3 AND google_sub IS NULL
      RETURNING *`,
    [sub, picture ?? null, mail]
  );
  if (linked.rows[0]) return linked.rows[0];

  // Akun baru, username dibuat otomatis dan dijamin unik
  const base = baseUsername(name, mail);
  for (let i = 0; i < 6; i++) {
    const username = i === 0 ? base : `${base}_${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      const created = await pool.query(
        `INSERT INTO users (username, email, avatar_url, google_sub)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [username, mail, picture ?? null, sub]
      );
      return created.rows[0];
    } catch (e) {
      if (e.code === '23505' && e.constraint === 'users_username_key') continue;
      throw e;
    }
  }
  throw new Error('Gagal membuat username unik');
}

module.exports = { findOrCreateGoogleUser };