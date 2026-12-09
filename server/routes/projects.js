const router = require('express').Router();
const pool = require('../db');
const auth = require('../middleware/auth');
const { cleanProjectName, isComponentTree } = require('../utils/validators');
const { validateFonts } = require('../utils/treeValidation');

router.use(auth);

router.param('id', (req, res, next, id) => {
  if (!/^\d{1,9}$/.test(id) || Number(id) < 1) {
    return res.status(400).json({ error: 'ID project tidak valid' });
  }
  next();
});

async function fontsAllowed(fonts, userId, existing = []) {
  const known = new Set(existing.filter((f) => f && f.assetId).map((f) => f.assetId));
  const ids = [...new Set(
    fonts.filter((f) => f.source === 'upload' && !known.has(f.assetId)).map((f) => f.assetId)
  )];
  if (ids.length === 0) return true;
  const r = await pool.query(
    `SELECT id FROM (
        SELECT a.id
          FROM template_assets a LEFT JOIN website_templates t ON t.id = a.template_id
         WHERE a.id = ANY($1::uuid[]) AND a.kind = 'font' AND a.deleted_at IS NULL
           AND COALESCE(a.is_public, t.is_published, false)
          UNION
          SELECT (j->>'assetId')::uuid
              FROM website_templates wt, jsonb_array_elements(wt.fonts) j
            WHERE wt.is_published AND wt.deleted_at IS NULL AND j->>'source' = 'upload'
              AND (j->>'assetId')::uuid = ANY($1::uuid[])
        UNION
        SELECT f.id FROM user_fonts f
         WHERE f.id = ANY($1::uuid[]) AND f.user_id = $2 AND f.deleted_at IS NULL
     ) x`,
    [ids, userId]
  );
  return r.rows.length === ids.length;
}

async function parseFonts(raw, userId, existing = []) {
  if (raw === undefined) return { fonts: undefined };
  if (!Array.isArray(raw)) return { error: 'Daftar font tidak valid.' };
  const e = validateFonts(raw);
  if (e) return { error: e };
  if (!(await fontsAllowed(raw, userId, existing))) return { error: 'Font tidak ditemukan atau tidak boleh dipakai.' };
  return { fonts: raw };
}

// ---------------------------------------------------------------------------

router.get('/', async (req, res) => {
  const r = await pool.query(
    `SELECT p.id, p.project_name, p.version_number, p.created_at, p.updated_at,
            t.category, pg_column_size(p.component_tree) AS size_bytes
       FROM projects p
       LEFT JOIN website_templates t ON t.id = p.website_template_id
      WHERE p.user_id = $1 AND p.deleted_at IS NULL
      ORDER BY p.updated_at DESC`,
    [req.user.id]
  );
  res.json(r.rows);
});

const RETENTION_DAYS = 30;

const purgeExpired = (userId) =>
  pool.query(
    `DELETE FROM projects WHERE user_id = $1 AND deleted_at IS NOT NULL
        AND deleted_at < NOW() - INTERVAL '${RETENTION_DAYS} days'`,
    [userId]
  );

router.get('/trash', async (req, res) => {
  await purgeExpired(req.user.id);
  const r = await pool.query(
    `SELECT id, project_name, deleted_at, pg_column_size(component_tree) AS size_bytes,
            GREATEST(0, CEIL(EXTRACT(EPOCH FROM (deleted_at + INTERVAL '${RETENTION_DAYS} days' - NOW())) / 86400))::int AS days_left
       FROM projects
      WHERE user_id = $1 AND deleted_at IS NOT NULL
      ORDER BY deleted_at DESC`,
    [req.user.id]
  );
  res.json(r.rows);
});

router.post('/trash/restore-all', async (req, res) => {
  await pool.query(
    'UPDATE projects SET deleted_at = NULL, deleted_by = NULL WHERE user_id = $1 AND deleted_at IS NOT NULL',
    [req.user.id]
  );
  res.status(204).end();
});

router.delete('/trash', async (req, res) => {
  await pool.query('DELETE FROM projects WHERE user_id = $1 AND deleted_at IS NOT NULL', [req.user.id]);
  res.status(204).end();
});

router.get('/previews', async (req, res) => {
  const ids = [...new Set(String(req.query.ids ?? '').split(',').filter((s) => /^\d{1,9}$/.test(s)).map(Number))].slice(0, 24);
  if (ids.length === 0) return res.json({});
  const r = await pool.query('SELECT id, component_tree FROM projects WHERE user_id = $1 AND id = ANY($2::int[])', [req.user.id, ids]);
  res.set('Cache-Control', 'private, max-age=60');
  res.json(Object.fromEntries(r.rows.map((x) => [x.id, x.component_tree])));
});

router.get('/:id', async (req, res) => {
  const r = await pool.query(
    'SELECT * FROM projects WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL',
    [req.params.id, req.user.id]
  );
  if (!r.rows[0]) return res.status(404).json({ error: 'Tidak ditemukan' });
  res.json(r.rows[0]);
});

router.post('/', async (req, res) => {
  const body = req.body || {};

  let name = 'Tanpa judul';
  if (body.project_name !== undefined) {
    name = cleanProjectName(body.project_name);
    if (!name) return res.status(400).json({ error: 'Nama project wajib diisi (maksimal 100 karakter).' });
  }

  const tpl = body.website_template_id ?? null;
  if (tpl !== null && !Number.isInteger(tpl)) {
    return res.status(400).json({ error: 'Template tidak valid.' });
  }

  const pf = await parseFonts(body.fonts, req.user.id); // baru
  if (pf.error) return res.status(400).json({ error: pf.error }); // baru
  let fonts = pf.fonts ?? []; // baru

  let tree = {};
  if (body.component_tree !== undefined) {
    if (!isComponentTree(body.component_tree)) {
      return res.status(400).json({ error: 'Data desain tidak valid.' });
    }
    tree = body.component_tree;
  } else if (tpl !== null) {
    const t = await pool.query(
      'SELECT structure, fonts FROM website_templates WHERE id = $1 AND is_published = true AND deleted_at IS NULL', // diubah: + fonts
      [tpl]
    );
    if (!t.rows[0]) return res.status(400).json({ error: 'Template tidak ditemukan.' });
    tree = t.rows[0].structure;
    if (pf.fonts === undefined) fonts = t.rows[0].fonts ?? [];
  }

  const r = await pool.query(
    `INSERT INTO projects (user_id, project_name, component_tree, website_template_id, fonts)
     VALUES ($1, $2, $3, $4, $5::jsonb) RETURNING *`,
    [req.user.id, name, JSON.stringify(tree), tpl, JSON.stringify(fonts)]
  );
  res.status(201).json(r.rows[0]);
});

router.put('/:id', async (req, res) => {
  const body = req.body || {};

  if (body.project_name === undefined && body.component_tree === undefined && body.fonts === undefined) {
    return res.status(400).json({ error: 'Tidak ada perubahan yang dikirim.' });
  }

  let name = null;
  const raw = body.project_name;
  if (raw !== undefined && !(typeof raw === 'string' && raw.trim() === '')) {
    name = cleanProjectName(raw);
    if (!name) return res.status(400).json({ error: 'Nama project terlalu panjang (maksimal 100 karakter).' });
  }

  let tree = null;
  if (body.component_tree !== undefined) {
    if (!isComponentTree(body.component_tree)) {
      return res.status(400).json({ error: 'Data desain tidak valid.' });
    }
    tree = JSON.stringify(body.component_tree);
  }

  let existing = [];                                                            
  if (body.fonts !== undefined) {                                               
    const cur = await pool.query(
      'SELECT fonts FROM projects WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL',
      [req.params.id, req.user.id]
    );
    if (!cur.rows[0]) return res.status(404).json({ error: 'Tidak ditemukan' });
    existing = cur.rows[0].fonts ?? [];
  }
  const pf = await parseFonts(body.fonts, req.user.id, existing);               
  if (pf.error) return res.status(400).json({ error: pf.error });
  const fonts = pf.fonts === undefined ? null : JSON.stringify(pf.fonts);

  const r = await pool.query(
    `UPDATE projects
        SET project_name   = COALESCE($1, project_name),
            component_tree = COALESCE($2::jsonb, component_tree),
            fonts          = COALESCE($3::jsonb, fonts),
            updated_at     = NOW()
      WHERE id = $4 AND user_id = $5 AND deleted_at IS NULL
  RETURNING *`,
    [name, tree, fonts, req.params.id, req.user.id]
  );
  if (!r.rows[0]) return res.status(404).json({ error: 'Tidak ditemukan' });
  res.json(r.rows[0]);
});

router.delete('/:id', async (req, res) => {
  await pool.query(
    'UPDATE projects SET deleted_at = NOW(), deleted_by = $2 WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL',
    [req.params.id, req.user.id]
  );
  res.status(204).end();
});

router.post('/:id/restore', async (req, res) => {
  const r = await pool.query(
    'UPDATE projects SET deleted_at = NULL, deleted_by = NULL WHERE id = $1 AND user_id = $2 AND deleted_at IS NOT NULL RETURNING id',
    [req.params.id, req.user.id]
  );
  if (!r.rows[0]) return res.status(404).json({ error: 'Tidak ditemukan di sampah' });
  res.status(204).end();
});

router.delete('/:id/permanent', async (req, res) => {
  const r = await pool.query(
    'DELETE FROM projects WHERE id = $1 AND user_id = $2 AND deleted_at IS NOT NULL RETURNING id',
    [req.params.id, req.user.id]
  );
  if (!r.rows[0]) return res.status(404).json({ error: 'Tidak ditemukan di sampah' });
  res.status(204).end();
});

module.exports = router;