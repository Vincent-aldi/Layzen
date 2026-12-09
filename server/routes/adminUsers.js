const router = require('express').Router();
const pool = require('../db');
const { logFrom } = require('../utils/activity');
const { likePattern, intParam } = require('../utils/adminInput');

router.param('id', (req, res, next, id) => {
  if (!/^\d{1,9}$/.test(id) || Number(id) < 1) return res.status(400).json({ error: 'ID pengguna tidak valid' });
  next();
});

const SORTS = {
  new: 'u.created_at DESC',
  old: 'u.created_at ASC',
  name: 'lower(u.username) ASC',
};

router.get('/stats', async (req, res) => {
  const [u, a] = await Promise.all([
    pool.query(`SELECT count(*)::int AS total,
                       count(*) FILTER (WHERE status = 'active')::int AS active,
                       count(*) FILTER (WHERE status = 'suspended')::int AS suspended,
                       count(*) FILTER (WHERE created_at >= now() - interval '30 days')::int AS new30
                  FROM users`),
    pool.query('SELECT count(*)::int AS n FROM admin'),
  ]);
  res.json({ ...u.rows[0], admins: a.rows[0].n });
});

router.get('/', async (req, res) => {
  const q = String(req.query.q ?? '').trim().slice(0, 100);
  const status = ['active', 'suspended'].includes(req.query.status) ? req.query.status : null;
  const order = SORTS[req.query.sort] || SORTS.new;
  const page = intParam(req.query.page, 1, 1, 100000);
  const per = intParam(req.query.per, 8, 1, 50);

  const where = [];
  const vals = [];
  if (q) {
    vals.push(likePattern(q));
    where.push(`(u.username ILIKE $${vals.length} OR u.email ILIKE $${vals.length})`);
  }
  if (status) {
    vals.push(status);
    where.push(`u.status = $${vals.length}`);
  }
  const W = where.length ? 'WHERE ' + where.join(' AND ') : '';

  const total = await pool.query(`SELECT count(*)::int AS n FROM users u ${W}`, vals);
  vals.push(per, (page - 1) * per);
  const rows = await pool.query(
    `SELECT u.id, u.username, u.email, u.avatar_url, u.status, u.created_at,
            (u.google_sub IS NOT NULL) AS google,
            (SELECT count(*)::int FROM projects p WHERE p.user_id = u.id AND p.deleted_at IS NULL) AS project_count,
            (SELECT max(p.updated_at) FROM projects p WHERE p.user_id = u.id) AS last_activity
       FROM users u ${W}
      ORDER BY ${order}, u.id DESC
      LIMIT $${vals.length - 1} OFFSET $${vals.length}`,
    vals
  );
  res.json({ items: rows.rows, total: total.rows[0].n, page, per });
});

router.put('/:id/status', async (req, res) => {
  const status = req.body && req.body.status;
  if (!['active', 'suspended'].includes(status)) return res.status(400).json({ error: 'Status tidak valid.' });

  const r = await pool.query(
    'UPDATE users SET status = $1, updated_at = now() WHERE id = $2 RETURNING id, username, email, status',
    [status, req.params.id]
  );
  if (!r.rows[0]) return res.status(404).json({ error: 'Pengguna tidak ditemukan' });

  await logFrom(req, status === 'suspended'
    ? { action: 'Tangguhkan Pengguna', category: 'pengguna', target: r.rows[0].email, detail: 'Akun tidak bisa masuk sampai diaktifkan kembali', level: 'peringatan' }
    : { action: 'Aktifkan Pengguna', category: 'pengguna', target: r.rows[0].email, detail: 'Penangguhan akun dicabut' });
  res.json(r.rows[0]);
});

module.exports = router;
