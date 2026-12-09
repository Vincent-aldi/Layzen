const router = require('express').Router();
const pool = require('../db');
const rateLimit = require('express-rate-limit');
const { sendMail } = require('../services/mailer');
const { aiInfo, pingAi } = require('../services/ai');
const { getGlobalUsage } = require('../services/aiUsage');
const { getSettings } = require('../utils/settings');
const { logFrom } = require('../utils/activity');

// Uji kirim email / AI memakai sumber daya luar: batasi supaya tidak terpakai berulang
const testLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak pengujian. Coba lagi beberapa menit lagi.' },
});

const mask = (v) => (v ? v.slice(0, 4) + '…' + v.slice(-4) : null);

// Status layanan terhubung. Hanya menunjukkan APAKAH terpasang, tidak pernah mengirim rahasia.
router.get('/', async (req, res, next) => {
  try {
    const [s, usage] = await Promise.all([getSettings(), getGlobalUsage()]);
    const ai = aiInfo();
    const gid = process.env.GOOGLE_CLIENT_ID || '';
    let dbOk = true;
    try { await pool.query('SELECT 1'); } catch { dbOk = false; }
    res.json({
      database: { connected: dbOk },
      smtp: {
        configured: !!process.env.SMTP_HOST,
        host: process.env.SMTP_HOST || null,
        port: Number(process.env.SMTP_PORT) || (process.env.SMTP_HOST ? 587 : null),
        from: process.env.MAIL_FROM || process.env.SMTP_USER || null,
      },
      google: {
        configured: !!(gid && process.env.GOOGLE_CLIENT_SECRET),
        clientId: mask(gid),
      },
      ai: {
        ...ai,
        enabled: s.aiEnabled !== false,
        active: ai.configured && s.aiEnabled !== false,
        usedToday: usage.total,
        usersToday: usage.users,
      },
    });
  } catch (e) {
    next(e);
  }
});

router.post('/test-email', testLimiter, async (req, res) => {
  const email = typeof req.body?.to === 'string' ? req.body.to.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) {
    return res.status(400).json({ error: 'Alamat email tujuan tidak valid.' });
  }
  const s = await getSettings();
  try {
    await sendMail({
      to: email,
      subject: `Tes email ${s.platformName}`,
      text: `Ini email uji dari panel admin ${s.platformName}. Jika Anda menerima pesan ini, pengaturan SMTP sudah benar.`,
    });
    await logFrom(req, { action: 'Uji Kirim Email', category: 'pengaturan', target: email, level: 'info' });
    res.json({ ok: true, dev: !process.env.SMTP_HOST });
  } catch (e) {
    console.error('Tes email gagal:', e.message);
    res.status(502).json({ error: 'Email gagal dikirim. Periksa SMTP_HOST, SMTP_USER, dan SMTP_PASS di .env server.' });
  }
});

router.post('/test-ai', testLimiter, async (req, res) => {
  if (!aiInfo().configured) {
    return res.status(503).json({ error: 'AI_BASE_URL, AI_API_KEY, dan AI_MODEL belum diisi di .env server.' });
  }
  try {
    const r = await pingAi();
    await logFrom(req, { action: 'Uji Koneksi AI', category: 'pengaturan', target: aiInfo().model, detail: `${r.ms} ms`, level: 'info' });
    res.json({ ok: true, ms: r.ms });
  } catch (e) {
    res.status(e.status === 429 ? 429 : 502).json({
      error: e.status === 429 ? 'Kuota layanan AI sedang habis.' : 'Layanan AI tidak merespons. Periksa kunci API dan nama model.',
    });
  }
});

module.exports = router;
