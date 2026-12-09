const router = require('express').Router();
const pool = require('../db');

// Angka ringkasan untuk Beranda admin. new30 = jumlah yang ditambahkan 30 hari terakhir.
router.get('/', async (req, res) => {
  const [users, comps, tpls, act] = await Promise.all([
    pool.query(`SELECT count(*)::int AS total, count(*) FILTER (WHERE created_at >= now() - interval '30 days')::int AS new30 FROM users`),
    pool.query(`SELECT count(*)::int AS total, count(*) FILTER (WHERE created_at >= now() - interval '30 days')::int AS new30 FROM component_templates WHERE deleted_at IS NULL`),
    pool.query(`SELECT count(*)::int AS total, count(*) FILTER (WHERE created_at >= now() - interval '30 days')::int AS new30,
                       count(*) FILTER (WHERE is_published)::int AS published FROM website_templates WHERE deleted_at IS NULL`),
    pool.query(`SELECT count(*) FILTER (WHERE created_at >= date_trunc('day', now()))::int AS today,
                       count(*) FILTER (WHERE created_at >= date_trunc('day', now()) - interval '1 day'
                                          AND created_at <  date_trunc('day', now()))::int AS yesterday
                  FROM admin_activity`),
  ]);
  res.json({ users: users.rows[0], components: comps.rows[0], templates: tpls.rows[0], activity: act.rows[0] });
});

module.exports = router;
