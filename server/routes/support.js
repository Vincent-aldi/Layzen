const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const pool = require('../db');
const auth = require('../middleware/auth');

const TOPICS = ['Pertanyaan umum', 'Masalah teknis', 'Saran fitur', 'Lainnya'];
const LIST_SQL = `SELECT id, topic, message, status, reply, replied_by, replied_at, reply_read, created_at
                    FROM support_messages WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30`;

router.use(auth);

const sendLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `support-${req.user.id}`,
  message: { error: 'Terlalu banyak pesan. Coba lagi dalam satu jam.' },
});

// Pesan milik pengguna sendiri beserta balasan admin
router.get('/mine', async (req, res) => {
  const r = await pool.query(LIST_SQL, [req.user.id]);
  const items = r.rows.map(({ reply_read, ...m }) => m);
  res.json({ items, unread: r.rows.filter((m) => m.reply && !m.reply_read).length });
});

router.post('/mine/read', async (req, res) => {
  await pool.query('UPDATE support_messages SET reply_read = TRUE WHERE user_id = $1 AND reply IS NOT NULL AND NOT reply_read', [req.user.id]);
  res.json({ ok: true });
});

router.post('/', sendLimiter, async (req, res) => {
  const { topic, message } = req.body || {};
  if (!TOPICS.includes(topic)) return res.status(400).json({ error: 'Topik tidak valid.' });
  const text = typeof message === 'string' ? message.trim() : '';
  if (text.length < 10) return res.status(400).json({ error: 'Pesan minimal 10 karakter.' });
  if (text.length > 3000) return res.status(400).json({ error: 'Pesan maksimal 3000 karakter.' });

  const u = await pool.query('SELECT username, email FROM users WHERE id = $1', [req.user.id]);
  if (!u.rows[0]) return res.status(401).json({ error: 'Tidak terautentikasi' });
  const r = await pool.query(
    `INSERT INTO support_messages (user_id, name, email, topic, message)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, topic, message, status, reply, replied_by, replied_at, created_at`,
    [req.user.id, u.rows[0].username, u.rows[0].email, topic, text]
  );
  res.status(201).json(r.rows[0]);
});

module.exports = router;
module.exports.TOPICS = TOPICS;
