const router = require('express').Router();
const pool = require('../db');
const { logFrom } = require('../utils/activity');
const { likePattern, intParam } = require('../utils/adminInput');
const { sendMail } = require('../services/mailer');

router.param('id', (req, res, next, id) => {
  if (!/^\d{1,9}$/.test(id) || Number(id) < 1) return res.status(400).json({ error: 'ID pesan tidak valid' });
  next();
});

const COLS = `id, user_id, name, email, topic, message, status, reply, replied_by, replied_at, emailed, created_at, updated_at`;

router.get('/stats', async (req, res) => {
  const r = await pool.query(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE status = 'open')::int AS open,
            count(*) FILTER (WHERE status = 'resolved')::int AS resolved
       FROM support_messages`
  );
  res.json(r.rows[0]);
});

router.get('/', async (req, res) => {
  const q = String(req.query.q ?? '').trim().slice(0, 100);
  const status = ['open', 'resolved'].includes(req.query.status) ? req.query.status : null;
  const page = intParam(req.query.page, 1, 1, 100000);
  const per = intParam(req.query.per, 10, 1, 50);

  const where = [];
  const vals = [];
  if (q) {
    vals.push(likePattern(q));
    where.push(`(name ILIKE $${vals.length} OR email ILIKE $${vals.length} OR message ILIKE $${vals.length})`);
  }
  if (status) { vals.push(status); where.push(`status = $${vals.length}`); }
  const W = where.length ? 'WHERE ' + where.join(' AND ') : '';

  const total = await pool.query(`SELECT count(*)::int AS n FROM support_messages ${W}`, vals);
  vals.push(per, (page - 1) * per);
  const rows = await pool.query(
    `SELECT ${COLS} FROM support_messages ${W}
      ORDER BY (status = 'open') DESC, created_at DESC, id DESC
      LIMIT $${vals.length - 1} OFFSET $${vals.length}`,
    vals
  );
  res.json({ items: rows.rows, total: total.rows[0].n, page, per });
});

router.put('/:id/reply', async (req, res) => {
  const reply = typeof (req.body && req.body.reply) === 'string' ? req.body.reply.trim() : '';
  if (reply.length < 2) return res.status(400).json({ error: 'Balasan terlalu pendek.' });
  if (reply.length > 3000) return res.status(400).json({ error: 'Balasan maksimal 3000 karakter.' });

  const cur = await pool.query('SELECT id, name, email, topic, message FROM support_messages WHERE id = $1', [req.params.id]);
  const m = cur.rows[0];
  if (!m) return res.status(404).json({ error: 'Pesan tidak ditemukan' });

  let emailed = false;
  if (req.body.sendEmail !== false) {
    try {
      await sendMail({
        to: m.email,
        subject: `Re: [Layzen] ${m.topic}`,
        text: `Halo ${m.name},\n\n${reply}\n\n— Tim Layzen\n\n----- Pesan Anda -----\n${m.message}`,
      });
      emailed = true;
    } catch (e) {
      console.error('Gagal mengirim balasan bantuan:', e.message);
    }
  }

  const r = await pool.query(
    `UPDATE support_messages
        SET reply = $1, replied_by = $2, replied_at = now(), emailed = $3, reply_read = FALSE,
            status = 'resolved', updated_at = now()
      WHERE id = $4 RETURNING ${COLS}`,
    [reply, req.adminName, emailed, req.params.id]
  );
  await logFrom(req, { action: 'Balas Pesan Bantuan', category: 'pengguna', target: m.email, detail: m.topic });
  res.json(r.rows[0]);
});

router.put('/:id/status', async (req, res) => {
  const status = req.body && req.body.status;
  if (!['open', 'resolved'].includes(status)) return res.status(400).json({ error: 'Status tidak valid.' });
  const r = await pool.query(`UPDATE support_messages SET status = $1, updated_at = now() WHERE id = $2 RETURNING ${COLS}`, [status, req.params.id]);
  if (!r.rows[0]) return res.status(404).json({ error: 'Pesan tidak ditemukan' });
  res.json(r.rows[0]);
});

router.delete('/:id', async (req, res) => {
  const r = await pool.query('DELETE FROM support_messages WHERE id = $1 RETURNING id', [req.params.id]);
  if (!r.rows[0]) return res.status(404).json({ error: 'Pesan tidak ditemukan' });
  res.json({ ok: true });
});

module.exports = router;
