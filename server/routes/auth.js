const router = require('express').Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const { sendMail } = require('../services/mailer');
const { OAuth2Client } = require('google-auth-library');
const { findOrCreateGoogleUser } = require('../services/googleUser');
const { registrationOpen, getSettings } = require('../utils/settings');
const {
  normalizeEmail, isEmail, isStrongPassword, cleanUsername, passwordRule,
} = require('../utils/validators');

const googleClient = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  'postmessage'
);

function makeToken(id, role) {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

const limiter = (windowMs, limit, message, extra = {}) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: message },
    ...extra,
  });

const loginLimiter = limiter(
  15 * 60 * 1000, 10,
  'Terlalu banyak percobaan masuk. Coba lagi beberapa menit lagi.',
  { skipSuccessfulRequests: true }
);
const registerLimiter = limiter(60 * 60 * 1000, 10, 'Terlalu banyak pendaftaran dari alamat ini. Coba lagi nanti.');
const googleLimiter = limiter(15 * 60 * 1000, 20, 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.');
const resetLimiter = limiter(15 * 60 * 1000, 10, 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.');
const DUMMY_HASH = bcrypt.hashSync('layzen-dummy-password', 10);

router.post('/register', registerLimiter, async (req, res) => {
  const body = req.body || {};
  const username = cleanUsername(body.username);
  const email = normalizeEmail(body.email);

  if (!username) {
    return res.status(400).json({ error: 'Nama wajib diisi (maksimal 50 karakter; huruf, angka, spasi, dan . _ - saja).' });
  }
  if (!isEmail(email)) return res.status(400).json({ error: 'Format email tidak valid.' });
  const minPw = (await getSettings()).passwordMinLength;
  if (!isStrongPassword(body.password, minPw)) return res.status(400).json({ error: passwordRule(minPw) });

  try {
    if (!(await registrationOpen())) {
      return res.status(403).json({ error: 'Pendaftaran akun baru sedang ditutup.' });
    }
    const hash = await bcrypt.hash(body.password, 10);
    const r = await pool.query(
      'INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, username, email',
      [username, email, hash]
    );
    res.status(201).json(r.rows[0]);
  } catch (e) {
    if (e.code === '23505') {
      return res.status(409).json({
        error:
          e.constraint === 'users_username_key'
            ? 'Nama itu sudah dipakai. Tambahkan nama belakang atau angka.'
            : 'Email sudah terdaftar.',
      });
    }
    console.error(e);
    res.status(500).json({ error: 'Gagal mendaftar' });
  }
});

router.post('/login', loginLimiter, async (req, res) => {
  const body = req.body || {};
  const email = normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || !password) {
    return res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
  }

  try {
    const r = await pool.query('SELECT * FROM users WHERE lower(email) = $1', [email]);
    const user = r.rows[0];
    if (user && !user.password_hash) {
      return res.status(400).json({
        error: 'Akun ini terdaftar lewat Google. Gunakan tombol Lanjutkan dengan Google.',
      });
    }
    const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !ok) {
      return res.status(401).json({ error: 'Email atau password salah' });
    }
    if (user.status === 'suspended') {
      return res.status(403).json({ error: 'Akun Anda ditangguhkan. Hubungi administrator.' });
    }
    res.json({
      token: makeToken(user.id, 'user'),
      user: { id: user.id, username: user.username, email: user.email, avatarUrl: user.avatar_url },
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Gagal login' });
  }
});

router.post('/google', googleLimiter, async (req, res) => {
  const { code } = req.body || {};
  if (!code || typeof code !== 'string') {
    return res.status(400).json({ error: 'Kode Google wajib' });
  }
  try {
    const { tokens } = await googleClient.getToken(code);
    if (!tokens.id_token) throw new Error('id_token kosong');

    const ticket = await googleClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const p = ticket.getPayload();
    if (!p || !p.sub || !p.email || !p.email_verified) {
      return res.status(401).json({ error: 'Email Google belum terverifikasi' });
    }

    if (!(await registrationOpen())) {
      const known = await pool.query(
        'SELECT 1 FROM users WHERE google_sub = $1 OR lower(email) = $2',
        [p.sub, p.email.toLowerCase()]
      );
      if (!known.rows[0]) {
        return res.status(403).json({ error: 'Pendaftaran akun baru sedang ditutup.' });
      }
    }

    const user = await findOrCreateGoogleUser({
      sub: p.sub, email: p.email, name: p.name, picture: p.picture,
    });
    if (user.status === 'suspended') {
      return res.status(403).json({ error: 'Akun Anda ditangguhkan. Hubungi administrator.' });
    }

    res.json({
      token: makeToken(user.id, 'user'),
      user: { id: user.id, username: user.username, email: user.email, avatarUrl: user.avatar_url },
    });
  } catch (e) {
    console.error('Google login gagal:', e.message);
    res.status(401).json({ error: 'Login Google gagal' });
  }
});

const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');
const escapeHtml = (v) =>
  String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const forgotLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak permintaan. Coba lagi beberapa menit lagi.' },
});

router.post('/forgot-password', forgotLimiter, async (req, res) => {
  const email = normalizeEmail(req.body && req.body.email);
  res.json({ message: 'Jika email terdaftar, tautan reset sudah dikirim.' });
  if (!email) return;

  try {
    const r = await pool.query('SELECT id, username FROM users WHERE lower(email) = $1', [email]);
    const user = r.rows[0];
    if (!user) return;

    const token = crypto.randomBytes(32).toString('hex');
    await pool.query('DELETE FROM password_resets WHERE user_id = $1 OR expires_at < now()', [user.id]);
    await pool.query(
      `INSERT INTO password_resets (user_id, token_hash, expires_at)
       VALUES ($1, $2, now() + interval '30 minutes')`,
      [user.id, sha256(token)]
    );

    const base = ((await getSettings()).workspaceUrl || process.env.APP_URL || 'http://localhost:5173').replace(/\/+$/, '');
    const link = `${base}/#reset=${token}`;
    await sendMail({
      to: email,
      subject: 'Atur ulang kata sandi Layzen',
      text:
        `Halo ${user.username},\n\n` +
        `Kami menerima permintaan untuk mengatur ulang kata sandi akun Layzen-mu.\n` +
        `Buka tautan berikut (berlaku 30 menit):\n${link}\n\n` +
        `Jika bukan kamu yang meminta, abaikan email ini. Kata sandimu tidak berubah.`,
      html:
        `<p>Halo ${escapeHtml(user.username)},</p>` +
        `<p>Kami menerima permintaan untuk mengatur ulang kata sandi akun Layzen-mu.</p>` +
        `<p><a href="${link}" style="display:inline-block;padding:12px 20px;background:#7357ff;color:#fff;border-radius:8px;text-decoration:none;font-weight:600">Atur ulang kata sandi</a></p>` +
        `<p>Tautan berlaku 30 menit. Jika bukan kamu yang meminta, abaikan email ini.</p>`,
    });
  } catch (e) {
    console.error('Forgot password gagal:', e.message);
  }
});

router.post('/reset-password', resetLimiter, async (req, res) => {
  const { token, password } = req.body || {};
  const minPw = (await getSettings()).passwordMinLength;
  if (typeof token !== 'string' || !token || !isStrongPassword(password, minPw)) {
    return res.status(400).json({ error: passwordRule(minPw) });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const r = await client.query(
      `SELECT user_id FROM password_resets
        WHERE token_hash = $1 AND expires_at > now() FOR UPDATE`,
      [sha256(token)]
    );
    const row = r.rows[0];
    if (!row) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru.' });
    }
    const hash = await bcrypt.hash(password, 10);
    await client.query('UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2', [hash, row.user_id]);
    await client.query('DELETE FROM password_resets WHERE user_id = $1', [row.user_id]);
    await client.query('COMMIT');
    res.json({ message: 'Kata sandi berhasil diubah. Silakan masuk.' });
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    console.error(e);
    res.status(500).json({ error: 'Gagal mengubah kata sandi' });
  } finally {
    client.release();
  }
});

module.exports = router;