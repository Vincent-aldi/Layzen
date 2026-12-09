import type { Node } from './types';
import { api } from '../api';
import { $t } from '../i18n/index';

export interface FontDef {
  name: string;
  value: string;
  google: boolean;
  weights: string;
}

export interface CustomFont {
  id: string;
  family: string;
  source: 'google' | 'upload';
  weight?: string;
  assetId?: string;                                     
  format?: 'woff2' | 'woff' | 'truetype' | 'opentype'; 
}

/* ---------- Font bawaan ---------- */

export const DEFAULT_WEIGHTS = '400;500;600;700';

export const FONTS: FontDef[] = [
  { name: 'Inter',             value: "'Inter', sans-serif",             google: true,  weights: '400;500;600;700;800' },
  { name: 'Poppins',           value: "'Poppins', sans-serif",           google: true,  weights: '400;500;600;700;800' },
  { name: 'Roboto',            value: "'Roboto', sans-serif",            google: true,  weights: '400;500;700;900' },
  { name: 'Montserrat',        value: "'Montserrat', sans-serif",        google: true,  weights: '400;500;600;700;800' },
  { name: 'Plus Jakarta Sans', value: "'Plus Jakarta Sans', sans-serif", google: true,  weights: '400;500;600;700;800' },
  { name: 'Playfair Display',  value: "'Playfair Display', serif",       google: true,  weights: '400;500;600;700;800' },
  { name: 'Merriweather',      value: "'Merriweather', serif",           google: true,  weights: '400;700;900' },
  { name: 'JetBrains Mono',    value: "'JetBrains Mono', monospace",     google: true,  weights: '400;500;700' },
  { name: 'Arial',             value: 'Arial, Helvetica, sans-serif',    google: false, weights: '' },
  { name: 'Georgia',           value: 'Georgia, serif',                  google: false, weights: '' },
];

/* ---------- Validasi & nilai ---------- */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Nama font masuk ke CSS dan URL, jadi harus dibatasi ketat
export const isSafeFamily = (s: string) => /^[A-Za-z0-9][A-Za-z0-9 -]{0,39}$/.test(s);
export const familyValue = (f: { family: string }) => `'${f.family}', sans-serif`;

/* ---------- Google Fonts ---------- */

export const googleUrl = (name: string, weights: string) =>
  `https://fonts.googleapis.com/css2?family=${name.replace(/ /g, '+')}${weights ? ':wght@' + weights : ''}&display=swap`;

const loadSheet = (href: string) =>
  new Promise<boolean>((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = () => resolve(true);
    link.onerror = () => { link.remove(); resolve(false); };
    document.head.appendChild(link);
  });

const loaded = new Set<string>();

export async function loadGoogle(name: string, weights = DEFAULT_WEIGHTS): Promise<boolean> {
  if (loaded.has(name)) return true;
  const ok = await loadSheet(googleUrl(name, weights));
  if (ok) loaded.add(name);
  return ok;
}

export async function probeGoogle(name: string): Promise<string | null> {
  if (await loadGoogle(name, DEFAULT_WEIGHTS)) return DEFAULT_WEIGHTS;
  if (await loadGoogle(name, '')) return '';
  return null;
}

export function loadFont(value: string) {
  const f = FONTS.find((x) => x.value === value);
  if (f?.google) void loadGoogle(f.name, f.weights);
}

/* ---------- Font hasil upload (@font-face) ---------- */

export function fontFaceCss(custom: CustomFont[], used?: Set<string>): string {
  return custom
    .filter((f) => f.source === 'upload' && f.assetId && UUID.test(f.assetId) && isSafeFamily(f.family))
    .filter((f) => !used || used.has(familyValue(f)))
    .map(
      (f) =>
        `@font-face {\n  font-family: '${f.family}';\n  src: url('/api/assets/${f.assetId}') format('${f.format ?? 'woff2'}');\n` +
        `  font-weight: ${f.weight ?? '100 900'};\n  font-display: swap;\n}`
    )
    .join('\n\n');
}

// Suntik @font-face ke editor
export function applyFontFaces(custom: CustomFont[]) {
  let el = document.getElementById('layzen-font-faces') as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement('style');
    el.id = 'layzen-font-faces';
    document.head.appendChild(el);
  }
  el.textContent = fontFaceCss(custom);
}

export interface LibFont { id: string; name: string; mime: string; mine: boolean }


export function fontFormat(name: string, mime = ''): CustomFont['format'] {
  const ext = name.split('.').pop()?.toLowerCase();
  if (ext === 'woff2' || mime.includes('woff2')) return 'woff2';
  if (ext === 'woff' || mime.includes('woff')) return 'woff';
  if (ext === 'otf' || mime.includes('otf') || mime.includes('opentype')) return 'opentype';
  return 'truetype';
}

export const familyFromFileName = (name: string) =>
  name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9 -]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);

const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(new Error($t('Gagal membaca berkas')));
    r.readAsDataURL(file);
  });

type FontRow = { id: string; name: string; mime: string };

export async function listFonts(): Promise<LibFont[]> {
  const [lib, mine] = await Promise.all([
    api<{ items: FontRow[] }>('/assets?kind=font&per=60'),
    api<FontRow[]>('/my-assets/fonts').catch(() => [] as FontRow[]),
  ]);
  return [
    ...mine.map((f) => ({ id: f.id, name: f.name, mime: f.mime, mine: true })),
    ...lib.items.map((f) => ({ id: f.id, name: f.name, mime: f.mime, mine: false })),
  ];
}

export async function uploadFont(file: File): Promise<{ id: string; mime: string }> {
  if (!/\.(woff2?|ttf|otf)$/i.test(file.name)) throw new Error($t('Gunakan berkas .woff2, .woff, .ttf, atau .otf'));
  if (file.size > 2 * 1024 * 1024) throw new Error($t('Ukuran berkas maksimal 2 MB'));
  return api<{ id: string; mime: string }>('/my-assets/fonts', {
    method: 'POST',
    body: { name: file.name, data: await toBase64(file) },
  });
}

/* ---------- Font yang dipakai desain ---------- */

export function usedValues(root: Node): Set<string> {
  const out = new Set<string>();
  const walk = (n: Node) => {
    for (const s of [n.styles, n.responsive?.tablet?.styles, n.responsive?.mobile?.styles]) {
      if (s?.fontFamily) out.add(s.fontFamily);
    }
    n.children?.forEach(walk);
  };
  walk(root);
  return out;
}

export function usedGoogle(root: Node, custom: CustomFont[] = []): { name: string; weights: string }[] {
  const used = usedValues(root);
  const map = new Map<string, string>();
  for (const f of FONTS) if (f.google && used.has(f.value)) map.set(f.name, f.weights);
  for (const f of custom) {
    if (f.source === 'google' && used.has(familyValue(f))) map.set(f.family, f.weight ?? DEFAULT_WEIGHTS);
  }
  return [...map].map(([name, weights]) => ({ name, weights }));
}

export function fontLinks(root: Node, custom: CustomFont[] = []): string {
  const list = usedGoogle(root, custom);
  if (!list.length) return '';
  return [
    '<link rel="preconnect" href="https://fonts.googleapis.com" />',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />',
    ...list.map((f) => `<link rel="stylesheet" href="${googleUrl(f.name, f.weights)}" />`),
  ].join('\n');
}

export function fontImports(root: Node, custom: CustomFont[] = []): string {
  return usedGoogle(root, custom)
    .map((f) => `@import url('${googleUrl(f.name, f.weights)}');`)
    .join('\n');
}