const router = require('express').Router();
const bcrypt = require('bcrypt');
const rateLimit = require('express-rate-limit');
const pool = require('../db');
const auth = require('../middleware/auth');
const { cleanUsername, isStrongPassword, normalizeEmail, passwordRule } = require('../utils/validators');
const { getSettings } = require('../utils/settings');
const { withDefaults, validatePrefs } = require('../utils/preferences');
const { UUID_RE, AssetError, parseFiles } = require('../utils/assets');
const AVATAR_MIME = ['image/png', 'image/jpeg', 'image/webp'];

router.get('/avatar/:id', async (req, res) => {
  if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Foto tidak ditemukan' });
  const r = await pool.query('SELECT mime, sha256, data FROM user_avatars WHERE id = $1', [req.params.id]);
  const a = r.rows[0];
  if (!a) return res.status(404).json({ error: 'Foto tidak ditemukan' });
  const etag = `"${a.sha256}"`;
  res.set({
    ETag: etag,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Content-Type': a.mime,
  });
  if (req.headers['if-none-match'] === etag) return res.status(304).end();
  res.send(a.data);
});

router.use(auth);

const sensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `user-${req.user.id}`,
  message: { error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' },
});

const avatarLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `avatar-${req.user.id}`,
  message: { error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' },
});

router.put('/avatar', avatarLimiter, async (req, res) => {
  let file;
  try {
    [file] = parseFiles([{ name: 'avatar', data: (req.body || {}).data }], { needKey: false });
  } catch (e) {
    if (e instanceof AssetError) return res.status(400).json({ error: e.message });
    throw e;
  }
  // Isi berkas diperiksa lewat magic bytes; SVG dan GIF sengaja ditolak
  if (!file || !AVATAR_MIME.includes(file.mime)) {
    return res.status(400).json({ error: 'Foto harus berformat JPG, PNG, atau WebP.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO user_avatars (user_id, id, mime, size, sha256, data)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (user_id) DO UPDATE
         SET id = EXCLUDED.id, mime = EXCLUDED.mime, size = EXCLUDED.size,
             sha256 = EXCLUDED.sha256, data = EXCLUDED.data, updated_at = now()`,
      [req.user.id, file.id, file.mime, file.buf.length, file.sha256, file.buf]
    );
    await client.query('UPDATE users SET avatar_url = $1, updated_at = now() WHERE id = $2', [
      `/api/account/avatar/${file.id}`,
      req.user.id,
    ]);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
  res.json(toDto(await loadUser(req.user.id)));
});

router.delete('/avatar', avatarLimiter, async (req, res) => {
  await pool.query('DELETE FROM user_avatars WHERE user_id = $1', [req.user.id]);
  await pool.query('UPDATE users SET avatar_url = NULL, updated_at = now() WHERE id = $1', [req.user.id]);
  res.json(toDto(await loadUser(req.user.id)));
});

const COLUMNS = 'id, username, email, avatar_url, password_hash, google_sub, preferences, created_at';

const toDto = (u) => ({
  id: u.id,
  username: u.username,
  email: u.email,
  avatarUrl: u.avatar_url,
  hasPassword: !!u.password_hash,
  hasGoogle: !!u.google_sub,
  createdAt: u.created_at,
  preferences: withDefaults(u.preferences),
});

async function loadUser(id) {
  const r = await pool.query(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
  return r.rows[0];
}

router.get('/', async (req, res) => {
  const u = await loadUser(req.user.id);
  if (!u) return res.status(401).json({ error: 'Tidak terautentikasi' });
  res.json(toDto(u));
});

router.patch('/profile', async (req, res) => {
  const username = cleanUsername((req.body || {}).username);
  if (!username) {
    return res.status(400).json({ error: 'Nama wajib diisi (maksimal 50 karakter; huruf, angka, spasi, dan . _ - saja).' });
  }
  try {
    await pool.query('UPDATE users SET username = $1, updated_at = now() WHERE id = $2', [username, req.user.id]);
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Nama itu sudah dipakai. Tambahkan nama belakang atau angka.' });
    throw e;
  }
  res.json(toDto(await loadUser(req.user.id)));
});

router.put('/preferences', async (req, res) => {
  const { values, error } = validatePrefs(req.body || {});
  if (error) return res.status(400).json({ error });
  const r = await pool.query(
    `UPDATE users SET preferences = preferences || $1::jsonb, updated_at = now()
      WHERE id = $2 RETURNING preferences`,
    [JSON.stringify(values), req.user.id]
  );
  res.json({ preferences: withDefaults(r.rows[0].preferences) });
});

// Ganti kata sandi. Akun yang hanya memakai Google (belum punya kata sandi) cukup mengisi yang baru.
router.post('/password', sensitiveLimiter, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  const minPw = (await getSettings()).passwordMinLength;
  if (!isStrongPassword(newPassword, minPw)) return res.status(400).json({ error: passwordRule(minPw) });

  const u = await loadUser(req.user.id);
  if (!u) return res.status(401).json({ error: 'Tidak terautentikasi' });

  if (u.password_hash) {
    const ok = typeof currentPassword === 'string' && (await bcrypt.compare(currentPassword, u.password_hash));
    // Memakai 400, bukan 401: klien memaksa logout bila menerima 401
    if (!ok) return res.status(400).json({ error: 'Kata sandi saat ini salah.' });
    if (await bcrypt.compare(newPassword, u.password_hash)) {
      return res.status(400).json({ error: 'Kata sandi baru harus berbeda dari yang lama.' });
    }
  }
  const hash = await bcrypt.hash(newPassword, 10);
  await pool.query('UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2', [hash, u.id]);
  await pool.query('DELETE FROM password_resets WHERE user_id = $1', [u.id]);
  res.json({ message: 'Kata sandi disimpan.', hasPassword: true });
});

// Hapus akun permanen. Semua tabel yang mengacu ke users memakai ON DELETE CASCADE
// (project, aset, font, reset password), jadi data pengguna ikut terhapus.
router.delete('/', sensitiveLimiter, async (req, res) => {
  const { confirmEmail, password } = req.body || {};
  const u = await loadUser(req.user.id);
  if (!u) return res.status(401).json({ error: 'Tidak terautentikasi' });

  if (normalizeEmail(confirmEmail) !== u.email.toLowerCase()) {
    return res.status(400).json({ error: 'Email konfirmasi tidak cocok.' });
  }
  if (u.password_hash) {
    const ok = typeof password === 'string' && (await bcrypt.compare(password, u.password_hash));
    if (!ok) return res.status(400).json({ error: 'Kata sandi salah.' });
  }
  await pool.query('DELETE FROM users WHERE id = $1', [u.id]);
  res.status(204).end();
});

module.exports = router;