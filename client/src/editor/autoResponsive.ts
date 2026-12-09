import type { Node } from './types';
import { applyFreeAt, applyStyleAt, overrideOf } from './responsive';

type Level = 'tablet' | 'mobile';

const px = (v?: string): number | null => {
  const m = /^(-?\d+(?:\.\d+)?)px$/.exec((v ?? '').trim());
  return m ? Number(m[1]) : null;
};

const scalePx = (v: number, k: number, min: number) => `${Math.max(min, Math.round(v * k))}px`;

function gridCols(v?: string): number | null {
  if (!v) return null;
  const t = v.trim();
  if (/auto-fit|auto-fill|minmax/i.test(t)) return null;
  const rep = /^repeat\(\s*(\d+)\s*,/.exec(t);
  if (rep) return Number(rep[1]);
  let depth = 0, count = 0, inTok = false;
  for (const ch of t) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    const space = /\s/.test(ch) && depth === 0;
    if (!space && !inTok) { count++; inTok = true; }
    if (space) inTok = false;
  }
  return count || null;
}

function scaleBox(v: string | undefined, k: number, min: number, threshold = 40): string | null {
  if (!v) return null;
  const parts = v.trim().split(/\s+/);
  const nums = parts.map((p) => (p === '0' ? 0 : px(p)));
  if (nums.some((n) => n === null)) return null;
  if (!nums.some((n) => (n as number) >= threshold)) return null;
  return (nums as number[]).map((n) => (n === 0 ? '0' : scalePx(n, k, Math.min(min, n)))).join(' ');
}

const compact = (c: Node) =>
  c.type === 'button' || ((c.type === 'text' || c.type === 'heading') && (c.props?.text?.length ?? 0) <= 24);

function plan(node: Node, centered: boolean): Record<Level, Record<string, string>> {
  const s = node.styles ?? {};
  const out: Record<Level, Record<string, string>> = { tablet: {}, mobile: {} };
  const set = (l: Level, k: string, v: string | null) => { if (v && v !== s[k]) out[l][k] = v; };
  if (s.display === 'grid') {
    const n = gridCols(s.gridTemplateColumns);
    if (n && n >= 3) set('tablet', 'gridTemplateColumns', 'repeat(2, 1fr)');
    if (n && n >= 2) set('mobile', 'gridTemplateColumns', '1fr');
  }

  if ((s.display === 'flex' || s.display === 'inline-flex') && (node.children?.length ?? 0) >= 2) {
    const row = !s.flexDirection || s.flexDirection === 'row';
    if (row) {
      if (s.flexWrap !== 'wrap') set('tablet', 'flexWrap', 'wrap');
      const allCompact = (node.children ?? []).every(compact);
      if (node.type !== 'navbar' && !allCompact) set('mobile', 'flexDirection', 'column');
      if (allCompact && centered && !s.justifyContent) set('mobile', 'justifyContent', 'center');
    }
  }

  // Ukuran font besar
  const fs = px(s.fontSize);
  if (fs !== null) {
    if (fs >= 48) { set('tablet', 'fontSize', scalePx(fs, 0.8, 32)); set('mobile', 'fontSize', scalePx(fs, 0.6, 28)); }
    else if (fs >= 32) { set('tablet', 'fontSize', scalePx(fs, 0.9, 28)); set('mobile', 'fontSize', scalePx(fs, 0.75, 24)); }
    else if (fs >= 24) set('mobile', 'fontSize', scalePx(fs, 0.85, 20));
  }

  // Padding dan gap besar
  set('tablet', 'padding', scaleBox(s.padding, 0.75, 16));
  set('mobile', 'padding', scaleBox(s.padding, 0.5, 16));
  set('tablet', 'gap', scaleBox(s.gap, 0.75, 12, 32));
  set('mobile', 'gap', scaleBox(s.gap, 0.5, 12, 24));

  // Lebar tetap yang melebihi layar
  const w = px(s.width);
  if (w !== null && !s.maxWidth) {
    if (w > 760) set('tablet', 'maxWidth', '100%');
    if (w > 340) set('mobile', 'maxWidth', '100%');
  }
  return out;
}

function centersChildren(node: Node, p: Record<Level, Record<string, string>>): boolean {
  const s = node.styles ?? {};
  if (s.textAlign === 'center') return true;
  const flex = s.display === 'flex' || s.display === 'inline-flex';
  const column = s.flexDirection === 'column' || p.mobile.flexDirection === 'column';
  return flex && column && s.alignItems === 'center';
}

export function autoResponsive(node: Node, centered = false): Node {
  let n: Node = node;
  const p = plan(node, centered);
  const childrenCentered = centersChildren(node, p);

  for (const level of ['tablet', 'mobile'] as Level[]) {
    for (const [k, v] of Object.entries(p[level])) {
      const manual = overrideOf(n, level)?.styles;
      if (manual && k in manual) continue;
      n = applyStyleAt(n, level, k, v);
    }
  }

  if (node.free && overrideOf(n, 'mobile')?.free === undefined) {
    n = applyFreeAt(n, 'mobile', undefined);
  }

  return { ...n, children: n.children?.map((c) => autoResponsive(c, childrenCentered)) };
}