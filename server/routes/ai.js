// server/routes/ai.js
const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const auth = require('../middleware/auth');
const { aiEnabled, generateNode, generatePage } = require('../services/ai');
const { getUsage, reserveSlot } = require('../services/aiUsage');
const { getSettings } = require('../utils/settings');

// AI aktif bila kunci API terpasang di .env DAN admin tidak mematikannya di Pengaturan
const aiOn = async () => aiEnabled() && (await getSettings()).aiEnabled !== false;

// Batas per menit disimpan di memori (cukup untuk mencegah klik beruntun).
// Batas harian ada di PostgreSQL (services/aiUsage.js) supaya akurat dan bisa ditampilkan ke pengguna.
// Gemini 3.5 Flash Lite gratis: 15 per menit. Satu klik bisa memanggil Gemini 2 kali (retry), jadi dibatasi 7.
const limit = (windowMs, max, error, keyGenerator) =>
  rateLimit({ windowMs, limit: max, keyGenerator, standardHeaders: true, legacyHeaders: false, message: { error } });

router.use(auth); // wajib login; req.user.id tersedia setelah ini

// Status + sisa jatah. Tidak memanggil Gemini, jadi tidak dibatasi.
router.get('/status', async (req, res, next) => {
  try {
    res.json({ enabled: await aiOn(), usage: await getUsage(req.user.id) });
  } catch (e) {
    next(e);
  }
});

// Batas per menit: per pengguna dulu, lalu global (urutan penting)
const minuteLimits = [
  limit(60_000, 3, 'Terlalu cepat. Tunggu sebentar lalu coba lagi.', (req) => 'u' + req.user.id),
  limit(60_000, 7, 'Layanan AI sedang ramai. Coba lagi sebentar.', () => 'semua'),
];

function cleanPrompt(body) {
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  return prompt.length >= 3 && prompt.length <= 1000 ? prompt : null;
}

// Jatah diambil sebelum memanggil Gemini. Permintaan yang gagal tetap dihitung karena kuota Google sudah terpakai.
async function takeSlot(req, res) {
  const slot = await reserveSlot(req.user.id);
  if (!slot.ok) {
    res.status(429).json({ error: 'Jatah AI hari ini sudah habis. Coba lagi besok.', usage: slot.usage });
    return false;
  }
  return true;
}

// Editor: membuat atau mengubah satu bagian desain
router.post('/generate', ...minuteLimits, async (req, res, next) => {
  if (!(await aiOn())) return res.status(503).json({ error: 'Fitur AI belum diaktifkan.' });

  const prompt = cleanPrompt(req.body);
  if (!prompt) return res.status(400).json({ error: 'Deskripsi harus 3–1000 karakter.' });

  let context;
  if (req.body.context !== undefined) {
    context = req.body.context;
    if (JSON.stringify(context).length > 30_000) {
      return res.status(413).json({ error: 'Bagian yang dipilih terlalu besar untuk diubah AI.' });
    }
  }

  try {
    if (!(await takeSlot(req, res))) return;
    const viewport = ['desktop', 'tablet', 'mobile'].includes(req.body.viewport) ? req.body.viewport : 'desktop';
    const pw = Number(req.body.parentWidth);
    const parentWidth = Number.isFinite(pw) && pw >= 100 && pw <= 4000 ? Math.round(pw) : undefined;
    const node = await generateNode(prompt, context, { viewport, parentWidth });
    res.json({ node, usage: await getUsage(req.user.id) });
  } catch (e) {
    next(e); // handler error di index.js: status 4xx diteruskan, 5xx disamarkan
  }
});

// Dashboard: membuat satu halaman utuh dari sebuah ide
router.post('/page', ...minuteLimits, async (req, res, next) => {
  if (!(await aiOn())) return res.status(503).json({ error: 'Fitur AI belum diaktifkan.' });

  const prompt = cleanPrompt(req.body);
  if (!prompt) return res.status(400).json({ error: 'Ide harus 3–1000 karakter.' });

  try {
    if (!(await takeSlot(req, res))) return;
    const { title, node } = await generatePage(prompt);
    res.json({ title, node, usage: await getUsage(req.user.id) });
  } catch (e) {
    next(e);
  }
});

module.exports = router;