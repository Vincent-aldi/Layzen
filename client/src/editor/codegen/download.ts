import type { IRNode } from '../generator';
import { LIBRARY_ASSET, createAssetCollector, replaceAsync, slugify } from '../exportZip';
import { emit, type Parts } from './emit';
import { guideFor, guideMarkdown } from './guides';
import { TARGETS, type CodeOptions, type TargetId } from './types';

const isLocal = (src: string) => new RegExp(`^(?:(?:data|blob):|${LIBRARY_ASSET}$)`).test(src);

// Unduh gambar/font yang dipakai desain, lalu ganti alamatnya menjadi jalur berkas di dalam proyek.
async function localize(parts: Parts, prefix: string) {
  const collector = createAssetCollector();
  const toLocal = async (src: string) => {
    const path = await collector.resolve(src);
    return path.startsWith('assets/') ? prefix + path : path;
  };

  async function walk(n: IRNode): Promise<IRNode> {
    const next: IRNode = { ...n, children: await Promise.all(n.children.map(walk)) };
    if (n.kind === 'img' && n.src && isLocal(n.src)) next.src = await toLocal(n.src);
    return next;
  }

  const re = (body: string) => new RegExp(`url\\((['"]?)(${body})\\1\\)`, 'gi');
  const fixCss = (css: string) =>
    replaceAsync(css, re(`(?:data|blob):[^'")]+|${LIBRARY_ASSET}`), async (m) => `url(${m[1]}${await toLocal(m[2])}${m[1]})`);

  const localized: Parts = {
    ...parts,
    tree: parts.tree ? await walk(parts.tree) : null,
    rules: await fixCss(parts.rules),
    faces: await fixCss(parts.faces),
  };
  return { parts: localized, assets: collector.files };
}

export async function downloadCodeZip(target: TargetId, parts: Parts, options: CodeOptions): Promise<void> {
  const info = TARGETS.find((t) => t.id === target)!;
  const probe = emit(target, parts, options);
  const { parts: local, assets } = await localize(parts, probe.assetUrl);
  const out = emit(target, local, options);

  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  out.files.forEach((f) => zip.file(f.path, f.content));
  assets.forEach((a) => zip.file(out.assetRoot + a.path, a.blob));
  zip.file(
    'PANDUAN.md',
    guideMarkdown(guideFor(target, options, out.files.map((f) => f.path).concat(assets.length ? [`${out.assetRoot}assets/…`] : [])), info.label),
  );

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugify(options.title)}-${target}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
