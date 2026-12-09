const crypto = require('crypto');

const LIMITS = {
  image: 2 * 1024 * 1024,
  font: 2 * 1024 * 1024,
  script: 512 * 1024,
  style: 1024 * 1024,
  total: 20 * 1024 * 1024,
  count: 150,
};

const KEY_RE = /^[a-z0-9]{6,40}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TOKEN_RE = /\/api\/assets\/pending\/([a-z0-9]{6,40})/g;
const B64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

const startsWith = (buf, bytes, offset = 0) => bytes.every((b, i) => buf[offset + i] === b);
const ascii = (buf, from, to) => buf.subarray(from, to).toString('latin1');

function detect(buf, filename) {
  const ext = (String(filename).split('.').pop() || '').toLowerCase();

  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { kind: 'image', mime: 'image/png' };
  if (startsWith(buf, [0xff, 0xd8, 0xff])) return { kind: 'image', mime: 'image/jpeg' };
  if (/^GIF8[79]a/.test(ascii(buf, 0, 6))) return { kind: 'image', mime: 'image/gif' };
  if (ascii(buf, 0, 4) === 'RIFF' && ascii(buf, 8, 12) === 'WEBP') return { kind: 'image', mime: 'image/webp' };

  if (ascii(buf, 0, 4) === 'wOFF') return { kind: 'font', mime: 'font/woff' };
  if (ascii(buf, 0, 4) === 'wOF2') return { kind: 'font', mime: 'font/woff2' };
  if (startsWith(buf, [0x00, 0x01, 0x00, 0x00]) || ascii(buf, 0, 4) === 'true') return { kind: 'font', mime: 'font/ttf' };
  if (ascii(buf, 0, 4) === 'OTTO') return { kind: 'font', mime: 'font/otf' };

  const isText = () => {
    if (buf.includes(0)) return false;
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(buf);
      return true;
    } catch {
      return false;
    }
  };
  if (ext === 'svg') {
    const head = buf.subarray(0, 4096).toString('utf8');
    if (isText() && /^\uFEFF?\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE[^>]*>\s*)?<svg[\s>]/i.test(head)) {
      return { kind: 'image', mime: 'image/svg+xml' };
    }
    return null;
  }
  if ((ext === 'js' || ext === 'mjs') && isText()) return { kind: 'script', mime: 'text/javascript' };
  if (ext === 'css' && isText()) return { kind: 'style', mime: 'text/css' };
  return null;
}

class AssetError extends Error {}

function cleanFileName(name) {
  const base = String(name ?? '').split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return (base || 'aset').slice(0, 150);
}

function cleanCredit(v) {
  if (v === undefined || v === null) return { ok: true, value: null };
  if (typeof v !== 'string' || v.trim().length > 500) return { ok: false };
  return { ok: true, value: v.trim() || null };
}

function parseFiles(list, { needKey }) {
  if (list === undefined || list === null) return [];
  if (!Array.isArray(list)) throw new AssetError('Daftar aset tidak valid.');
  if (list.length > LIMITS.count) throw new AssetError(`Terlalu banyak aset (maksimal ${LIMITS.count}).`);

  const seen = new Set();
  let total = 0;
  return list.map((f) => {
    if (!f || typeof f !== 'object') throw new AssetError('Aset tidak valid.');
    if (needKey) {
      if (typeof f.key !== 'string' || !KEY_RE.test(f.key)) throw new AssetError('Kunci aset tidak valid.');
      if (seen.has(f.key)) throw new AssetError('Kunci aset ganda.');
      seen.add(f.key);
    }
    if (typeof f.data !== 'string' || !f.data || !B64_RE.test(f.data)) throw new AssetError('Isi aset tidak valid.');
    const buf = Buffer.from(f.data, 'base64');
    if (buf.length === 0) throw new AssetError('Isi aset kosong.');

    const name = cleanFileName(f.name);
    const type = detect(buf, name);
    if (!type) throw new AssetError(`Jenis berkas "${name}" tidak didukung atau isinya tidak sesuai.`);
    if (buf.length > LIMITS[type.kind]) {
      throw new AssetError(`"${name}" terlalu besar (maksimal ${Math.round(LIMITS[type.kind] / 1024 / 1024 * 10) / 10} MB untuk ${type.kind}).`);
    }
    total += buf.length;
    if (total > LIMITS.total) throw new AssetError('Total ukuran aset melebihi 20 MB.');

    const dim = (v) => (Number.isInteger(v) && v >= 1 && v <= 20000 && type.kind === 'image' ? v : null);
    return {
      key: needKey ? f.key : null,
      id: crypto.randomUUID(),
      name,
      kind: type.kind,
      mime: type.mime,
      buf,
      sha256: crypto.createHash('sha256').update(buf).digest('hex'),
      width: dim(f.width),
      height: dim(f.height),
    };
  });
}

function resolveTokens(structure, idByKey) {
  const text = JSON.stringify(structure);
  if (!text.includes('/api/assets/pending/')) return structure;
  const out = text.replace(TOKEN_RE, (_m, key) => {
    const id = idByKey.get(key);
    if (!id) throw new AssetError('Template merujuk aset yang tidak ikut dikirim.');
    return '/api/assets/' + id;
  });
  return JSON.parse(out);
}

const CATEGORIES = ['foto', 'vektor', 'ilustrasi'];

const categoryOf = (a) =>
  a.kind !== 'image' ? null
  : CATEGORIES.includes(a.category) ? a.category
  : a.mime === 'image/svg+xml' ? 'vektor' : 'foto';

async function insertAssets(client, items, { templateId, credit, adminId, isPublic = null }) {
  for (const a of items) {
    await client.query(
      `INSERT INTO template_assets (id, name, kind, mime, size, sha256, data, width, height, template_id, credit, is_public, created_by, category)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [a.id, a.name, a.kind, a.mime, a.buf.length, a.sha256, a.buf, a.width, a.height, templateId, credit, isPublic, adminId, categoryOf(a)]
    );
  }
}

module.exports = { LIMITS, UUID_RE, CATEGORIES, AssetError, detect, parseFiles, resolveTokens, insertAssets, cleanFileName, cleanCredit };
