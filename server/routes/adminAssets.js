const router = require('express').Router();
const pool = require('../db');
const { logFrom } = require('../utils/activity');
const { UUID_RE, AssetError, parseFiles, insertAssets, cleanFileName, cleanCredit, CATEGORIES } = require('../utils/assets');
const { assetReferences, referenceMessage } = require('../utils/trash');

const KINDS = ['image', 'font', 'script', 'style', 'file'];
const META = `a.id, a.name, a.kind, a.category, a.mime, a.size, a.width, a.height, a.template_id, t.name AS template_name, a.credit, a.created_at,
  a.is_public, COALESCE(t.is_published, false) AS template_published, COALESCE(a.is_public, t.is_published, false) AS visible`;

router.param('id', (req, res, next, id) => {
  if (!UUID_RE.test(id)) return res.status(400).json({ error: 'ID aset tidak valid' });
  next();
});

// Pustaka untuk tab Aset di editor
router.get('/library', require('./assets').libraryList(false));
const BULK_MAX = 500;

// Penyaring daftar (sama dengan GET /): jenis, kata kunci, template
function filtersFrom(query) {
  const kind = KINDS.includes(query.kind) ? query.kind : null;
  const q = String(query.q ?? '').trim().slice(0, 100);
  const tpl = String(query.template ?? '');
  const where = ['a.deleted_at IS NULL', "a.kind NOT IN ('script','style')"];
  const vals = [];
  if (kind) { vals.push(kind); where.push(`a.kind = $${vals.length}`); }
  const category = CATEGORIES.includes(query.category) ? query.category : null;
  if (category) { vals.push(category); where.push(`a.category = $${vals.length}`); }
  if (q) { vals.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`); where.push(`a.name ILIKE $${vals.length}`); }
  if (tpl === 'none') where.push('a.template_id IS NULL');
  else if (/^\d+$/.test(tpl)) { vals.push(Number(tpl)); where.push(`a.template_id = $${vals.length}`); }
  return { where: where.join(' AND '), vals };
}

router.get('/ids', async (req, res) => {
  const { where, vals } = filtersFrom(req.query);
  const [ids, total] = await Promise.all([
    pool.query(`SELECT a.id FROM template_assets a WHERE ${where} ORDER BY a.created_at DESC, a.name LIMIT ${BULK_MAX}`, vals),
    pool.query(`SELECT count(*)::int AS n FROM template_assets a WHERE ${where}`, vals),
  ]);
  const n = total.rows[0].n;
  res.json({ ids: ids.rows.map((r) => r.id), total: n, limit: BULK_MAX, truncated: n > BULK_MAX });
});

// Pindahkan banyak aset ke Sampah. Aset yang masih dipakai dilewati
router.post('/bulk-trash', async (req, res) => {
  const raw = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const ids = [...new Set(raw.filter((x) => typeof x === 'string' && UUID_RE.test(x)))];
  if (ids.length === 0) return res.status(400).json({ error: 'Tidak ada aset yang dipilih.' });
  if (ids.length > BULK_MAX) return res.status(400).json({ error: `Maksimal ${BULK_MAX} aset sekali pindah.` });

  const found = await pool.query('SELECT id, name FROM template_assets WHERE id = ANY($1::uuid[]) AND deleted_at IS NULL', [ids]);

  const movable = [];
  const blocked = [];
  for (let i = 0; i < found.rows.length; i += 20) {
    const chunk = found.rows.slice(i, i + 20);
    const msgs = await Promise.all(chunk.map(async (a) => referenceMessage(await assetReferences(pool, a.id))));
    chunk.forEach((a, j) => (msgs[j] ? blocked.push({ id: a.id, name: a.name, message: msgs[j] }) : movable.push(a)));
  }

  if (movable.length) {
    await pool.query(
      'UPDATE template_assets SET deleted_at = NOW(), deleted_by = $2 WHERE id = ANY($1::uuid[]) AND deleted_at IS NULL',
      [movable.map((a) => a.id), req.user.id]
    );
    await logFrom(req, {
      action: 'Pindahkan Aset ke Sampah', category: 'komponen',
      target: movable.length === 1 ? movable[0].name : `${movable.length} aset`,
      detail: blocked.length ? `${blocked.length} aset dilewati karena masih dipakai` : undefined,
      level: 'peringatan',
    });
  }
  res.json({ moved: movable.length, blocked });
});


router.get('/', async (req, res) => {
  const per = Math.min(Math.max(parseInt(req.query.per, 10) || 24, 1), 60);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const kind = KINDS.includes(req.query.kind) ? req.query.kind : null;
  const category = CATEGORIES.includes(req.query.category) ? req.query.category : null;
  const q = String(req.query.q ?? '').trim().slice(0, 100);
  const tpl = String(req.query.template ?? '');

  const base = ['a.deleted_at IS NULL', "a.kind NOT IN ('script','style')"];
  const vals = [];
  if (q) { vals.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`); base.push(`a.name ILIKE $${vals.length}`); }
  if (tpl === 'none') base.push('a.template_id IS NULL');
  else if (/^\d+$/.test(tpl)) { vals.push(Number(tpl)); base.push(`a.template_id = $${vals.length}`); }
  const where = (extra) => {
    const parts = [...base, ...(extra ? [extra] : [])];
    return parts.length ? 'WHERE ' + parts.join(' AND ') : '';
  };

  const extra = [];
  const extraVals = [];
  if (kind)     { extraVals.push(kind);     extra.push(`a.kind = $${vals.length + extraVals.length}`); }
  if (category) { extraVals.push(category); extra.push(`a.category = $${vals.length + extraVals.length}`); }
  const listWhere = where(extra.join(' AND '));
  const listVals = [...vals, ...extraVals];

  const [items, total, counts, catCounts, templates] = await Promise.all([
    pool.query(
      `SELECT ${META} FROM template_assets a LEFT JOIN website_templates t ON t.id = a.template_id
       ${listWhere}
       ORDER BY a.created_at DESC, a.name LIMIT ${per} OFFSET ${(page - 1) * per}`,
      listVals
    ),
    pool.query(`SELECT count(*)::int AS n FROM template_assets a ${listWhere}`, listVals),
    pool.query(`SELECT a.kind, count(*)::int AS n, COALESCE(sum(a.size), 0)::bigint AS bytes FROM template_assets a ${where()} GROUP BY a.kind`, vals),
    pool.query(`SELECT a.category, count(*)::int AS n FROM template_assets a ${where('a.category IS NOT NULL')} GROUP BY a.category`, vals),
    pool.query(
      `SELECT t.id, t.name, count(a.id)::int AS n FROM website_templates t JOIN template_assets a ON a.template_id = t.id AND a.deleted_at IS NULL WHERE t.deleted_at IS NULL GROUP BY t.id, t.name ORDER BY t.name`
    ),
  ]);

  const byKind = {};
  let all = 0;
  let bytes = 0;
  for (const c of counts.rows) { byKind[c.kind] = c.n; all += c.n; bytes += Number(c.bytes); }
  for (const c of catCounts.rows) byKind[c.category] = c.n;
  res.json({ items: items.rows, total: total.rows[0].n, page, per, counts: { all, bytes, ...byKind }, templates: templates.rows });
});

// Unggah aset langsung (tanpa template). Isi berkas dikirim sebagai base64.
router.post('/', async (req, res) => {
  const body = req.body || {};
  const credit = cleanCredit(body.credit);
  if (!credit.ok) return res.status(400).json({ error: 'Sumber atau lisensi maksimal 500 karakter.' });

  if (body.is_public !== undefined && body.is_public !== null && typeof body.is_public !== 'boolean') {
    return res.status(400).json({ error: 'Pengaturan tampil tidak valid.' });
  }
  const isPublic = body.is_public === undefined ? null : body.is_public;

  let templateId = null;
  if (body.template_id !== undefined && body.template_id !== null) {
    if (!Number.isInteger(body.template_id)) return res.status(400).json({ error: 'Template tidak valid.' });
    const t = await pool.query('SELECT 1 FROM website_templates WHERE id = $1 AND deleted_at IS NULL', [body.template_id]);
    if (!t.rows[0]) return res.status(400).json({ error: 'Template tidak ditemukan.' });
    templateId = body.template_id;
  }

  let files;
  try {
    files = parseFiles(body.files, { needKey: false });
  } catch (e) {
    if (e instanceof AssetError) return res.status(400).json({ error: e.message });
    throw e;
  }
  const cat = CATEGORIES.includes(body.category) ? body.category : null;
  files.forEach((f) => { f.category = cat; });
  if (files.length === 0) return res.status(400).json({ error: 'Pilih minimal satu berkas.' });
  if (files.length > 20) return res.status(400).json({ error: 'Maksimal 20 berkas per unggahan.' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await insertAssets(client, files, { templateId, credit: credit.value, adminId: req.user.id, isPublic });
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }

  const r = await pool.query(
    `SELECT ${META} FROM template_assets a LEFT JOIN website_templates t ON t.id = a.template_id WHERE a.id = ANY($1::uuid[])`,
    [files.map((f) => f.id)]
  );
  await logFrom(req, { action: 'Unggah Aset', category: 'komponen', target: files.length === 1 ? files[0].name : `${files.length} berkas`, detail: `${files.length} aset ditambahkan`, level: 'info' });
  res.status(201).json(r.rows);
});

router.patch('/:id', async (req, res) => {
  const body = req.body || {};
  const sets = [];
  const vals = [];
  if (body.name !== undefined) {
    if (typeof body.name !== 'string' || !body.name.trim()) return res.status(400).json({ error: 'Nama aset wajib diisi.' });
    vals.push(cleanFileName(body.name));
    sets.push(`name = $${vals.length}`);
  }
  if (body.credit !== undefined) {
    const c = cleanCredit(body.credit);
    if (!c.ok) return res.status(400).json({ error: 'Sumber atau lisensi maksimal 500 karakter.' });
    vals.push(c.value);
    sets.push(`credit = $${vals.length}`);
  }
  if (body.is_public !== undefined) {
    if (body.is_public !== null && typeof body.is_public !== 'boolean') return res.status(400).json({ error: 'Pengaturan tampil tidak valid.' });
    vals.push(body.is_public);
    sets.push(`is_public = $${vals.length}`);
  }
  if (body.category !== undefined) {
  if (!CATEGORIES.includes(body.category)) return res.status(400).json({ error: 'Kategori tidak valid.' });
  vals.push(body.category);
  sets.push(`category = CASE WHEN kind = 'image' THEN $${vals.length} ELSE category END`);
  }
  if (sets.length === 0) return res.status(400).json({ error: 'Tidak ada perubahan.' });

  vals.push(req.params.id);
  const u = await pool.query(`UPDATE template_assets SET ${sets.join(', ')} WHERE id = $${vals.length} AND deleted_at IS NULL RETURNING id`, vals);
  if (!u.rows[0]) return res.status(404).json({ error: 'Aset tidak ditemukan' });
  const r = await pool.query(`SELECT ${META} FROM template_assets a LEFT JOIN website_templates t ON t.id = a.template_id WHERE a.id = $1`, [req.params.id]);
  const shown = body.is_public === undefined ? '' : body.is_public === true ? ', ditampilkan ke pengguna' : body.is_public === false ? ', disembunyikan dari pengguna' : ', mengikuti status template';
  await logFrom(req, { action: 'Ubah Aset', category: 'komponen', target: r.rows[0].name, detail: shown.replace(/^, /, '') || undefined, level: 'info' });
  res.json(r.rows[0]);
});

router.delete('/:id', async (req, res) => {
  const a = await pool.query('SELECT name FROM template_assets WHERE id = $1 AND deleted_at IS NULL', [req.params.id]);
  if (!a.rows[0]) return res.status(404).json({ error: 'Aset tidak ditemukan' });

  const msg = referenceMessage(await assetReferences(pool, req.params.id));
  if (msg) return res.status(409).json({ error: msg });

  await pool.query('UPDATE template_assets SET deleted_at = NOW(), deleted_by = $2 WHERE id = $1', [req.params.id, req.user.id]);
  await logFrom(req, { action: 'Pindahkan Aset ke Sampah', category: 'komponen', target: a.rows[0].name, level: 'peringatan' });
  res.status(204).end();
});

module.exports = router;
