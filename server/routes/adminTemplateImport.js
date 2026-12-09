const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { fetchPage, FetchError } = require('../services/pageImport');
const { logFrom } = require('../utils/activity');

const limiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak impor dari link. Coba lagi beberapa menit lagi.' },
});

// Mengambil HTML dan stylesheet dari sebuah link. Pengubahan ke template dilakukan di browser.
router.post('/url', limiter, async (req, res) => {
  const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  if (!url || url.length > 2000) return res.status(400).json({ error: 'Masukkan link yang valid.' });

  try {
    const page = await fetchPage(url);
    await logFrom(req, { action: 'Ambil Halaman dari Link', category: 'template', target: page.finalUrl, detail: 'Dipakai untuk impor template', level: 'info' });
    res.json(page);
  } catch (e) {
    if (e instanceof FetchError) return res.status(400).json({ error: e.message });
    throw e;
  }
});

module.exports = router;
