const router = require('express').Router();
const pool = require('../db');
const auth = require('../middleware/auth');
const { UUID_RE, AssetError, parseFiles } = require('../utils/assets');

const QUOTA = 100 * 1024 * 1024;
const KINDS = ['foto', 'vektor', 'ilustrasi'];
const FORMAT = { 'image/png': 'PNG', 'image/jpeg': 'JPG', 'image/webp': 'WEBP', 'image/gif': 'GIF', 'image/svg+xml': 'SVG' };
const FOLDER_DEFAULT = 'Hero & Banner';
const META = 'id, name, folder, kind, format, size, width, height, created_at';

const cleanFolder = (v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 100) : '') || null;

router.get('/', auth, async (req, res) => {
  const [items, folders, used] = await Promise.all([
    pool.query(`SELECT ${META} FROM user_assets WHERE user_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC`, [req.user.id]),
    pool.query('SELECT name FROM user_asset_folders WHERE user_id = $1 ORDER BY name', [req.user.id]),
    pool.query('SELECT COALESCE(sum(size), 0)::bigint AS n FROM user_assets WHERE user_id = $1 AND deleted_at IS NULL', [req.user.id]),
  ]);
  res.json({ items: items.rows, folders: folders.rows.map((f) => f.name), used: Number(used.rows[0].n), quota: QUOTA });
});

router.post('/', auth, async (req, res) => {
  const b = req.body || {};

  let file;
  try {
    [file] = parseFiles([{ name: b.name, data: b.data, width: b.width, height: b.height }], { needKey: false });
  } catch (e) {
    if (e instanceof AssetError) return res.status(400).json({ error: e.message });
    throw e;
  }
  if (!file) return res.status(400).json({ error: 'Berkas tidak ada.' });
  if (file.kind !== 'image') return res.status(415).json({ error: 'Hanya gambar yang didukung (PNG, JPG, WEBP, SVG, GIF).' });

  const format = FORMAT[file.mime];
  const kind = KINDS.includes(b.kind) ? b.kind : format === 'SVG' ? 'vektor' : 'foto';
  const folder = cleanFolder(b.folder) || FOLDER_DEFAULT;

  const used = await pool.query('SELECT COALESCE(sum(size), 0)::bigint AS n FROM user_assets WHERE user_id = $1 AND deleted_at IS NULL', [req.user.id]);
  if (Number(used.rows[0].n) + file.buf.length > QUOTA) return res.status(413).json({ error: 'Kapasitas penyimpanan penuh.' });

  const r = await pool.query(
    `INSERT INTO user_assets (id, user_id, name, folder, kind, format, mime, size, sha256, data, width, height)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING ${META}`,
    [file.id, req.user.id, file.name, folder, kind, format, file.mime, file.buf.length, file.sha256, file.buf, file.width, file.height]
  );
  res.status(201).json(r.rows[0]);
});

router.post('/folders', auth, async (req, res) => {
  const name = cleanFolder(req.body?.name);
  if (!name) return res.status(400).json({ error: 'Nama folder wajib diisi.' });
  const r = await pool.query('INSERT INTO user_asset_folders (user_id, name) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING name', [req.user.id, name]);
  if (!r.rows[0]) return res.status(409).json({ error: 'Nama folder sudah ada.' });
  res.status(201).json({ name });
});

router.post('/delete', auth, async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((x) => typeof x === 'string' && UUID_RE.test(x)).slice(0, 200) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Tidak ada aset yang dipilih.' });
  const r = await pool.query(
    'UPDATE user_assets SET deleted_at = NOW() WHERE user_id = $1 AND id = ANY($2::uuid[]) AND deleted_at IS NULL',
    [req.user.id, ids]
  );
  res.json({ deleted: r.rowCount });
});

router.get('/:id/file', async (req, res) => {
  if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Aset tidak ditemukan' });
  const m = await pool.query('SELECT name, mime, sha256 FROM user_assets WHERE id = $1 AND deleted_at IS NULL', [req.params.id]);
  const a = m.rows[0];
  if (!a) return res.status(404).json({ error: 'Aset tidak ditemukan' });
  const etag = `"${a.sha256}"`;
  res.set({
    ETag: etag,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    'Content-Type': a.mime,
    'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(a.name)}`,
  });
  if (req.headers['if-none-match'] === etag) return res.status(304).end();
  const r = await pool.query('SELECT data FROM user_assets WHERE id = $1 AND deleted_at IS NULL', [req.params.id]);
  if (!r.rows[0]) return res.status(404).json({ error: 'Aset tidak ditemukan' });
  res.send(r.rows[0].data);
});

const FONT_MAX = 2 * 1024 * 1024;
const FONT_LIMIT = 20;
const FONT_META = 'id, name, mime, size, created_at';

router.get('/fonts', auth, async (req, res) => {
  const r = await pool.query(
    `SELECT ${FONT_META} FROM user_fonts WHERE user_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC`,
    [req.user.id]
  );
  res.json(r.rows);
});

// Unggah satu font (base64), pola sama dengan unggah gambar
router.post('/fonts', auth, async (req, res) => {
  const b = req.body || {};

  let file;
  try {
    [file] = parseFiles([{ name: b.name, data: b.data }], { needKey: false });
  } catch (e) {
    if (e instanceof AssetError) return res.status(400).json({ error: e.message });
    throw e;
  }
  if (!file) return res.status(400).json({ error: 'Berkas tidak ada.' });
  if (file.kind !== 'font') return res.status(415).json({ error: 'Hanya font yang didukung (WOFF2, WOFF, TTF, OTF).' });
  if (file.buf.length > FONT_MAX) return res.status(413).json({ error: 'Ukuran font maksimal 2 MB.' });

  const n = await pool.query('SELECT count(*)::int AS n FROM user_fonts WHERE user_id = $1 AND deleted_at IS NULL', [req.user.id]);
  if (n.rows[0].n >= FONT_LIMIT) return res.status(413).json({ error: `Maksimal ${FONT_LIMIT} font per akun.` });

  const r = await pool.query(
    `INSERT INTO user_fonts (id, user_id, name, mime, size, sha256, data)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING ${FONT_META}`,
    [file.id, req.user.id, file.name, file.mime, file.buf.length, file.sha256, file.buf]
  );
  res.status(201).json(r.rows[0]);
});

// Hapus font. Ditolak bila masih dipakai salah satu proyek.
router.post('/fonts/delete', auth, async (req, res) => {
  const id = typeof req.body?.id === 'string' ? req.body.id : '';
  if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Font tidak valid.' });

  const used = await pool.query(
    `SELECT 1 FROM projects WHERE user_id = $1 AND deleted_at IS NULL AND fonts @> $2::jsonb LIMIT 1`,
    [req.user.id, JSON.stringify([{ assetId: id }])]
  );
  if (used.rows[0]) return res.status(409).json({ error: 'Font masih dipakai di salah satu proyek.' });

  const r = await pool.query(
    'UPDATE user_fonts SET deleted_at = NOW() WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL RETURNING id',
    [id, req.user.id]
  );
  if (!r.rows[0]) return res.status(404).json({ error: 'Font tidak ditemukan.' });
  res.status(204).end();
});


module.exports = router;