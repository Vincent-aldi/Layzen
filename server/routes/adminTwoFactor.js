// Autentikasi dua faktor (TOTP) untuk admin.
//  - `pre`   : dipakai saat login (belum punya token admin), dikunci oleh token tantangan 10 menit
//  - `authed`: dikelola dari Pengaturan > Keamanan & Akses (sudah login sebagai admin)
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const pool = require('../db');
const { getSettings } = require('../utils/settings');
const { logActivity, logFrom } = require('../utils/activity');
const totp = require('../utils/totp');

const ISSUER = 'Layzen Admin';

/* ---------- Pembantu ---------- */

async function issueAdminToken(adminId) {
  const { adminSessionHours } = await getSettings();
  return jwt.sign({ id: adminId, role: 'admin' }, process.env.JWT_SECRET, {
    expiresIn: `${Number(adminSessionHours) || 8}h`,
  });
}

// Token tantangan: bukti bahwa kata sandi sudah benar, tetapi BELUM bisa dipakai sebagai token admin
// (role berbeda, jadi ditolak oleh middleware auth.admin).
const makeChallenge = (adminId, purpose) =>
  jwt.sign({ id: adminId, role: 'admin-2fa', purpose }, process.env.JWT_SECRET, { expiresIn: '10m' });

function readChallenge(token, purpose) {
  try {
    const p = jwt.verify(String(token ?? ''), process.env.JWT_SECRET, { algorithms: ['HS256'] });
    return p.role === 'admin-2fa' && p.purpose === purpose ? p.id : null;
  } catch {
    return null;
  }
}

const getRow = async (adminId, db = pool) =>
  (await db.query('SELECT * FROM admin_2fa WHERE admin_id = $1', [adminId])).rows[0] || null;

async function getAdmin(id) {
  return (await pool.query('SELECT id, username, email, password_hash FROM admin WHERE id = $1', [id])).rows[0] || null;
}

const looksLikeTotp = (v) => /^\d{3}\s?\d{3}$/.test(String(v ?? '').trim());

// Memeriksa kode TOTP (tidak boleh dipakai dua kali) atau kode pemulihan (sekali pakai).
async function checkSecondFactor(adminId, input) {
  const row = await getRow(adminId);
  if (!row || !row.enabled_at) return { ok: false };

  if (looksLikeTotp(input)) {
    const step = totp.verifyTotp(totp.decryptSecret(row.secret_enc), input);
    if (step === null) return { ok: false };
    // UPDATE bersyarat: dua permintaan serentak dengan kode sama, hanya satu yang lolos
    const r = await pool.query(
      'UPDATE admin_2fa SET last_step = $2 WHERE admin_id = $1 AND last_step < $2',
      [adminId, step]
    );
    return { ok: r.rowCount === 1 };
  }

  const hash = totp.sha256(totp.normalizeRecovery(input));
  const r = await pool.query(
    `UPDATE admin_2fa SET recovery = recovery - $2::text
      WHERE admin_id = $1 AND recovery ? $2::text`,
    [adminId, hash]
  );
  return { ok: r.rowCount === 1, recovery: r.rowCount === 1 };
}

const secondFactorLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak percobaan kode. Coba lagi beberapa menit lagi.' },
});

const sensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' },
});

async function startEnrollment(adminId, email) {
  const secret = totp.newSecret();
  await pool.query(
    `INSERT INTO admin_2fa (admin_id, secret_enc, enabled_at, recovery, last_step)
     VALUES ($1, $2, NULL, '[]'::jsonb, 0)
     ON CONFLICT (admin_id) DO UPDATE SET secret_enc = EXCLUDED.secret_enc, created_at = now()
       WHERE admin_2fa.enabled_at IS NULL`,
    [adminId, totp.encryptSecret(secret)]
  );
  const row = await getRow(adminId);
  if (row.enabled_at) return null; // sudah aktif: tidak boleh ditimpa
  return { secret, uri: totp.otpauthUri({ secret, account: email, issuer: ISSUER }) };
}

// Konfirmasi pendaftaran: kode pertama harus benar. Mengembalikan kode pemulihan, atau null bila salah.
async function confirmEnrollment(adminId, code) {
  const row = await getRow(adminId);
  if (!row || row.enabled_at) return null;
  const step = totp.verifyTotp(totp.decryptSecret(row.secret_enc), code);
  if (step === null) return null;
  const { codes, hashes } = totp.newRecoveryCodes();
  await pool.query(
    'UPDATE admin_2fa SET enabled_at = now(), recovery = $2::jsonb, last_step = $3 WHERE admin_id = $1',
    [adminId, JSON.stringify(hashes), step]
  );
  return codes;
}

/* ---------- Saat login ---------- */

const pre = require('express').Router();

pre.post('/verify', secondFactorLimiter, async (req, res, next) => {
  try {
    const id = readChallenge(req.body?.challenge, 'verify');
    if (!id) return res.status(401).json({ error: 'Sesi verifikasi habis. Masuk ulang.' });
    const r = await checkSecondFactor(id, req.body?.code);
    if (!r.ok) return res.status(401).json({ error: 'Kode salah atau sudah dipakai.' });

    const admin = await getAdmin(id);
    if (!admin) return res.status(401).json({ error: 'Tidak terautentikasi' });
    const row = await getRow(id);
    await logActivity({ id: admin.id, name: admin.username }, {
      action: 'Login Berhasil', category: 'auth', target: admin.email,
      detail: r.recovery ? 'Masuk dengan kode pemulihan 2FA' : 'Masuk dengan 2FA', level: r.recovery ? 'peringatan' : 'info',
    });
    res.json({
      token: await issueAdminToken(admin.id),
      admin: { id: admin.id, username: admin.username, email: admin.email },
      recoveryLeft: row.recovery.length,
    });
  } catch (e) {
    next(e);
  }
});

pre.post('/setup', secondFactorLimiter, async (req, res, next) => {
  try {
    const id = readChallenge(req.body?.challenge, 'setup');
    if (!id) return res.status(401).json({ error: 'Sesi pendaftaran habis. Masuk ulang.' });
    const admin = await getAdmin(id);
    if (!admin) return res.status(401).json({ error: 'Tidak terautentikasi' });
    const out = await startEnrollment(id, admin.email);
    if (!out) return res.status(409).json({ error: '2FA sudah aktif untuk akun ini.' });
    res.json(out);
  } catch (e) {
    next(e);
  }
});

pre.post('/setup/confirm', secondFactorLimiter, async (req, res, next) => {
  try {
    const id = readChallenge(req.body?.challenge, 'setup');
    if (!id) return res.status(401).json({ error: 'Sesi pendaftaran habis. Masuk ulang.' });
    const codes = await confirmEnrollment(id, req.body?.code);
    if (!codes) return res.status(400).json({ error: 'Kode salah. Pastikan jam perangkat akurat, lalu coba lagi.' });
    const admin = await getAdmin(id);
    await logActivity({ id: admin.id, name: admin.username }, {
      action: 'Aktifkan 2FA', category: 'auth', target: admin.email, detail: 'Pendaftaran saat login', level: 'peringatan',
    });
    res.json({
      token: await issueAdminToken(admin.id),
      admin: { id: admin.id, username: admin.username, email: admin.email },
      recoveryCodes: codes,
    });
  } catch (e) {
    next(e);
  }
});

/* ---------- Dari Pengaturan (sudah login) ---------- */

const authed = require('express').Router();

authed.get('/', async (req, res, next) => {
  try {
    const [s, rows] = await Promise.all([
      getSettings(),
      pool.query(
        `SELECT a.id, a.username, a.email, t.enabled_at,
                COALESCE(jsonb_array_length(t.recovery), 0)::int AS recovery_left
           FROM admin a LEFT JOIN admin_2fa t ON t.admin_id = a.id AND t.enabled_at IS NOT NULL
          ORDER BY a.id`
      ),
    ]);
    const me = rows.rows.find((a) => a.id === req.user.id);
    res.json({
      required: s.require2fa,
      enabled: !!me?.enabled_at,
      enabledAt: me?.enabled_at ?? null,
      recoveryLeft: me?.recovery_left ?? 0,
      me: req.user.id,
      admins: rows.rows.map((a) => ({
        id: a.id, username: a.username, email: a.email, enabled: !!a.enabled_at,
      })),
    });
  } catch (e) {
    next(e);
  }
});

authed.post('/enroll', sensitiveLimiter, async (req, res, next) => {
  try {
    const admin = await getAdmin(req.user.id);
    const out = await startEnrollment(admin.id, admin.email);
    if (!out) return res.status(409).json({ error: '2FA sudah aktif.' });
    res.json(out);
  } catch (e) {
    next(e);
  }
});

authed.post('/enroll/confirm', sensitiveLimiter, async (req, res, next) => {
  try {
    const codes = await confirmEnrollment(req.user.id, req.body?.code);
    if (!codes) return res.status(400).json({ error: 'Kode salah. Pastikan jam perangkat akurat, lalu coba lagi.' });
    await logFrom(req, { action: 'Aktifkan 2FA', category: 'auth', target: req.adminName, level: 'peringatan' });
    res.json({ recoveryCodes: codes });
  } catch (e) {
    next(e);
  }
});

// Tindakan sensitif butuh kata sandi + kode 2FA (atau kode pemulihan) dari admin yang sedang login
async function reauth(req, res) {
  const admin = await getAdmin(req.user.id);
  const pw = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!pw || !(await bcrypt.compare(pw, admin.password_hash))) {
    res.status(403).json({ error: 'Kata sandi salah.' });
    return null;
  }
  const r = await checkSecondFactor(req.user.id, req.body?.code);
  if (!r.ok) {
    res.status(403).json({ error: 'Kode salah atau sudah dipakai.' });
    return null;
  }
  return admin;
}

authed.post('/disable', sensitiveLimiter, async (req, res, next) => {
  try {
    if ((await getSettings()).require2fa) {
      return res.status(409).json({ error: '2FA sedang diwajibkan untuk semua admin. Matikan kewajiban 2FA lebih dulu.' });
    }
    if (!(await reauth(req, res))) return;
    await pool.query('DELETE FROM admin_2fa WHERE admin_id = $1', [req.user.id]);
    await logFrom(req, { action: 'Nonaktifkan 2FA', category: 'auth', target: req.adminName, level: 'kritis' });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

authed.post('/recovery', sensitiveLimiter, async (req, res, next) => {
  try {
    if (!(await reauth(req, res))) return;
    const { codes, hashes } = totp.newRecoveryCodes();
    await pool.query('UPDATE admin_2fa SET recovery = $2::jsonb WHERE admin_id = $1', [req.user.id, JSON.stringify(hashes)]);
    await logFrom(req, { action: 'Buat Ulang Kode Pemulihan 2FA', category: 'auth', target: req.adminName, level: 'peringatan' });
    res.json({ recoveryCodes: codes });
  } catch (e) {
    next(e);
  }
});

// Admin lain kehilangan perangkat autentikator: reset 2FA-nya (wajib kata sandi admin yang mereset)
authed.post('/reset/:id', sensitiveLimiter, async (req, res, next) => {
  try {
    const target = Number(req.params.id);
    if (!Number.isInteger(target) || target < 1) return res.status(400).json({ error: 'ID admin tidak valid.' });
    if (target === req.user.id) return res.status(400).json({ error: 'Untuk akun sendiri, gunakan tombol Nonaktifkan.' });
    const me = await getAdmin(req.user.id);
    const pw = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!pw || !(await bcrypt.compare(pw, me.password_hash))) return res.status(403).json({ error: 'Kata sandi salah.' });
    const t = await getAdmin(target);
    if (!t) return res.status(404).json({ error: 'Admin tidak ditemukan.' });
    await pool.query('DELETE FROM admin_2fa WHERE admin_id = $1', [target]);
    await logFrom(req, { action: 'Reset 2FA Admin', category: 'auth', target: t.email, level: 'kritis' });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

module.exports = { pre, authed, makeChallenge, getRow, issueAdminToken };
