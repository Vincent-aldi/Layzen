const PASSWORD_RULE = 'Kata sandi minimal 8 karakter, dengan huruf dan angka.';
// Panjang minimal bisa diubah admin (Pengaturan > Keamanan & Akses), jadi pesannya ikut menyesuaikan
const passwordRule = (min = 8) => `Kata sandi minimal ${min} karakter, dengan huruf dan angka.`;
const normalizeEmail = (v) => String(v ?? '').trim().toLowerCase();

const isEmail = (v) =>
  typeof v === 'string' && v.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

const isStrongPassword = (v, min = 8) =>
  typeof v === 'string' &&
  v.length >= min &&
  Buffer.byteLength(v) <= 72 &&
  /[A-Za-z]/.test(v) &&
  /\d/.test(v);

// Nama pengguna: huruf, angka, spasi, dan . _ ' - saja, maksimal 50 karakter
function cleanUsername(v) {
  if (typeof v !== 'string') return null;
  const t = v.trim().replace(/\s+/g, ' ');
  return /^[\p{L}\p{N} ._'-]{1,50}$/u.test(t) ? t : null;
}

function cleanProjectName(v) {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t.length >= 1 && t.length <= 100 ? t : null;
}

const isNodeLike = (v) =>
  !!v && typeof v === 'object' && !Array.isArray(v) && typeof v.id === 'string' && typeof v.type === 'string';

// Proyek banyak halaman: { id:'project', type:'project', pages:[{ id, name, slug, tree }] }
const PAGE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const PAGE_SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
const MAX_PAGES = 30;

const isProjectDocument = (v) => {
  if (!Array.isArray(v.pages) || v.pages.length < 1 || v.pages.length > MAX_PAGES) return false;
  const ids = new Set();
  const slugs = new Set();
  for (const p of v.pages) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return false;
    if (typeof p.id !== 'string' || !PAGE_ID_RE.test(p.id) || ids.has(p.id)) return false;
    if (typeof p.name !== 'string' || !p.name.trim() || p.name.length > 60) return false;
    if (typeof p.slug !== 'string' || !PAGE_SLUG_RE.test(p.slug) || slugs.has(p.slug)) return false;
    if (!isNodeLike(p.tree)) return false;
    ids.add(p.id);
    slugs.add(p.slug);
  }
  return true;
};

// Dokumen proyek: satu pohon elemen (1 halaman) atau pembungkus banyak halaman
const isComponentTree = (v) => isNodeLike(v) && (v.type !== 'project' || isProjectDocument(v));

module.exports = {
  PASSWORD_RULE,
  passwordRule,
  normalizeEmail,
  isEmail,
  isStrongPassword,
  cleanUsername,
  cleanProjectName,
  isComponentTree,
};
