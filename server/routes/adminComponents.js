const router = require('express').Router();
const pool = require('../db');
const { validateTree, BLANK_TREE } = require('../utils/treeValidation');
const { logFrom } = require('../utils/activity');
const { cleanName, cleanDescription } = require('../utils/adminInput');

const { COMPONENT_TYPES: TYPES } = require('../utils/componentTypes');
const STATUSES = ['draft', 'live'];
const COLUMNS = 'id, name, type, description, status, structure, created_at, updated_at';

router.param('id', (req, res, next, id) => {
  if (!/^\d{1,9}$/.test(id) || Number(id) < 1) return res.status(400).json({ error: 'ID komponen tidak valid' });
  next();
});

router.get('/', async (req, res) => {
  const r = await pool.query(`SELECT ${COLUMNS} FROM component_templates WHERE deleted_at IS NULL ORDER BY updated_at DESC`);
  res.json(r.rows);
});

router.post('/', async (req, res) => {
  const b = req.body || {};
  const name = cleanName(b.name);
  if (!name) return res.status(400).json({ error: 'Nama komponen wajib diisi (maksimal 100 karakter).' });
  const type = b.type === undefined ? 'Lainnya' : b.type;
  if (!TYPES.includes(type)) return res.status(400).json({ error: 'Kategori tidak valid.' });
  const status = b.status === undefined ? 'draft' : b.status;
  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Status tidak valid.' });
  const desc = cleanDescription(b.description);
  if (!desc.ok) return res.status(400).json({ error: 'Deskripsi maksimal 300 karakter.' });
  const structure = b.structure === undefined ? BLANK_TREE() : b.structure;
  const err = validateTree(structure);
  if (err) return res.status(400).json({ error: err });

  const r = await pool.query(
    `INSERT INTO component_templates (name, type, description, status, structure, created_by)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6) RETURNING ${COLUMNS}`,
    [name, type, desc.value, status, JSON.stringify(structure), req.user.id]
  );
  await logFrom(req, { action: 'Tambah Komponen', category: 'komponen', target: name, detail: `Kategori ${type}, status ${status}` });
  res.status(201).json(r.rows[0]);
});

router.put('/:id', async (req, res) => {
  const b = req.body || {};
  const sets = [];
  const vals = [];
  const add = (col, val, cast = '') => { vals.push(val); sets.push(`${col} = $${vals.length}${cast}`); };

  if (b.name !== undefined) {
    const name = cleanName(b.name);
    if (!name) return res.status(400).json({ error: 'Nama komponen wajib diisi (maksimal 100 karakter).' });
    add('name', name);
  }
  if (b.type !== undefined) {
    if (!TYPES.includes(b.type)) return res.status(400).json({ error: 'Kategori tidak valid.' });
    add('type', b.type);
  }
  if (b.status !== undefined) {
    if (!STATUSES.includes(b.status)) return res.status(400).json({ error: 'Status tidak valid.' });
    add('status', b.status);
  }
  if (b.description !== undefined) {
    const d = cleanDescription(b.description);
    if (!d.ok) return res.status(400).json({ error: 'Deskripsi maksimal 300 karakter.' });
    add('description', d.value);
  }
  if (b.structure !== undefined) {
    const err = validateTree(b.structure);
    if (err) return res.status(400).json({ error: err });
    add('structure', JSON.stringify(b.structure), '::jsonb');
  }
  if (sets.length === 0) return res.status(400).json({ error: 'Tidak ada perubahan yang dikirim.' });

  vals.push(req.params.id);
  const r = await pool.query(
    `UPDATE component_templates SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${vals.length} AND deleted_at IS NULL RETURNING ${COLUMNS}`,
    vals
  );
  if (!r.rows[0]) return res.status(404).json({ error: 'Komponen tidak ditemukan' });
  await logFrom(req, {
    action: b.status !== undefined ? 'Ubah Status Komponen' : 'Edit Komponen', category: 'komponen',
    target: r.rows[0].name, detail: b.status !== undefined ? `Status menjadi ${r.rows[0].status}` : 'Info komponen diperbarui',
  });
  res.json(r.rows[0]);
});

// Menghapus = memindahkan ke Sampah. Komponen yang tayang ikut ditarik, dan saat dipulihkan kembali sebagai draf.
router.delete('/:id', async (req, res) => {
  const r = await pool.query(
    `UPDATE component_templates c SET deleted_at = NOW(), deleted_by = $2, status = 'draft'
       FROM (SELECT id, status FROM component_templates WHERE id = $1 AND deleted_at IS NULL) o
      WHERE c.id = o.id RETURNING c.name, o.status AS was_status`,
    [req.params.id, req.user.id]
  );
  if (r.rows[0]) {
    await logFrom(req, {
      action: 'Pindahkan Komponen ke Sampah', category: 'komponen', target: r.rows[0].name, level: 'peringatan',
      detail: `Komponen berstatus ${r.rows[0].was_status} dipindahkan ke Sampah`,
    });
  }
  res.status(204).end();
});

module.exports = router;
module.exports.TYPES = TYPES;
