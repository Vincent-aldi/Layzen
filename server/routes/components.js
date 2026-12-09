const router = require('express').Router();
const pool = require('../db');
const auth = require('../middleware/auth');

router.use(auth);
router.get('/', async (req, res) => {
  const r = await pool.query(
    `SELECT id, name, type, description, structure
       FROM component_templates
      WHERE status = 'live' AND deleted_at IS NULL
      ORDER BY type NULLS LAST, name
      LIMIT 300`
  );
  res.json(r.rows);
});

module.exports = router;
