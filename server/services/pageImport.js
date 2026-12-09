// Mengambil satu halaman web beserta stylesheet-nya untuk diimpor menjadi template.
// Server hanya mengambil teks. Pengubahan ke struktur Layzen dilakukan di browser admin,
// lalu hasilnya tetap divalidasi ulang oleh validateTree saat disimpan.

const { fetchText, parseUrl, FetchError } = require('./safeFetch');

const MAX_HTML = 2 * 1024 * 1024;
const MAX_CSS_EACH = 1024 * 1024;
const MAX_CSS_TOTAL = 2.5 * 1024 * 1024;
const MAX_SHEETS = 6;

const decodeEntities = (s) => s.replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'");

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? decodeEntities(m[1] ?? m[2] ?? m[3] ?? '') : null;
};

async function fetchPage(input) {
  const { text: html, finalUrl } = await fetchText(input, {
    maxBytes: MAX_HTML,
    accept: 'text/html,application/xhtml+xml',
    typeRe: /html|xml/,
  });

  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];

  // Alamat dasar untuk menerjemahkan link relatif
  const baseTag = (html.match(/<base\b[^>]*>/i) || [])[0];
  let base = finalUrl;
  if (baseTag) {
    try { base = new URL(attr(baseTag, 'href') || '', finalUrl).toString(); } catch { /* abaikan */ }
  }

  const hrefs = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    const rel = (attr(tag, 'rel') || '').toLowerCase();
    if (!rel.split(/\s+/).includes('stylesheet')) continue;
    const href = attr(tag, 'href');
    if (!href) continue;
    try {
      const u = parseUrl(href, base);
      if (!hrefs.includes(u.toString())) hrefs.push(u.toString());
    } catch { /* alamat tidak sah dilewati */ }
    if (hrefs.length >= MAX_SHEETS) break;
  }

  const warnings = [];
  const results = await Promise.allSettled(
    hrefs.map((h) => fetchText(h, { maxBytes: MAX_CSS_EACH, accept: 'text/css,*/*;q=0.1', typeRe: /css|text\/plain/ }))
  );

  const stylesheets = [];
  let total = 0;
  let failed = 0;
  results.forEach((r, i) => {
    if (r.status !== 'fulfilled') { failed++; return; }
    total += r.value.text.length;
    if (total > MAX_CSS_TOTAL) { failed++; return; }
    stylesheets.push({ url: r.value.finalUrl || hrefs[i], css: r.value.text });
  });
  if (failed) warnings.push(`${failed} stylesheet tidak bisa diambil, tampilan bisa berbeda dari aslinya.`);

  return { finalUrl, title: title ? decodeEntities(title).replace(/\s+/g, ' ').trim().slice(0, 100) : '', html, stylesheets, warnings };
}

module.exports = { fetchPage, FetchError };
