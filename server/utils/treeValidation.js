const CATEGORIES = ['Landing Page', 'Portfolio', 'E-Commerce', 'Blog', 'Bisnis', 'Lainnya'];
const NODE_TYPES = new Set(['container', 'navbar', 'heading', 'text', 'button', 'image', 'svg']);
const PROP_KEYS = new Set(['text', 'src', 'alt', 'href', 'svg']);
const PROP_MAX = { text: 5000, src: 300000, alt: 500, href: 2000, svg: 50000 };

const MAX_NODES = 2000;
const MAX_DEPTH = 40;

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const STYLE_KEY_RE = /^[a-zA-Z]{1,40}$/;
const TAG_RE = /^[a-z][a-z0-9]{0,9}$/;
const SRC_RE = /^(https?:\/\/|\/(?!\/)|data:image\/(png|jpe?g|gif|webp);base64,)/i;

function safeCssValue(v) {
  if (typeof v !== 'string' || v.length > 2000) return false;
  const stripped = v.replace(/url\(\s*(?:"[^"]*"|'[^']*'|[^)]*)\s*\)/gi, 'url()');
  if (/[{};<>\\]/.test(stripped) || /\/\*|\*\//.test(stripped)) return false;
  if (/expression\s*\(|javascript:|@import|behavior\s*:|-moz-binding/i.test(v)) return false;
  for (const m of v.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/gi)) {
    if (!/^(https?:\/\/|\/(?!\/)|#|data:image\/(png|jpe?g|gif|webp);base64,)/i.test(m[2].trim())) return false;
  }
  return true;
}

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

function checkStyles(styles, where) {
  if (!isObj(styles)) return `${where}: styles harus berupa objek.`;
  const keys = Object.keys(styles);
  if (keys.length > 200) return `${where}: terlalu banyak properti gaya.`;
  for (const k of keys) {
    if (!STYLE_KEY_RE.test(k)) return `${where}: nama gaya tidak valid (${k.slice(0, 40)}).`;
    if (!safeCssValue(styles[k])) return `${where}: nilai gaya "${k}" tidak diizinkan.`;
  }
  return null;
}

function checkFree(f, where) {
  if (!isObj(f)) return `${where}: posisi bebas harus berupa objek.`;
  if (!['left', 'right', 'center'].includes(f.ax)) return `${where}: patokan horizontal tidak valid.`;
  if (!['top', 'bottom', 'center'].includes(f.ay)) return `${where}: patokan vertikal tidak valid.`;
  if (!Number.isFinite(f.x) || !Number.isFinite(f.y) || Math.abs(f.x) > 100000 || Math.abs(f.y) > 100000) {
    return `${where}: koordinat tidak valid.`;
  }
  return null;
}

function checkResponsive(r, where) {
  if (!isObj(r)) return `${where}: responsive harus berupa objek.`;
  for (const level of Object.keys(r)) {
    if (level !== 'tablet' && level !== 'mobile') return `${where}: ukuran layar tidak dikenal (${level.slice(0, 20)}).`;
    const o = r[level];
    if (!isObj(o)) return `${where}: pengaturan ${level} tidak valid.`;
    if (o.styles !== undefined) {
      const e = checkStyles(o.styles, `${where} (${level})`);
      if (e) return e;
    }
    if (o.free !== undefined && o.free !== null) {
      const e = checkFree(o.free, `${where} (${level})`);
      if (e) return e;
    }
    if (o.hidden !== undefined && typeof o.hidden !== 'boolean') return `${where} (${level}): hidden harus boolean.`;
  }
  return null;
}

function checkNode(n, isRoot) {
  if (!isObj(n)) return 'Ada elemen yang bukan objek.';
  if (typeof n.id !== 'string' || !ID_RE.test(n.id)) return 'ID elemen tidak valid (hanya huruf, angka, _ dan -).';
  const where = `Elemen "${n.id}"`;

  if (!NODE_TYPES.has(n.type)) return `${where}: tipe tidak dikenal.`;
  if (isRoot && n.type !== 'container') return 'Elemen paling atas harus bertipe container.';
  if (n.tag !== undefined && !(typeof n.tag === 'string' && TAG_RE.test(n.tag))) return `${where}: tag tidak valid.`;
  if (n.name !== undefined && !(typeof n.name === 'string' && n.name.length <= 100)) return `${where}: nama tidak valid.`;
  if (n.hidden !== undefined && typeof n.hidden !== 'boolean') return `${where}: hidden harus boolean.`;
  if (n.group !== undefined && typeof n.group !== 'boolean') return `${where}: group harus boolean.`;
  if (n.locked !== undefined && typeof n.locked !== 'boolean') return `${where}: locked harus boolean.`;

  if (n.props !== undefined) {
    if (!isObj(n.props)) return `${where}: props harus berupa objek.`;
    for (const [k, v] of Object.entries(n.props)) {
      if (!PROP_KEYS.has(k)) return `${where}: properti isi tidak dikenal (${k.slice(0, 20)}).`;
      if (typeof v !== 'string' || v.length > PROP_MAX[k]) return `${where}: isi "${k}" tidak valid.`;
    }
    if (n.props.src && !SRC_RE.test(n.props.src)) return `${where}: sumber gambar harus http(s), alamat relatif, atau data gambar.`;
  }

  if (n.styles !== undefined) {
    const e = checkStyles(n.styles, where);
    if (e) return e;
  }
  if (n.free !== undefined) {
    const e = checkFree(n.free, where);
    if (e) return e;
  }
  if (n.responsive !== undefined) {
    const e = checkResponsive(n.responsive, where);
    if (e) return e;
  }
  if (n.children !== undefined && !Array.isArray(n.children)) return `${where}: children harus berupa daftar.`;
  return null;
}

function validateTree(tree) {
  if (!isObj(tree)) return 'Struktur harus berupa objek.';

  const seen = new Set();
  const stack = [[tree, 1, true]];
  let count = 0;

  while (stack.length) {
    const [n, depth, isRoot] = stack.pop();
    if (++count > MAX_NODES) return `Terlalu banyak elemen (maksimal ${MAX_NODES}).`;
    if (depth > MAX_DEPTH) return `Susunan terlalu dalam (maksimal ${MAX_DEPTH} tingkat).`;

    const err = checkNode(n, isRoot);
    if (err) return err;
    if (seen.has(n.id)) return `ID elemen ganda: ${n.id}`;
    seen.add(n.id);

    for (const c of n.children ?? []) stack.push([c, depth + 1, false]);
  }
  return null;
}

const FONT_SOURCES = new Set(['google', 'upload']);
const FONT_FORMATS = new Set(['woff2', 'woff', 'truetype', 'opentype']);
const FONT_KEYS = new Set(['id', 'family', 'source', 'weight', 'assetId', 'format']);
const FAMILY_RE = /^[A-Za-z0-9][A-Za-z0-9 \-]{0,39}$/;
const GOOGLE_WEIGHT_RE = /^$|^[1-9]00(;[1-9]00)*$/;
const UPLOAD_WEIGHT_RE = /^[1-9]00( [1-9]00)?$/; 
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_FONTS = 30;

function validateFonts(fonts) {
  if (fonts === undefined || fonts === null) return null;
  if (!Array.isArray(fonts) || fonts.length > MAX_FONTS) return `Daftar font tidak valid (maksimal ${MAX_FONTS}).`;

  const ids = new Set();
  for (const f of fonts) {
    if (!isObj(f)) return 'Ada font yang bukan objek.';
    for (const k of Object.keys(f)) if (!FONT_KEYS.has(k)) return `Properti font tidak dikenal (${k.slice(0, 20)}).`;

    if (typeof f.id !== 'string' || !ID_RE.test(f.id)) return 'ID font tidak valid.';
    if (ids.has(f.id)) return `ID font ganda: ${f.id}`;
    ids.add(f.id);

    if (typeof f.family !== 'string' || !FAMILY_RE.test(f.family)) return 'Nama font tidak valid.';
    if (!FONT_SOURCES.has(f.source)) return `Font "${f.family}": sumber tidak dikenal.`;

    if (f.source === 'upload') {
      if (typeof f.assetId !== 'string' || !UUID_RE.test(f.assetId)) return `Font "${f.family}": assetId tidak valid.`;
      if (f.format !== undefined && !FONT_FORMATS.has(f.format)) return `Font "${f.family}": format tidak valid.`;
      if (f.weight !== undefined && !(typeof f.weight === 'string' && UPLOAD_WEIGHT_RE.test(f.weight))) return `Font "${f.family}": bobot tidak valid.`;
    } else {
      if (f.assetId !== undefined || f.format !== undefined) return `Font "${f.family}": font Google tidak boleh punya assetId/format.`;
      if (f.weight !== undefined && !(typeof f.weight === 'string' && GOOGLE_WEIGHT_RE.test(f.weight))) return `Font "${f.family}": bobot tidak valid.`;
    }
  }
  return null;
}

const BLANK_TREE = () => ({
  id: 'root',
  type: 'container',
  name: 'Halaman',
  styles: { padding: '24px', minHeight: '400px' },
  children: [],
});

module.exports = { CATEGORIES, validateTree, validateFonts, safeCssValue, BLANK_TREE };
