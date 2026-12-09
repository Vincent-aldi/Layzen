const router = require('express').Router();
const pool = require('../db');
const auth = require('../middleware/auth');

router.get('/', auth, async (req, res) => {
  const r = await pool.query(
    `SELECT id, name, category, description, credit, structure, fonts, updated_at
       FROM website_templates
      WHERE is_published = true AND deleted_at IS NULL
      ORDER BY category NULLS LAST, name`
  );
  res.json(r.rows);
});

module.exports = router;