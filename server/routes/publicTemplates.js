const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const pool = require('../db');

// Endpoint publik (tanpa login) khusus untuk pratinjau template di halaman landing.
// Hanya template yang sudah dipublikasikan, dan hanya kolom yang dibutuhkan untuk menggambar pratinjau.
const limiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak permintaan. Coba lagi sebentar lagi.' },
});

router.get('/', limiter, async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 3, 1), 6);
  const r = await pool.query(
    `SELECT id, name, category, structure, fonts
       FROM website_templates
      WHERE is_published = true AND deleted_at IS NULL
      ORDER BY updated_at DESC
      LIMIT $1`,
    [limit]
  );
  res.set('Cache-Control', 'public, max-age=300'); // 5 menit, cukup segar dan meringankan database
  res.json(r.rows);
});

module.exports = router;
