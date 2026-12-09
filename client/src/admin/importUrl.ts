import { importHtml } from '../editor/htmlImport';
import { adm } from './adminApi';
import {
  Warnings, absolutizer, applyLazySrc, assertLimits, cleanTree, ensureRoot, mapCssUrls, packageDocument,
} from './templateImport';
import { extractComponents } from './extractComponents';
import type { TemplateDraft } from './templateImport';
import { $t } from '../i18n/index';

interface PageResponse {
  finalUrl: string;
  title: string;
  html: string;
  stylesheets: { url: string; css: string }[];
  warnings: string[];
}

const hostOf = (u: string) => {
  try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'Template'; }
};

// Server mengambil HTML dan stylesheet (dengan perlindungan SSRF), browser mengubahnya menjadi template.
export async function templateFromUrl(rawUrl: string): Promise<TemplateDraft> {
  let url = rawUrl.trim();
  if (!url) throw new Error($t('Masukkan link halaman yang ingin diimpor.'));
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  try {
    new URL(url);
  } catch {
    throw new Error($t('Link tidak valid.'));
  }

  const page = await adm<PageResponse>('/template-import/url', { method: 'POST', body: { url } });
  const w = new Warnings();
  page.warnings.forEach((m) => w.add(m));

  const doc = new DOMParser().parseFromString(page.html, 'text/html');
  applyLazySrc(doc);

  let base = page.finalUrl;
  const baseHref = doc.querySelector('base')?.getAttribute('href');
  if (baseHref) {
    try { base = new URL(baseHref, page.finalUrl).href; } catch { /* abaikan */ }
  }

  const sheets = page.stylesheets.map((s) => mapCssUrls(s.css, absolutizer(s.url)));
  const { body, css } = packageDocument(doc, { sheets, mapUrl: absolutizer(base), baseUrl: base, w });

  const result = await importHtml(body, css);
  if (result.skipped.length) w.add($t('Elemen belum didukung dan dilewati: {0}', result.skipped.join(', ')));
  result.notes.forEach((n) => w.add(n));
  w.add($t('Gambar tetap memakai alamat dari situs asal. Unggah ulang lewat editor jika ingin disimpan di Layzen'));
  w.add($t('Skrip, animasi, dan interaksi dari halaman asli tidak ikut terbawa'));

  const suggestedName = (page.title || hostOf(page.finalUrl)).slice(0, 100);
  const node = cleanTree(ensureRoot(result.node, suggestedName), w);
  const count = assertLimits(node);

  const ex = extractComponents(node, suggestedName);
  if (ex.skipped) w.add($t('{0} bagian terlalu besar untuk dijadikan komponen', ex.skipped));
  return { node, payload: node, assets: [], components: ex.items, count, warnings: w.list(), suggestedName, sourceType: 'url', sourceUrl: page.finalUrl };
}
