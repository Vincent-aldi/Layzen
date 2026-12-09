import type JSZip from 'jszip';
import { importHtml } from '../editor/htmlImport';
import {
  ASSET_LIMITS, AssetRegistry, LIMITS, PENDING, Warnings, absolutizer, applyLazySrc, assertLimits, cleanTree, ensureRoot, externalize,
  imageToDataUri, mapCssUrls, packageDocument, previewTree, readBase64, stripPendingOrigin,
} from './templateImport';
import { extractWithPreview } from './extractComponents';
import type { AssetKind, TemplateDraft } from './templateImport';
import { $t } from '../i18n/index';

const MAX_ZIP_BYTES = 15 * 1024 * 1024;
const MAX_ENTRIES = 400;
const MAX_ENTRY_BYTES = 12 * 1024 * 1024;
const MAX_ASSET_CHARS = 2_600_000;
const MAX_EXTERNAL_SHEETS = 3;

const MIME: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
};
const FONT: Record<string, string> = { woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf' };
const URL_RE = /url\(\s*(["']?)(.*?)\1\s*\)/gi;

type Entry = JSZip.JSZipObject;

const rawSize = (e: Entry) => (e as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize;

const extOf = (name: string) => (name.split(/[?#]/)[0].split('.').pop() ?? '').toLowerCase();
const baseName = (path: string) => path.split('/').pop() ?? path;
const dirOf = (path: string) => (path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : '');

function decodeURIComponentSafe(s: string) {
  try { return decodeURIComponent(s); } catch { return s; }
}

function joinPath(dir: string, ref: string): string {
  const clean = decodeURIComponentSafe(ref.split('#')[0].split('?')[0]);
  const parts = (clean.startsWith('/') ? clean : dir + clean).split('/');
  const out: string[] = [];
  for (const p of parts) {
    if (!p || p === '.') continue;
    if (p === '..') out.pop();
    else out.push(p);
  }
  return out.join('/');
}

const isExternal = (s: string) => /^(https?:)?\/\//i.test(s);

async function fetchExternalCss(href: string): Promise<string | null> {
  try {
    const full = href.startsWith('//') ? 'https:' + href : new URL(href).href;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    try {
      const r = await fetch(full, { signal: ctrl.signal });
      if (!r.ok) return null;
      const text = await r.text();
      return text.length <= 1024 * 1024 ? text : null;
    } finally {
      clearTimeout(t);
    }
  } catch {
    return null;
  }
}

export async function templateFromZip(file: File): Promise<TemplateDraft> {
  if (!/\.zip$/i.test(file.name)) throw new Error($t('Pilih berkas berformat .zip.'));
  if (file.size > MAX_ZIP_BYTES) throw new Error($t('ZIP terlalu besar (maksimal 15 MB).'));

  const { default: JSZipLib } = await import('jszip');
  let zip: JSZip;
  try {
    zip = await JSZipLib.loadAsync(file);
  } catch {
    throw new Error($t('ZIP tidak bisa dibuka. Pastikan berkasnya tidak rusak atau berkata sandi.'));
  }

  const w = new Warnings();
  const files = Object.values(zip.files).filter((f) => !f.dir && !/(^|\/)(__MACOSX|node_modules|\.git)\//.test(f.name) && !/(^|\/)\.DS_Store$/.test(f.name));
  if (files.length === 0) throw new Error($t('ZIP kosong.'));
  if (files.length > MAX_ENTRIES) throw new Error($t('Terlalu banyak berkas di dalam ZIP (maksimal {0}).', MAX_ENTRIES));

  const byLower = new Map<string, Entry>();
  files.forEach((f) => byLower.set(f.name.toLowerCase(), f));
  const lookup = (path: string) => byLower.get(path.toLowerCase());

  const readText = async (e: Entry) => {
    const s = rawSize(e);
    if (s !== undefined && s > MAX_ENTRY_BYTES) throw new Error($t('Berkas "{0}" terlalu besar setelah diekstrak.', e.name));
    return e.async('string');
  };

  const htmls = files.filter((f) => /\.html?$/i.test(f.name)).sort((a, b) => a.name.split('/').length - b.name.split('/').length);
  if (htmls.length === 0) throw new Error($t('Tidak ada berkas HTML di dalam ZIP.'));
  const main = htmls.find((f) => /(^|\/)index\.html?$/i.test(f.name)) ?? htmls[0];
  if (!/(^|\/)index\.html?$/i.test(main.name)) w.add($t('index.html tidak ditemukan, memakai "{0}"', main.name));
  if (htmls.length > 1) w.add($t('ZIP berisi {0} halaman HTML. Hanya "{1}" yang diimpor', htmls.length, main.name));
  const dir = dirOf(main.name);

  const doc = new DOMParser().parseFromString(await readText(main), 'text/html');
  applyLazySrc(doc);

  const reg = new AssetRegistry();
  const used = new Set<string>();
  const dataCache = new Map<string, string | null>();

  const loadDataUri = async (path: string): Promise<string | null> => {
    const e = lookup(path);
    if (!e) return null;
    const cacheKey = e.name.toLowerCase();
    if (dataCache.has(cacheKey)) return dataCache.get(cacheKey) ?? null;

    let uri: string | null = null;
    const ext = extOf(e.name);
    const size = rawSize(e);
    if (size === undefined || size <= MAX_ENTRY_BYTES) {
      if (ext === 'svg') {
        const text = await readText(e);
        if (text.length <= ASSET_LIMITS.image && /<svg[\s>]/i.test(text)) {
          uri = 'data:image/svg+xml;base64,' + (await readBase64(new Blob([text], { type: 'image/svg+xml' })));
        }
      } else if (MIME[ext]) {
        uri = await imageToDataUri(new Blob([await e.async('arraybuffer')], { type: MIME[ext] }), w, MAX_ASSET_CHARS);
      }
    }
    if (uri) {
      used.add(e.name);
      reg.hint(uri, baseName(e.name));
    }
    dataCache.set(cacheKey, uri);
    return uri;
  };

  const inlineCssUrls = async (css: string, cssDir: string): Promise<string> => {
    const stripped = css.replace(/@font-face\s*\{[^{}]*\}/gi, '');
    const refs = new Set<string>();
    for (const m of stripped.matchAll(URL_RE)) {
      const r = m[2].trim();
      if (r && !/^(data:|#)/i.test(r) && !isExternal(r)) refs.add(r);
    }
    const map = new Map<string, string>();
    for (const r of refs) {
      const ext = extOf(r);
      if (ext !== 'svg' && !MIME[ext]) { map.set(r, 'none'); continue; }
      const uri = await loadDataUri(joinPath(cssDir, r));
      if (uri) map.set(r, `url("${PENDING}${await reg.addDataUri(uri)}")`);
      else { w.add($t('Gambar yang dirujuk CSS tidak ada di dalam ZIP atau terlalu besar')); map.set(r, 'none'); }
    }
    return mapCssUrls(stripped, (ref) => map.get(ref) ?? 'none');
  };
  const dropUrl = () => 'none';

  /* Stylesheet */
  const sheets: string[] = [];
  let external = 0;
  for (const link of Array.from(doc.querySelectorAll('link[rel~="stylesheet"][href]'))) {
    const href = (link.getAttribute('href') ?? '').trim();
    if (!href) continue;
    if (isExternal(href)) {
      if (external++ >= MAX_EXTERNAL_SHEETS) { w.add($t('Stylesheet eksternal tambahan tidak dimuat')); continue; }
      const text = await fetchExternalCss(href);
      if (text === null) { w.add($t('Stylesheet eksternal tidak bisa diambil, tampilan bisa berbeda')); continue; }
      sheets.push(mapCssUrls(text, absolutizer(href.startsWith('//') ? 'https:' + href : href)));
    } else {
      const e = lookup(joinPath(dir, href));
      if (!e) { w.add($t('Stylesheet yang dirujuk tidak ada di dalam ZIP')); continue; }
      sheets.push(await inlineCssUrls(await readText(e), dirOf(e.name)));
    }
  }
  for (const st of Array.from(doc.querySelectorAll('style'))) st.textContent = await inlineCssUrls(st.textContent ?? '', dir);
  for (const el of Array.from(doc.querySelectorAll('[style]'))) el.setAttribute('style', await inlineCssUrls(el.getAttribute('style') ?? '', dir));

  /* Gambar di HTML */
  for (const img of Array.from(doc.querySelectorAll('img'))) {
    const src = (img.getAttribute('src') ?? '').trim();
    if (!src || /^data:/i.test(src) || isExternal(src)) continue;

    const e = lookup(joinPath(dir, src));
    if (!e) {
      w.add($t('Gambar yang dirujuk tidak ada di dalam ZIP'));
      img.removeAttribute('src');
      continue;
    }

    const ext = extOf(e.name);
    if (ext === 'svg') {
      const text = await readText(e);
      const parsed = new DOMParser().parseFromString(text, 'image/svg+xml');
      const svg = parsed.documentElement;
      if (svg && svg.localName === 'svg' && !parsed.querySelector('parsererror') && text.length <= LIMITS.svg) {
        const imported = doc.importNode(svg, true) as Element;
        const c = img.getAttribute('class');
        if (c) imported.setAttribute('class', c);
        ['width', 'height'].forEach((a) => { const v = img.getAttribute(a); if (v && !imported.getAttribute(a)) imported.setAttribute(a, v); });
        img.replaceWith(imported);
      } else {
        w.add($t('Gambar SVG yang terlalu besar atau tidak valid dilewati'));
        img.removeAttribute('src');
      }
      continue;
    }

    if (!MIME[ext]) {
      w.add($t('Format gambar yang belum didukung dilewati'));
      img.removeAttribute('src');
      continue;
    }
    const uri = await loadDataUri(e.name);
    if (!uri) {
      w.add($t('Gambar yang terlalu besar dan tidak bisa dikompres dilewati'));
      img.removeAttribute('src');
      continue;
    }
    img.setAttribute('src', uri);
  }

  /* Susun dan konversi */
  const { body, css, title } = packageDocument(doc, { sheets, mapUrl: dropUrl, w });
  if (!body.trim()) throw new Error($t('Halaman HTML di dalam ZIP tidak memiliki isi.'));

  const result = await importHtml(body, css);
  if (result.skipped.length) w.add($t('Elemen belum didukung dan dilewati: {0}', result.skipped.join(', ')));
  result.notes.forEach((n) => w.add(n));
  w.add($t('Skrip, animasi, dan interaksi dari halaman asli tidak ikut terbawa'));

  const suggestedName = (title || file.name.replace(/\.zip$/i, '')).slice(0, 100);
  const cleaned = cleanTree(ensureRoot(stripPendingOrigin(result.node), suggestedName), w, true);
  const payload = await externalize(cleaned, reg);
  const node = previewTree(payload, reg.list());

  let skipped = 0;
  let scripts = 0;
  for (const f of files) {
    if (f === main || used.has(f.name)) continue;
    const ext = extOf(f.name);
    let kind: AssetKind;
    let mime: string;
    if (ext === 'svg') { kind = 'image'; mime = 'image/svg+xml'; }
    else if (MIME[ext]) { kind = 'image'; mime = MIME[ext]; }
    else if (FONT[ext]) { kind = 'font'; mime = FONT[ext]; }
    else if (ext === 'js' || ext === 'mjs') { kind = 'script'; mime = 'text/javascript'; }
    else if (ext === 'css') { kind = 'style'; mime = 'text/css'; }
    else continue;

    const size = rawSize(f);
    if (size !== undefined && size > MAX_ENTRY_BYTES) { skipped++; continue; }
    let blob = new Blob([await f.async('arraybuffer')], { type: mime });
    if (kind === 'image' && ext !== 'svg' && blob.size > ASSET_LIMITS.image) {
      const small = await imageToDataUri(blob, w, MAX_ASSET_CHARS);
      if (!small) { skipped++; continue; }
      blob = await (await fetch(small)).blob();
    }
    if (await reg.addFile(blob, baseName(f.name), kind, mime)) { if (kind === 'script') scripts++; }
    else skipped++;
  }
  if (skipped) w.add($t('{0} berkas dilewati karena melebihi batas ukuran atau jumlah aset', skipped));
  if (scripts) w.add($t('File JavaScript disimpan sebagai aset untuk referensi. Tidak dijalankan di editor maupun hasil ekspor'));

  const assets = reg.list();
  const count = assertLimits(payload);
  const ex = extractWithPreview(payload, node, suggestedName);
  if (ex.skipped) w.add($t('{0} bagian terlalu besar untuk dijadikan komponen', ex.skipped));
  return { node, payload, assets, components: ex.items, count, warnings: w.list(), suggestedName, sourceType: 'zip' };
}
