const router = require('express').Router();
const pool = require('../db');
const { likePattern, intParam } = require('../utils/adminInput');

const CATEGORIES = ['auth', 'template', 'komponen', 'sampah', 'pengguna', 'pengaturan'];
const LEVELS = ['info', 'sukses', 'peringatan', 'kritis'];

router.get('/summary', async (req, res) => {
  const r = await pool.query(
    `SELECT
       count(*) FILTER (WHERE created_at >= date_trunc('day', now()))::int AS today,
       count(*) FILTER (WHERE created_at >= date_trunc('day', now()) - interval '1 day'
                          AND created_at <  date_trunc('day', now()))::int AS yesterday,
       count(*) FILTER (WHERE level = 'kritis' AND created_at >= now() - interval '24 hours')::int AS critical,
       count(DISTINCT admin_id) FILTER (WHERE action = 'Login Berhasil' AND created_at >= now() - interval '8 hours')::int AS active_admins
     FROM admin_activity`
  );
  res.json(r.rows[0]);
});

router.get('/', async (req, res) => {
  const q = String(req.query.q ?? '').trim().slice(0, 100);
  const category = CATEGORIES.includes(req.query.category) ? req.query.category : null;
  const level = LEVELS.includes(req.query.level) ? req.query.level : null;
  const days = req.query.days === 'all' ? null : intParam(req.query.days, 7, 1, 365);
  const page = intParam(req.query.page, 1, 1, 100000);
  const per = intParam(req.query.per, 5, 1, 1000);

  const where = [];
  const vals = [];
  if (q) {
    vals.push(likePattern(q));
    where.push(`(admin_name ILIKE $${vals.length} OR action ILIKE $${vals.length} OR target ILIKE $${vals.length})`);
  }
  if (category) { vals.push(category); where.push(`category = $${vals.length}`); }
  if (level) { vals.push(level); where.push(`level = $${vals.length}`); }
  if (days) { vals.push(days); where.push(`created_at >= now() - ($${vals.length} || ' days')::interval`); }
  const W = where.length ? 'WHERE ' + where.join(' AND ') : '';

  const total = await pool.query(`SELECT count(*)::int AS n FROM admin_activity ${W}`, vals);
  vals.push(per, (page - 1) * per);
  const rows = await pool.query(
    `SELECT id, admin_id, admin_name, action, category, target, detail, level, created_at
       FROM admin_activity ${W}
      ORDER BY created_at DESC, id DESC
      LIMIT $${vals.length - 1} OFFSET $${vals.length}`,
    vals
  );
  res.json({ items: rows.rows, total: total.rows[0].n, page, per });
});

module.exports = router;
