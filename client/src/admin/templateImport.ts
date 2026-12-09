import type { Node } from '../editor/types';
import type { ComponentDraft } from './extractComponents';
import { safeCssValue } from '../editor/cssSafe';
import { $t } from '../i18n/index';

export type AssetKind = 'image' | 'font' | 'script' | 'style';

export interface DraftAsset {
  key: string;
  name: string;
  kind: AssetKind;
  mime: string;
  size: number;
  data: string;
  width?: number;
  height?: number;
}

export interface TemplateDraft {
  node: Node;
  payload: Node;
  assets: DraftAsset[];
  components: ComponentDraft[];
  count: number;
  warnings: string[];
  suggestedName: string;
  sourceType: 'url' | 'zip';
  sourceUrl?: string;
}

export const ASSET_LIMITS = {
  image: 2 * 1024 * 1024,
  font: 2 * 1024 * 1024,
  script: 512 * 1024,
  style: 1024 * 1024,
  total: 20 * 1024 * 1024,
  count: 150,
} as const;

export const PENDING = '/api/assets/pending/';

export const LIMITS = {
  nodes: 2000,
  depth: 40,
  src: 300000,
  text: 5000,
  alt: 500,
  href: 2000,
  svg: 50000,
  name: 100,
  styleCount: 200,
  payload: 11_000_000,
} as const;

/* Peringatan */

export class Warnings {
  private m = new Map<string, number>();
  add(msg: string, n = 1) {
    this.m.set(msg, (this.m.get(msg) ?? 0) + n);
  }
  list(): string[] {
    return [...this.m].map(([k, v]) => (v > 1 ? `${k} (${v}×)` : k));
  }
}

/* CSS */

export { safeCssValue } from '../editor/cssSafe';

export type UrlMapper = (ref: string) => string;

export function mapCssUrls(css: string, map: UrlMapper): string {
  return css.replace(/url\(\s*(["']?)(.*?)\1\s*\)/gi, (whole, _q: string, ref: string) => {
    const r = ref.trim();
    if (!r || /^(data:|#)/i.test(r) || /^https?:\/\//i.test(r)) return whole;
    return map(r);
  });
}

const cssUrl = (href: string) => `url("${href.replace(/"/g, '%22')}")`;

// Untuk halaman dari link: url relatif diubah menjadi alamat penuh dari situs asal.
export const absolutizer = (base: string): UrlMapper => (ref) => {
  try {
    const u = new URL(ref, base);
    return u.protocol === 'http:' || u.protocol === 'https:' ? cssUrl(u.href) : 'none';
  } catch {
    return 'none';
  }
};

// CSS dari pihak lain dibersihkan sebelum dimasukkan ke iframe pengolah.
export function cleanCss(css: string, w: Warnings): string {
  let out = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const before = out;
  out = out.replace(/@import\s+[^;]*;?/gi, '');
  if (out !== before) w.add($t('@import pada CSS tidak diikuti'));
  out = out.replace(/@font-face\s*\{[^{}]*\}/gi, '');
  out = out.replace(/</g, ' ');
  out = out.replace(/expression\s*\(|javascript:|vbscript:|behavior\s*:|-moz-binding/gi, 'x');
  return out;
}

/* Dokumen */

export function applyLazySrc(doc: Document) {
  doc.querySelectorAll('img[data-src]').forEach((img) => {
    const ds = img.getAttribute('data-src');
    const s = img.getAttribute('src') ?? '';
    if (ds && (!s || s.startsWith('data:image/gif') || s.startsWith('data:image/svg') || /placeholder|blank|spacer/i.test(s))) {
      img.setAttribute('src', ds);
    }
  });
}

interface PackageOptions {
  sheets: string[];
  mapUrl: UrlMapper;
  baseUrl?: string;
  w: Warnings;
}

const REMOVE = 'style, link, script, noscript, template, base, meta, title';

// Mengubah dokumen menjadi potongan <body> + CSS yang siap diberikan ke importHtml.
export function packageDocument(doc: Document, o: PackageOptions): { body: string; css: string; title: string } {
  const title = (doc.querySelector('title')?.textContent ?? '').replace(/\s+/g, ' ').trim();

  const inline: string[] = [];
  doc.querySelectorAll('style').forEach((st) => inline.push(mapCssUrls(st.textContent ?? '', o.mapUrl)));
  doc.querySelectorAll(REMOVE).forEach((el) => el.remove());

  doc.querySelectorAll('[style]').forEach((el) => {
    el.setAttribute('style', mapCssUrls(el.getAttribute('style') ?? '', o.mapUrl));
  });

  if (o.baseUrl) {
    const base = o.baseUrl;
    doc.querySelectorAll('img').forEach((img) => {
      const s = (img.getAttribute('src') ?? '').trim();
      if (!s || /^data:/i.test(s)) return;
      try {
        const u = new URL(s, base);
        if (u.protocol === 'http:' || u.protocol === 'https:') img.setAttribute('src', u.href);
        else img.removeAttribute('src');
      } catch {
        img.removeAttribute('src');
      }
    });
    doc.querySelectorAll('a[href]').forEach((a) => {
      const h = (a.getAttribute('href') ?? '').trim();
      if (!h || h.startsWith('#') || /^(mailto:|tel:)/i.test(h)) return;
      try {
        const u = new URL(h, base);
        a.setAttribute('href', u.protocol === 'http:' || u.protocol === 'https:' ? u.href : '#');
      } catch {
        a.setAttribute('href', '#');
      }
    });
  }

  const css = cleanCss([...o.sheets, ...inline].join('\n'), o.w);
  return { body: doc.body.outerHTML, css, title };
}

/* Gambar */

const readAsDataUrl = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error($t('Gagal membaca gambar.')));
    r.readAsDataURL(b);
  });

const IMG_TYPES = /^image\/(png|jpe?g|gif|webp)$/;

export async function imageToDataUri(blob: Blob, w: Warnings, maxChars: number = LIMITS.src): Promise<string | null> {
  if (!IMG_TYPES.test(blob.type)) return null;
  const direct = await readAsDataUrl(blob);
  if (direct.length <= maxChars) return direct;

  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(blob);
  } catch {
    return null;
  }
  try {
    let scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    let q = 0.82;
    for (let i = 0; i < 7; i++) {
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(bmp.width * scale));
      cv.height = Math.max(1, Math.round(bmp.height * scale));
      cv.getContext('2d')?.drawImage(bmp, 0, 0, cv.width, cv.height);
      const out = await new Promise<Blob | null>((res) => cv.toBlob(res, 'image/webp', q));
      if (out && IMG_TYPES.test(out.type)) {
        const uri = await readAsDataUrl(out);
        if (uri.length <= maxChars) {
          w.add($t('Gambar besar diperkecil dan dikompres agar muat'));
          return uri;
        }
      }
      scale *= 0.75;
      q = Math.max(0.5, q - 0.08);
    }
    return null;
  } finally {
    bmp.close();
  }
}

const STYLE_KEY_RE = /^[a-zA-Z]{1,40}$/;
export const DATA_URI_RE = /data:image\/(?:png|jpe?g|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=]+/g;
const SRC_RE = /^(https?:\/\/|\/(?!\/)|data:image\/(png|jpe?g|gif|webp);base64,)/i;

// Membuang apa pun yang akan ditolak validator server, dan mencatatnya sebagai peringatan.
// Mengembalikan false jika node itu sendiri harus dibuang (misalnya ikon SVG yang terlalu besar).
function clean(n: Node, w: Warnings, keepData: boolean): boolean {
  if (n.name && n.name.length > LIMITS.name) n.name = n.name.slice(0, LIMITS.name);

  if (n.styles) {
    const keep: Record<string, string> = {};
    let kept = 0;
    for (const [k, v] of Object.entries(n.styles)) {
      const probe = keepData ? v.replace(DATA_URI_RE, '/x') : v;
      if (!STYLE_KEY_RE.test(k) || !safeCssValue(probe)) {
        w.add($t('Properti gaya yang terlalu besar atau tidak aman dilewati (misalnya gambar latar dari CSS)'));
        continue;
      }
      if (kept >= LIMITS.styleCount) continue;
      keep[k] = v;
      kept++;
    }
    n.styles = keep;
  }

  if (n.props) {
    const p = n.props;
    if (p.text && p.text.length > LIMITS.text) {
      p.text = p.text.slice(0, LIMITS.text);
      w.add($t('Teks yang terlalu panjang dipotong'));
    }
    if (p.alt && p.alt.length > LIMITS.alt) p.alt = p.alt.slice(0, LIMITS.alt);
    if (p.href && p.href.length > LIMITS.href) p.href = '#';
    const dataSrc = keepData && /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(p.src ?? '');
    if (p.src !== undefined && p.src !== '' && !dataSrc && (p.src.length > LIMITS.src || !SRC_RE.test(p.src))) {
      w.add($t('Gambar dengan alamat atau ukuran yang tidak didukung dilewati'));
      p.src = '';
    }
    if (p.svg !== undefined && p.svg.length > LIMITS.svg) {
      w.add($t('Ikon SVG yang terlalu besar dilewati'));
      return false;
    }
  }

  if (n.children) n.children = n.children.filter((c) => clean(c, w, keepData));
  return true;
}

export function cleanTree(root: Node, w: Warnings, keepData = false): Node {
  clean(root, w, keepData);
  return root;
}

export function assertLimits(root: Node): number {
  let count = 0;
  const stack: [Node, number][] = [[root, 1]];
  while (stack.length) {
    const [n, d] = stack.pop()!;
    if (++count > LIMITS.nodes) throw new Error($t('Halaman terlalu kompleks (lebih dari {0} elemen). Coba halaman yang lebih sederhana.', LIMITS.nodes));
    if (d > LIMITS.depth) throw new Error($t('Susunan halaman terlalu dalam (lebih dari {0} tingkat).', LIMITS.depth));
    for (const c of n.children ?? []) stack.push([c, d + 1]);
  }
  const size = JSON.stringify(root).length;
  if (size > LIMITS.payload) {
    throw new Error($t('Hasil impor terlalu besar ({0} MB). Kurangi jumlah atau ukuran gambar.', (size / 1e6).toFixed(1)));
  }
  return count;
}

// Hasil importHtml berupa satu node akar apa pun. Server mewajibkan akar bertipe container.
export function ensureRoot(node: Node, name: string): Node {
  if (node.type === 'container') return { ...node, id: 'root', name: name || node.name || 'Halaman' };
  return { id: 'root', type: 'container', name: name || 'Halaman', styles: {}, children: [node] };
}

/* Aset */

// Kunci pendek dari isi berkas, dipakai untuk membuang duplikat dan sebagai rujukan sementara.
async function hashKey(text: string): Promise<string> {
  try {
    if (globalThis.crypto?.subtle) {
      const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(d).slice(0, 10), (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    /* konteks tidak aman (http biasa): pakai cadangan di bawah */
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 + c, 2246822519) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0') + text.length.toString(16);
}

export const readBase64 = async (b: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(new Error($t('Gagal membaca berkas.')));
    r.readAsDataURL(b);
  });

const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg' };

async function measure(blob: Blob): Promise<{ width?: number; height?: number }> {
  if (blob.type === 'image/svg+xml') return {};
  try {
    const bmp = await createImageBitmap(blob);
    const d = { width: bmp.width, height: bmp.height };
    bmp.close();
    return d;
  } catch {
    return {};
  }
}

export class AssetRegistry {
  private items = new Map<string, DraftAsset>();
  private hints = new Map<string, string>();
  private anon = 0;
  bytes = 0;

  hint(uri: string, name: string) {
    this.hints.set(uri, name);
  }

  private take(a: DraftAsset) {
    if (this.items.size >= ASSET_LIMITS.count) throw new Error($t('Terlalu banyak aset (maksimal {0}).', ASSET_LIMITS.count));
    if (this.bytes + a.size > ASSET_LIMITS.total) throw new Error($t('Total ukuran aset melebihi 20 MB. Kurangi gambar di dalam ZIP.'));
    this.items.set(a.key, a);
    this.bytes += a.size;
  }

  // Gambar yang dipakai halaman (dari data URI)
  async addDataUri(uri: string): Promise<string> {
    const m = uri.match(/^data:(image\/(?:png|jpe?g|gif|webp|svg\+xml));base64,(.+)$/);
    if (!m) throw new Error($t('Format gambar tidak dikenali.'));
    const mime = m[1] === 'image/jpg' ? 'image/jpeg' : m[1];
    const key = await hashKey(m[2]);
    if (!this.items.has(key)) {
      const blob = await (await fetch(uri)).blob();
      const hinted = this.hints.get(uri);
      let name = hinted ?? $t('gambar-{0}.{1}', ++this.anon, EXT[mime] ?? 'png');
      const ext = (name.split('.').pop() ?? '').toLowerCase();
      const want = EXT[mime];
      if (hinted && want && ext !== want && !(want === 'jpg' && ext === 'jpeg')) name = name.replace(/\.[^.]+$/, '') + '.' + want;
      this.take({ key, name, kind: 'image', mime, size: blob.size, data: m[2], ...(await measure(blob)) });
    }
    return key;
  }

  // Berkas yang tidak dirujuk halaman (gambar lain, font, skrip, CSS). Dilewati bila melebihi batas.
  async addFile(blob: Blob, name: string, kind: AssetKind, mime: string): Promise<boolean> {
    if (blob.size > ASSET_LIMITS[kind] || this.items.size >= ASSET_LIMITS.count || this.bytes + blob.size > ASSET_LIMITS.total) return false;
    const data = await readBase64(blob);
    const key = await hashKey(data + '|' + name);
    if (this.items.has(key)) return true;
    const typed = blob.type === mime ? blob : new Blob([blob], { type: mime });
    this.take({ key, name, kind, mime, size: blob.size, data, ...(kind === 'image' ? await measure(typed) : {}) });
    return true;
  }

  list(): DraftAsset[] {
    return [...this.items.values()];
  }
}

// Mengganti semua data URI gambar di Project dengan rujukan sementara ke aset.
export async function externalize(node: Node, reg: AssetRegistry): Promise<Node> {
  const json = JSON.stringify(node);
  const uris = [...new Set(json.match(DATA_URI_RE) ?? [])];
  if (uris.length === 0) return node;
  const keys = new Map<string, string>();
  for (const u of uris) keys.set(u, await reg.addDataUri(u));
  return JSON.parse(json.replace(DATA_URI_RE, (u) => PENDING + keys.get(u))) as Node;
}

/* Rujukan aset: pratinjau dan pembersihan */

export function stripPendingOrigin(node: Node): Node {
  const abs = new URL(PENDING, document.baseURI).href;
  const json = JSON.stringify(node);
  return json.includes(abs) ? (JSON.parse(json.split(abs).join(PENDING)) as Node) : node;
}

export function previewTree(payload: Node, assets: DraftAsset[]): Node {
  const byKey = new Map(assets.map((a) => [a.key, `data:${a.mime};base64,${a.data}`]));
  const json = JSON.stringify(payload);
  if (!json.includes(PENDING)) return payload;
  return JSON.parse(json.replace(/\/api\/assets\/pending\/([a-z0-9]{6,40})/g, (m, k: string) => byKey.get(k) ?? m)) as Node;
}
