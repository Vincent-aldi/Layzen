import type { Breakpoint, Node } from './types';
import { resolveTag, safeHref } from './tags';
import { cleanSvg } from './svgSafe';
import { effectiveStyles } from './layoutStyles';
import { resolveAt, BREAKPOINT_MAX } from './responsive';
import { fontFaceCss, fontLinks, usedValues, type CustomFont } from './fonts';

export const RESET = `* { box-sizing: border-box; }
body { margin: 0; font-family: sans-serif; }
button { font-family: inherit; }
img { max-width: 100%; height: auto; }`;

type Css = Record<string, string>;

function escapeHtml(s = ''): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toKebab(s: string): string {
  return s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
}

function cssAt(node: Node, bp: Breakpoint): { css: Css; hidden: boolean } {
  const hidden = resolveAt(node, bp).hidden;
  const css = effectiveStyles(node, bp);
  if (hidden) css.display = 'none';
  return { css, hidden };
}

const declarations = (css: Css) =>
  Object.entries(css)
    .map(([k, v]) => `  ${toKebab(k)}: ${v};`)
    .join('\n');

function diff(from: Css, to: Css): Css {
  const out: Css = {};
  for (const k of new Set([...Object.keys(from), ...Object.keys(to)])) {
    if (to[k] !== from[k]) out[k] = to[k] ?? 'revert';
  }
  return out;
}

const indent = (s: string) =>
  s
    .split('\n')
    .map((l) => (l ? '  ' + l : l))
    .join('\n');

export interface IRNode {
  kind: 'el' | 'img' | 'svg' | 'ref';
  tag: string;
  cls: string;
  name?: string;
  text?: string;
  href?: string;
  src?: string;
  alt?: string;
  svg?: string;
  ref?: string;
  children: IRNode[];
}

export interface GenerateOptions {
  classNames?: 'id' | 'readable';
}

export function slugClass(text: string): string {
  const s = String(text || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s;
}

const TYPE_CLASS: Record<Node['type'], string> = {
  container: 'container',
  navbar: 'navbar',
  heading: 'heading',
  text: 'text',
  button: 'button',
  image: 'image',
  svg: 'icon',
};

export function generateIR(root: Node, opts: GenerateOptions = {}): { tree: IRNode | null; css: string } {
  const base: string[] = [];
  const tablet: string[] = [];
  const mobile: string[] = [];
  const used = new Map<string, number>();

  const classFor = (node: Node): string => {
    if (opts.classNames !== 'readable') return 'el-' + node.id;
    let b = slugClass(node.name ?? '') || TYPE_CLASS[node.type];
    if (!/^[a-z]/.test(b)) b = 'el-' + b;
    const n = (used.get(b) ?? 0) + 1;
    used.set(b, n);
    return n === 1 ? b : `${b}-${n}`;
  };

  function walk(node: Node): IRNode | null {
    const d = cssAt(node, 'desktop');
    const t = cssAt(node, 'tablet');
    const m = cssAt(node, 'mobile');
    if (d.hidden && t.hidden && m.hidden) return null;

    const tag = resolveTag(node);
    const cls = classFor(node);

    const push = (list: string[], css: Css) => {
      if (Object.keys(css).length) list.push(`.${cls} {\n${declarations(css)}\n}`);
    };
    push(base, d.css);
    push(tablet, diff(d.css, t.css)); // tablet menimpa desktop
    push(mobile, diff(t.css, m.css)); // mobile menimpa tablet

    const out: IRNode = { kind: 'el', tag, cls, name: node.name, children: [] };

    if (node.type === 'svg') {
      return { ...out, kind: 'svg', tag: 'span', svg: cleanSvg(node.props?.svg ?? '') };
    }
    if (node.type === 'image') {
      return { ...out, kind: 'img', tag: 'img', src: node.props?.src ?? '', alt: node.props?.alt ?? '' };
    }
    if (tag === 'a') out.href = safeHref(node.props?.href);

    if (node.children?.length) {
      out.children = node.children.map(walk).filter((c): c is IRNode => !!c);
    } else {
      out.text = node.props?.text ?? '';
    }
    return out;
  }

  const tree = walk(root);

  const parts = [base.join('\n\n')];
  if (tablet.length) {
    parts.push(`@media (max-width: ${BREAKPOINT_MAX.tablet}px) {\n${indent(tablet.join('\n\n'))}\n}`);
  }
  if (mobile.length) {
    parts.push(`@media (max-width: ${BREAKPOINT_MAX.mobile}px) {\n${indent(mobile.join('\n\n'))}\n}`);
  }
  return { tree, css: parts.filter(Boolean).join('\n\n') };
}

export function irToHtml(node: IRNode | null, depth = 0): string {
  if (!node) return '';
  const pad = '  '.repeat(depth);
  if (node.kind === 'svg') return `${pad}<span class="${node.cls}">${node.svg ?? ''}</span>`;
  if (node.kind === 'img') {
    return `${pad}<img class="${node.cls}" src="${escapeHtml(node.src)}" alt="${escapeHtml(node.alt ?? '')}" />`;
  }
  const open =
    `<${node.tag} class="${node.cls}"` + (node.tag === 'a' ? ` href="${escapeHtml(node.href)}"` : '') + '>';
  if (node.children.length) {
    return `${pad}${open}\n${node.children.map((c) => irToHtml(c, depth + 1)).join('\n')}\n${pad}</${node.tag}>`;
  }
  return `${pad}${open}${escapeHtml(node.text ?? '')}</${node.tag}>`;
}

export function generate(root: Node): { html: string; css: string } {
  const { tree, css } = generateIR(root);
  return { html: irToHtml(tree), css };
}

export function buildPage(design: Node, custom: CustomFont[] = []) {
  const { html, css } = generate(design);
  const faces = fontFaceCss(custom, usedValues(design));
  const fullCss = [faces, RESET, css].filter(Boolean).join('\n\n');
  const head = fontLinks(design, custom);                 

  const single = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Website</title>
${head}
<style>
${fullCss}
</style>
</head>
<body>
${html}
</body>
</html>`;

  return { html, css: fullCss, single, head };
}