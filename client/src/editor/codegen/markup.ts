import type { IRNode } from '../generator';

// Dialek markup. Kelas bisa ditulis `class` atau `className`, dan tiap framework punya karakter
// khusus (kurung kurawal, @) yang harus di-escape agar tidak dianggap sintaks template.
export type Dialect = 'html' | 'jsx' | 'vue' | 'svelte' | 'astro' | 'angular';

const BRACES = new Set<Dialect>(['jsx', 'vue', 'svelte', 'astro', 'angular']);

export function escText(s: string, d: Dialect): string {
  let out = String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (d === 'jsx') out = out.replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  if (BRACES.has(d)) out = out.replace(/\{/g, '&#123;').replace(/\}/g, '&#125;');
  if (d === 'angular') out = out.replace(/@/g, '&#64;');
  return out;
}

export function escAttr(s: string, d: Dialect): string {
  let out = String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (BRACES.has(d)) out = out.replace(/\{/g, '&#123;').replace(/\}/g, '&#125;');
  return out;
}

// SVG sudah dibersihkan (cleanSvg), bentuknya pasti `<tag nama="nilai">`. JSX butuh nama atribut camelCase.
const OPEN_TAG = /<([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"]*")*)\s*>/g;
const ATTR = /([\w:-]+)="([^"]*)"/g;

function jsxAttrName(n: string): string {
  if (/^(aria|data)-/.test(n)) return n;
  if (n === 'class') return 'className';
  return n.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
}

export function svgFor(markup: string, d: Dialect): string {
  if (d === 'html' || d === 'vue') return markup;
  return markup.replace(OPEN_TAG, (_m, tag: string, attrs: string) => {
    const out = attrs.replace(ATTR, (_a, name: string, value: string) => {
      const v = value.replace(/\{/g, '&#123;').replace(/\}/g, '&#125;');
      return `${d === 'jsx' ? jsxAttrName(name) : name}="${v}"`;
    });
    return `<${tag}${out}>`;
  });
}

export function writeMarkup(n: IRNode, d: Dialect, depth: number): string {
  const pad = '  '.repeat(depth);
  const cls = d === 'jsx' ? 'className' : 'class';

  if (n.kind === 'ref') return `${pad}<${n.ref} />`;
  if (n.kind === 'svg') return `${pad}<span ${cls}="${n.cls}">${svgFor(n.svg ?? '', d)}</span>`;
  if (n.kind === 'img') {
    return `${pad}<img ${cls}="${n.cls}" src="${escAttr(n.src ?? '', d)}" alt="${escAttr(n.alt ?? '', d)}" />`;
  }

  const open = `<${n.tag} ${cls}="${n.cls}"` + (n.tag === 'a' ? ` href="${escAttr(n.href ?? '#', d)}"` : '') + '>';
  if (n.children.length) {
    const kids = n.children.map((c) => writeMarkup(c, d, depth + 1)).join('\n');
    return `${pad}${open}\n${kids}\n${pad}</${n.tag}>`;
  }
  return `${pad}${open}${escText(n.text ?? '', d)}</${n.tag}>`;
}

/* ---------- JavaScript / TypeScript: membangun DOM lewat kode ---------- */

const q = (s: string) =>
  "'" +
  String(s ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029') +
  "'";

export function writeJs(n: IRNode, depth: number): string {
  const pad = '  '.repeat(depth);
  if (n.kind === 'svg') return `${pad}icon(${q(n.cls)}, ${q(n.svg ?? '')})`;
  if (n.kind === 'img') return `${pad}h('img', ${q(n.cls)}, { src: ${q(n.src ?? '')}, alt: ${q(n.alt ?? '')} })`;

  const attrs = n.tag === 'a' ? `{ href: ${q(n.href ?? '#')} }` : 'null';
  const head = `h(${q(n.tag)}, ${q(n.cls)}`;
  if (n.children.length) {
    const kids = n.children.map((c) => writeJs(c, depth + 1) + ',').join('\n');
    return `${pad}${head}, ${attrs}, [\n${kids}\n${pad}])`;
  }
  if (n.text) return `${pad}${head}, ${attrs}, ${q(n.text)})`;
  return attrs === 'null' ? `${pad}${head})` : `${pad}${head}, ${attrs})`;
}
