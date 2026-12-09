const router = require('express').Router();
const pool = require('../db');
const { logFrom } = require('../utils/activity');
const { RETENTION_DAYS, TABLES, LABEL, validId, assetReferences, referenceMessage } = require('../utils/trash');

// Diakses setelah auth.admin (lihat routes/admin.js)

const KINDS = Object.keys(TABLES);
const norm = (v) => (typeof v === 'string' ? v.trim() : '');

// Daftar isi Sampah (gabungan template, komponen, aset), terbaru dihapus di atas
router.get('/', async (req, res) => {
  const per = Math.min(Math.max(parseInt(req.query.per, 10) || 24, 1), 48);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const kind = KINDS.includes(req.query.kind) ? req.query.kind : null;
  const q = norm(req.query.q).slice(0, 100);

  // Parameter filter dulu ($1 bila ada pencarian). Masa simpan hanya dipakai query daftar, sebagai parameter terakhir.
  const vals = [];
  let nameFilter = '';
  if (q) { vals.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`); nameFilter = ` AND x.name ILIKE $${vals.length}`; }

  const parts = {
    template: `SELECT 'template'::text AS kind, x.id::text AS id, x.name, x.category AS sub, x.deleted_at, ad.username AS deleted_by_name,
                      jsonb_build_object('source_type', x.source_type) AS info
                 FROM website_templates x LEFT JOIN admin ad ON ad.id = x.deleted_by WHERE x.deleted_at IS NOT NULL${nameFilter}`,
    component: `SELECT 'component'::text AS kind, x.id::text AS id, x.name, x.type AS sub, x.deleted_at, ad.username AS deleted_by_name,
                       '{}'::jsonb AS info
                  FROM component_templates x LEFT JOIN admin ad ON ad.id = x.deleted_by WHERE x.deleted_at IS NOT NULL${nameFilter}`,
    asset: `SELECT 'asset'::text AS kind, x.id::text AS id, x.name, x.kind AS sub, x.deleted_at, ad.username AS deleted_by_name,
                   jsonb_build_object('mime', x.mime, 'size', x.size, 'width', x.width, 'height', x.height) AS info
              FROM template_assets x LEFT JOIN admin ad ON ad.id = x.deleted_by WHERE x.deleted_at IS NOT NULL${nameFilter}`,
  };
  const chosen = (kind ? [kind] : KINDS).map((k) => parts[k]).join(' UNION ALL ');

  const [items, total, counts] = await Promise.all([
    pool.query(
      `SELECT u.*, GREATEST(0, CEIL(EXTRACT(EPOCH FROM (u.deleted_at + make_interval(days => $${vals.length + 1}) - NOW())) / 86400))::int AS days_left
         FROM (${chosen}) u ORDER BY u.deleted_at DESC, u.name LIMIT ${per} OFFSET ${(page - 1) * per}`,
      [...vals, RETENTION_DAYS]
    ),
    pool.query(`SELECT count(*)::int AS n FROM (${chosen}) u`, vals),
    pool.query(`SELECT kind, count(*)::int AS n FROM (${KINDS.map((k) => parts[k]).join(' UNION ALL ')}) u GROUP BY kind`, vals),
  ]);

  // Pratinjau hanya dibutuhkan untuk template dan komponen
  const rows = items.rows;
  for (const k of ['template', 'component']) {
    const ids = rows.filter((r) => r.kind === k).map((r) => Number(r.id));
    if (!ids.length) continue;
    const s = await pool.query(`SELECT id, structure FROM ${TABLES[k]} WHERE id = ANY($1::int[])`, [ids]);
    const byId = new Map(s.rows.map((r) => [String(r.id), r.structure]));
    rows.filter((r) => r.kind === k).forEach((r) => { r.structure = byId.get(r.id); });
  }

  const c = { all: 0, template: 0, component: 0, asset: 0 };
  for (const row of counts.rows) { c[row.kind] = row.n; c.all += row.n; }
  res.json({ items: rows, total: total.rows[0].n, page, per, counts: c, retention_days: RETENTION_DAYS });
});

// Pulihkan satu item. Template dan komponen kembali sebagai DRAF (status terbit/tayang dilepas saat dihapus).
router.post('/restore', async (req, res) => {
  const { kind, id } = req.body || {};
  if (!KINDS.includes(kind) || !validId(kind, id)) return res.status(400).json({ error: 'Item tidak valid.' });
  const r = await pool.query(
    `UPDATE ${TABLES[kind]} SET deleted_at = NULL, deleted_by = NULL WHERE id = $1 AND deleted_at IS NOT NULL RETURNING name`,
    [id]
  );
  if (!r.rows[0]) return res.status(404).json({ error: 'Item tidak ditemukan di Sampah.' });
  await logFrom(req, {
    action: `Pulihkan ${LABEL[kind]}`, category: 'sampah', target: r.rows[0].name, level: 'info',
    detail: kind === 'asset' ? 'Dikembalikan dari Sampah' : 'Dikembalikan dari Sampah sebagai draf',
  });
  res.json({ kind, id: String(id), name: r.rows[0].name });
});

// Hapus permanen satu item. Aset yang masih dirujuk tidak bisa dihapus.
router.delete('/:kind/:id', async (req, res) => {
  const { kind, id } = req.params;
  if (!KINDS.includes(kind) || !validId(kind, id)) return res.status(400).json({ error: 'Item tidak valid.' });
  const cur = await pool.query(`SELECT name FROM ${TABLES[kind]} WHERE id = $1 AND deleted_at IS NOT NULL`, [id]);
  if (!cur.rows[0]) return res.status(404).json({ error: 'Item tidak ditemukan di Sampah.' });
  if (kind === 'asset') {
    const msg = referenceMessage(await assetReferences(pool, id));
    if (msg) return res.status(409).json({ error: msg });
  }
  await pool.query(`DELETE FROM ${TABLES[kind]} WHERE id = $1 AND deleted_at IS NOT NULL`, [id]);
  await logFrom(req, { action: `Hapus Permanen ${LABEL[kind]}`, category: 'sampah', target: cur.rows[0].name, level: 'peringatan', detail: 'Dihapus permanen dari Sampah' });
  res.status(204).end();
});

// Kosongkan Sampah (seluruhnya, atau satu jenis lewat ?kind=). Aset yang masih dirujuk dilewati.
router.delete('/', async (req, res) => {
  const kind = KINDS.includes(req.query.kind) ? req.query.kind : null;
  const want = (k) => !kind || kind === k;
  const out = { template: 0, component: 0, asset: 0, skipped: 0 };

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Komponen dan template dulu, agar aset yang hanya dirujuk keduanya ikut bebas dalam satu putaran
    if (want('component')) out.component = (await client.query('DELETE FROM component_templates WHERE deleted_at IS NOT NULL')).rowCount;
    if (want('template')) out.template = (await client.query('DELETE FROM website_templates WHERE deleted_at IS NOT NULL')).rowCount;
    if (want('asset')) {
      const assets = await client.query('SELECT id FROM template_assets WHERE deleted_at IS NOT NULL');
      for (const a of assets.rows) {
        if (referenceMessage(await assetReferences(client, a.id))) { out.skipped++; continue; }
        out.asset += (await client.query('DELETE FROM template_assets WHERE id = $1', [a.id])).rowCount;
      }
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }

  const total = out.template + out.component + out.asset;
  await logFrom(req, {
    action: 'Kosongkan Sampah', category: 'sampah', level: 'peringatan',
    target: kind ? LABEL[kind] : 'Semua jenis',
    detail: `${out.template} template, ${out.component} komponen, ${out.asset} aset dihapus permanen${out.skipped ? `, ${out.skipped} aset dilewati karena masih dipakai` : ''}`,
  });
  res.json({ deleted: total, ...out });
});

module.exports = router;
