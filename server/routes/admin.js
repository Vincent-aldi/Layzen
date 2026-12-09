const router = require('express').Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const pool = require('../db');
const auth = require('../middleware/auth');
const { logActivity, logFrom } = require('../utils/activity');
const { CATEGORIES, validateTree, validateFonts, BLANK_TREE } = require('../utils/treeValidation');
const twoFactor = require('./adminTwoFactor');
const { getSettings } = require('../utils/settings');

async function templateFontsAllowed(fonts) {
  const ids = [...new Set(fonts.filter((f) => f.source === 'upload').map((f) => f.assetId))];
  if (ids.length === 0) return true;
  const r = await pool.query(
    "SELECT id FROM template_assets WHERE id = ANY($1::uuid[]) AND kind = 'font' AND deleted_at IS NULL",
    [ids]
  );
  return r.rows.length === ids.length;
}

async function checkFonts(raw) {
  if (!Array.isArray(raw)) return 'Daftar font tidak valid.';
  const e = validateFonts(raw);
  if (e) return e;
  if (!(await templateFontsAllowed(raw))) return 'Font harus berasal dari pustaka aset (jenis font).';
  return null;
}

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' },
});

const DUMMY_HASH = bcrypt.hashSync('layzen-dummy-admin-password', 10);

router.post('/login', loginLimiter, async (req, res) => {
  const body = req.body || {};
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || !password) {
    return res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
  }

  const r = await pool.query(
    'SELECT id, username, email, password_hash FROM admin WHERE lower(email) = $1',
    [email]
  );
  const admin = r.rows[0];
  const ok = await bcrypt.compare(password, admin ? admin.password_hash : DUMMY_HASH);
  if (!admin || !ok) {
    return res.status(401).json({ error: 'Email atau kata sandi salah' });
  }

  // 2FA: admin yang sudah mendaftar selalu diminta kode. Bila 2FA diwajibkan tetapi belum didaftarkan,
  // admin diarahkan mendaftar dulu. Token admin baru diberikan setelah langkah ini selesai.
  const tfa = await twoFactor.getRow(admin.id);
  if (tfa && tfa.enabled_at) {
    return res.json({ twoFactor: 'verify', challenge: twoFactor.makeChallenge(admin.id, 'verify') });
  }
  if ((await getSettings()).require2fa) {
    return res.json({ twoFactor: 'setup', challenge: twoFactor.makeChallenge(admin.id, 'setup') });
  }

  const token = await twoFactor.issueAdminToken(admin.id);
  await logActivity({ id: admin.id, name: admin.username }, {
    action: 'Login Berhasil', category: 'auth', target: admin.email, detail: 'Masuk ke area admin', level: 'info',
  });
  res.json({ token, admin: { id: admin.id, username: admin.username, email: admin.email } });
});

// Langkah kedua login (tanpa token admin; dijaga token tantangan)
router.use('/2fa', twoFactor.pre);

router.use(auth.admin, async (req, res, next) => {
  const r = await pool.query('SELECT username FROM admin WHERE id = $1', [req.user.id]);
  if (!r.rows[0]) return res.status(401).json({ error: 'Tidak terautentikasi' });
  req.adminName = r.rows[0].username;
  next();
});

router.use('/users', require('./adminUsers'));
router.use('/components', require('./adminComponents'));
router.use('/activity', require('./adminActivity'));
router.use('/overview', require('./adminOverview'));
router.use('/settings', require('./adminSettings'));
router.use('/2fa', twoFactor.authed);
router.use('/integrations', require('./adminIntegrations'));
router.use('/backups', require('./adminBackups'));
router.use('/template-import', require('./adminTemplateImport'));
router.use('/assets', require('./adminAssets'));
router.use('/trash', require('./adminTrash'));
router.use('/support', require('./adminSupport'));

router.param('id', (req, res, next, id) => {
  if (!/^\d{1,9}$/.test(id) || Number(id) < 1) {
    return res.status(400).json({ error: 'ID template tidak valid' });
  }
  next();
});

router.get('/me', async (req, res) => {
  const r = await pool.query('SELECT id, username, email FROM admin WHERE id = $1', [req.user.id]);
  res.json(r.rows[0]);
});

const COLUMNS = 'id, name, category, description, structure, fonts, is_published, source_type, source_url, credit, created_at, updated_at';
const META = 'id, name, category, description, fonts, is_published, source_type, source_url, credit, updated_at';

const SOURCE_TYPES = ['manual', 'url', 'zip'];
const { AssetError, parseFiles, resolveTokens, insertAssets, cleanCredit } = require('../utils/assets');
const { COMPONENT_TYPES } = require('../utils/componentTypes');

const MAX_EXTRACTED_COMPONENTS = 20;

const cleanName = (v) => {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t.length >= 1 && t.length <= 100 ? t : null;
};
const cleanDescription = (v) => {
  if (v === null || v === '') return { ok: true, value: null };
  if (typeof v !== 'string') return { ok: false };
  const t = v.trim();
  return t.length <= 300 ? { ok: true, value: t || null } : { ok: false };
};

router.get('/templates', async (req, res) => {
  const r = await pool.query(
    `SELECT ${COLUMNS},
            (SELECT count(*)::int FROM projects p WHERE p.website_template_id = website_templates.id) AS usage_count
       FROM website_templates WHERE deleted_at IS NULL ORDER BY updated_at DESC`
  );
  res.json(r.rows);
});

router.get('/templates/:id', async (req, res) => {
  const r = await pool.query(`SELECT ${COLUMNS} FROM website_templates WHERE id = $1 AND deleted_at IS NULL`, [req.params.id]);
  if (!r.rows[0]) return res.status(404).json({ error: 'Template tidak ditemukan' });
  res.json(r.rows[0]);
});

router.post('/templates', async (req, res) => {
  const body = req.body || {};

  const name = cleanName(body.name);
  if (!name) return res.status(400).json({ error: 'Nama template wajib diisi (maksimal 100 karakter).' });

  const category = body.category === undefined ? 'Lainnya' : body.category;
  if (!CATEGORIES.includes(category)) return res.status(400).json({ error: 'Kategori tidak valid.' });

  const desc = cleanDescription(body.description ?? null);
  if (!desc.ok) return res.status(400).json({ error: 'Deskripsi maksimal 300 karakter.' });

  const structure = body.structure === undefined ? BLANK_TREE() : body.structure;
  const err = validateTree(structure);
  if (err) return res.status(400).json({ error: err });

  const sourceType = body.source_type === undefined ? 'manual' : body.source_type;
  if (!SOURCE_TYPES.includes(sourceType)) return res.status(400).json({ error: 'Asal template tidak valid.' });
  let sourceUrl = null;
  if (sourceType === 'url') {
    try {
      const u = new URL(String(body.source_url ?? ''));
      if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('skema');
      sourceUrl = u.toString().slice(0, 2000);
    } catch {
      return res.status(400).json({ error: 'Link sumber tidak valid.' });
    }
  }

  const credit = cleanCredit(body.credit);
  if (!credit.ok) return res.status(400).json({ error: 'Sumber atau lisensi maksimal 500 karakter.' });
  let files;
  let finalStructure;
  try {
    files = parseFiles(body.assets, { needKey: true });
    finalStructure = resolveTokens(structure, new Map(files.map((f) => [f.key, f.id])));
  } catch (e) {
    if (e instanceof AssetError) return res.status(400).json({ error: e.message });
    throw e;
  }
  const finalErr = validateTree(finalStructure);
  if (finalErr) return res.status(400).json({ error: finalErr });

  let fonts = [];
  if (body.fonts !== undefined) {
    const fe = await checkFonts(body.fonts);
    if (fe) return res.status(400).json({ error: fe });
    fonts = body.fonts;
  }

  let comps = [];
  if (body.components !== undefined) {
    if (!Array.isArray(body.components) || body.components.length > MAX_EXTRACTED_COMPONENTS) {
      return res.status(400).json({ error: `Daftar komponen tidak valid (maksimal ${MAX_EXTRACTED_COMPONENTS}).` });
    }
    const idByKey = new Map(files.map((f) => [f.key, f.id]));
    for (const [i, c] of body.components.entries()) {
      const label = `Komponen ke-${i + 1}`;
      const cName = c && cleanName(c.name);
      if (!cName) return res.status(400).json({ error: `${label}: nama wajib diisi (maksimal 100 karakter).` });
      if (!COMPONENT_TYPES.includes(c.type)) return res.status(400).json({ error: `${label}: kategori tidak valid.` });
      const cDesc = cleanDescription(c.description);
      if (!cDesc.ok) return res.status(400).json({ error: `${label}: deskripsi maksimal 300 karakter.` });
      let cStructure;
      try {
        cStructure = resolveTokens(c.structure, idByKey);
      } catch (e) {
        if (e instanceof AssetError) return res.status(400).json({ error: `${label}: ${e.message}` });
        throw e;
      }
      const cErr = validateTree(cStructure);
      if (cErr) return res.status(400).json({ error: `${label}: ${cErr}` });
      comps.push({ name: cName, type: c.type, description: cDesc.value, structure: cStructure });
    }
  }

  const client = await pool.connect();
  let row;
  try {
    await client.query('BEGIN');
    const r = await client.query(
      `INSERT INTO website_templates (name, category, description, structure, fonts, is_published, source_type, source_url, credit, created_by)
       VALUES ($1, $2, $3, $4::jsonb, false, $5, $6, $7, $8)
       RETURNING ${COLUMNS}`,
      [name, category, desc.value, JSON.stringify(finalStructure), sourceType, sourceUrl, credit.value, req.user.id]
    );
    row = r.rows[0];
    await insertAssets(client, files, { templateId: row.id, credit: credit.value, adminId: req.user.id });
    for (const c of comps) {
      await client.query(
        `INSERT INTO component_templates (name, type, description, status, structure, source_template_id, created_by)
         VALUES ($1, $2, $3, 'draft', $4::jsonb, $5, $6)`,
        [c.name, c.type, c.description, JSON.stringify(c.structure), row.id, req.user.id]
      );
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
  const fromLabel = { manual: '', url: ' (diimpor dari link)', zip: ' (diimpor dari ZIP)' }[sourceType];
  const assetLabel = (files.length ? `, ${files.length} aset` : '') + (comps.length ? `, ${comps.length} komponen draf` : '');
  await logFrom(req, { action: 'Buat Template', category: 'template', target: name, detail: `Kategori ${category}, berstatus draf${fromLabel}${assetLabel}` });
  res.status(201).json(row);
});

router.put('/templates/:id', async (req, res) => {
  const body = req.body || {};
  const sets = [];
  const vals = [];
  const add = (col, val, cast = '') => {
    vals.push(val);
    sets.push(`${col} = $${vals.length}${cast}`);
  };

  if (body.name !== undefined && !(typeof body.name === 'string' && body.name.trim() === '')) {
    const name = cleanName(body.name);
    if (!name) return res.status(400).json({ error: 'Nama template terlalu panjang (maksimal 100 karakter).' });
    add('name', name);
  }
  if (body.category !== undefined) {
    if (!CATEGORIES.includes(body.category)) return res.status(400).json({ error: 'Kategori tidak valid.' });
    add('category', body.category);
  }
  if (body.description !== undefined) {
    const desc = cleanDescription(body.description);
    if (!desc.ok) return res.status(400).json({ error: 'Deskripsi maksimal 300 karakter.' });
    add('description', desc.value);
  }

  let creditChange = null;
  if (body.credit !== undefined) {
    const c = cleanCredit(body.credit);
    if (!c.ok) return res.status(400).json({ error: 'Sumber atau lisensi maksimal 500 karakter.' });
    const cur = await pool.query('SELECT credit FROM website_templates WHERE id = $1 AND deleted_at IS NULL', [req.params.id]);
    if (!cur.rows[0]) return res.status(404).json({ error: 'Template tidak ditemukan' });
    if (c.value !== cur.rows[0].credit) {
      add('credit', c.value);
      creditChange = { from: cur.rows[0].credit, to: c.value };
    }
  }
  if (body.structure !== undefined) {
    const err = validateTree(body.structure);
    if (err) return res.status(400).json({ error: err });
    add('structure', JSON.stringify(body.structure), '::jsonb');
  }
  if (body.fonts !== undefined) {
    const fe = await checkFonts(body.fonts);
    if (fe) return res.status(400).json({ error: fe });
    add('fonts', JSON.stringify(body.fonts), '::jsonb');
  }

  if (body.is_published !== undefined) {
    if (typeof body.is_published !== 'boolean') return res.status(400).json({ error: 'Status terbit tidak valid.' });
    if (body.is_published) {
      let count;
      if (body.structure !== undefined) {
        count = (body.structure.children || []).length;
      } else {
        const c = await pool.query(
          "SELECT COALESCE(jsonb_array_length(structure->'children'), 0) AS n FROM website_templates WHERE id = $1 AND deleted_at IS NULL",
          [req.params.id]
        );
        if (!c.rows[0]) return res.status(404).json({ error: 'Template tidak ditemukan' });
        count = Number(c.rows[0].n);
      }
      if (count === 0) {
        return res.status(400).json({ error: 'Template masih kosong. Tambahkan isi sebelum diterbitkan.' });
      }
    }
    add('is_published', body.is_published);
  }

  if (sets.length === 0) {
    if (body.name !== undefined || body.credit !== undefined) {
      const r = await pool.query(`SELECT ${META} FROM website_templates WHERE id = $1 AND deleted_at IS NULL`, [req.params.id]);
      if (!r.rows[0]) return res.status(404).json({ error: 'Template tidak ditemukan' });
      return res.json(r.rows[0]);
    }
    return res.status(400).json({ error: 'Tidak ada perubahan yang dikirim.' });
  }

  vals.push(req.params.id);
  const client = await pool.connect();
  let r;
  try {
    await client.query('BEGIN');
    r = await client.query(
      `UPDATE website_templates SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${vals.length} AND deleted_at IS NULL RETURNING ${META}`,
      vals
    );
    if (r.rows[0] && creditChange) {
      await client.query(
        'UPDATE template_assets SET credit = $1 WHERE template_id = $2 AND credit IS NOT DISTINCT FROM $3',
        [creditChange.to, req.params.id, creditChange.from]
      );
    }
    await client.query(r.rows[0] ? 'COMMIT' : 'ROLLBACK');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
  if (!r.rows[0]) return res.status(404).json({ error: 'Template tidak ditemukan' });

  const row = r.rows[0];
  if (body.is_published !== undefined) {
    await logFrom(req, row.is_published
      ? { action: 'Publikasi Template', category: 'template', target: row.name, detail: 'Template tampil di galeri semua pengguna' }
      : { action: 'Tarik Template', category: 'template', target: row.name, detail: 'Template disembunyikan dari galeri pengguna', level: 'peringatan' });
  }
  if (body.name !== undefined || body.category !== undefined || body.description !== undefined || creditChange) {
    await logFrom(req, { action: 'Ubah Info Template', category: 'template', target: row.name, detail: 'Nama, kategori, deskripsi, atau sumber/lisensi diperbarui' });
  }
  res.json(row);
});

router.post('/templates/:id/duplicate', async (req, res) => {
  const r = await pool.query(
      `INSERT INTO website_templates (name, category, description, structure, is_published, source_type, source_url, credit, created_by, fonts)
        SELECT left('Salinan ' || name, 100), category, description, structure, false, source_type, source_url, credit, $2, fonts
        FROM website_templates WHERE id = $1 AND deleted_at IS NULL
      RETURNING ${COLUMNS}`,
      [name, category, desc.value, JSON.stringify(finalStructure), JSON.stringify(fonts), sourceType, sourceUrl, credit.value, req.user.id]
  );
  if (!r.rows[0]) return res.status(404).json({ error: 'Template tidak ditemukan' });
  await logFrom(req, { action: 'Duplikat Template', category: 'template', target: r.rows[0].name, detail: 'Disalin sebagai draf baru' });
  res.status(201).json(r.rows[0]);
});

router.delete('/templates/:id', async (req, res) => {
  const r = await pool.query(
    `UPDATE website_templates t SET deleted_at = NOW(), deleted_by = $2, is_published = false
       FROM (SELECT id, is_published FROM website_templates WHERE id = $1 AND deleted_at IS NULL) o
      WHERE t.id = o.id RETURNING t.name, o.is_published AS was_published`,
    [req.params.id, req.user.id]
  );
  if (r.rows[0]) {
    await logFrom(req, {
      action: 'Pindahkan Template ke Sampah', category: 'template', target: r.rows[0].name, level: 'peringatan',
      detail: r.rows[0].was_published ? 'Template yang sedang terbit ditarik dari galeri dan dipindahkan ke Sampah' : 'Template draf dipindahkan ke Sampah',
    });
  }
  res.status(204).end();
});

module.exports = router;