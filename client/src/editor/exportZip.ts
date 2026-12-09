import { $t } from '../i18n/index';
const MIME_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/avif': 'avif',
  'image/x-icon': 'ico',
  'font/woff2': 'woff2', 
  'font/woff': 'woff', 
  'font/ttf': 'ttf', 
  'font/otf': 'otf', 
};

export interface ExportOptions {
  html: string;
  css: string;
  head?: string;
  title?: string;
  lang?: string;
  cssFile?: string; 
  assets?: AssetCollector;
}

export interface AssetFile {
  path: string;
  blob: Blob;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const decodeAttr = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

export function slugify(text: string, fallback = 'layzen-project'): string {
  const slug = String(text || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || fallback;
}

export async function replaceAsync(
  input: string,
  re: RegExp,
  fn: (m: RegExpMatchArray) => Promise<string>,
): Promise<string> {
  let out = '';
  let last = 0;
  for (const m of input.matchAll(re)) {
    const start = m.index ?? 0;
    out += input.slice(last, start) + (await fn(m));
    last = start + m[0].length;
  }
  return out + input.slice(last);
}

export const LIBRARY_ASSET = '/api/assets/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const isLibraryAsset = (src: string) => new RegExp(`^${LIBRARY_ASSET}$`).test(src);

function assetFileName(disposition: string | null, mime: string): string | null {
  const raw = disposition?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  if (!raw) return null;
  let name: string;
  try {
    name = decodeURIComponent(raw);
  } catch {
    name = raw;
  }
  name = name.replace(/[^\w.\- ]+/g, '_').replace(/^\.+/, '').slice(0, 100);
  if (!name) return null;
  return /\.[a-z0-9]{2,5}$/i.test(name) ? name : `${name}.${MIME_EXT[mime] ?? 'bin'}`;
}

export type AssetCollector = ReturnType<typeof createAssetCollector>;

export function createAssetCollector() {
  const cache = new Map<string, string>();
  const files: AssetFile[] = [];
  const taken = new Set<string>();
  let counter = 0;

  async function resolve(src: string): Promise<string> {
    const hit = cache.get(src);
    if (hit) return hit;
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error($t('HTTP {0}', res.status));
      const blob = await res.blob();
      counter += 1;
      const own = isLibraryAsset(src) ? assetFileName(res.headers.get('content-disposition'), blob.type) : null;
      const isFont = /font|woff|opentype|truetype/i.test(blob.type) || /\.(woff2?|ttf|otf)$/i.test(own ?? '');
      let file = `${isFont ? 'font' : 'image'}-${counter}.${MIME_EXT[blob.type] ?? 'bin'}`;
      if (own) file = taken.has(own.toLowerCase()) ? `${counter}-${own}` : own;
      taken.add(file.toLowerCase());
      const path = `assets/${isFont ? 'fonts' : 'images'}/${file}`;
      files.push({ path, blob });
      cache.set(src, path);
      return path;
    } catch {
      cache.set(src, src);
      return src;
    }
  }

  return { resolve, files };
}

export async function buildProjectFiles({
  html,
  css,
  head = '', // baru
  title = 'Website',
  lang = 'id',
  cssFile = 'style.css',
  assets: sharedAssets,
}: ExportOptions) {
  const assets = sharedAssets ?? createAssetCollector();

  const bodyHtml = await replaceAsync(
    html,
    new RegExp(`(<img\\b[^>]*?\\ssrc=")((?:data|blob):[^"]+|${LIBRARY_ASSET})(")`, 'gi'),
    async (m) => m[1] + escapeHtml(await assets.resolve(decodeAttr(m[2]))) + m[3],
  );

  const styleCss =
    (
      await replaceAsync(
        css,
        new RegExp(`url\\((['"]?)((?:data|blob):[^'")]+|${LIBRARY_ASSET})\\1\\)`, 'gi'),
        async (m) => `url(${m[1]}${await assets.resolve(m[2])}${m[1]})`,
      )
    ).trim() + '\n';

  const indexHtml = `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
${head}
<link rel="stylesheet" href="${escapeHtml(cssFile)}" />
</head>
<body>
${bodyHtml}
</body>
</html>
`;

  return { indexHtml, styleCss, assets: assets.files };
}

export async function createProjectZip(options: ExportOptions): Promise<Blob> {
  const { indexHtml, styleCss, assets } = await buildProjectFiles(options);
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  zip.file('index.html', indexHtml);
  zip.file('style.css', styleCss);
  assets.forEach(({ path, blob }) => zip.file(path, blob));
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

export async function downloadProjectZip(options: ExportOptions): Promise<void> {
  const blob = await createProjectZip(options);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugify(options.title ?? '')}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface SitePage {
  slug: string;
  title: string;
  html: string;
  css: string;
  head?: string;
}

export async function createSiteZip(pages: SitePage[], projectTitle: string): Promise<Blob> {
  const assets = createAssetCollector();
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const p of pages) {
    const out = await buildProjectFiles({
      html: p.html,
      css: p.css,
      head: p.head,
      title: p.slug === 'index' ? projectTitle : `${p.title} | ${projectTitle}`,
      cssFile: `${p.slug}.css`,
      assets,
    });
    zip.file(`${p.slug}.html`, out.indexHtml);
    zip.file(`${p.slug}.css`, out.styleCss);
  }
  assets.files.forEach(({ path, blob }) => zip.file(path, blob));
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

export async function downloadSiteZip(pages: SitePage[], projectTitle: string): Promise<void> {
  const blob = await createSiteZip(pages, projectTitle);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugify(projectTitle)}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
