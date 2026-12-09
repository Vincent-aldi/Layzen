import type { Breakpoint, Node } from './types';
import { resolveAt } from './responsive';
import { lockedIds, topLevelOnly } from './selection';
import { locate } from './grouping';
import { $t } from '../i18n/index';

export type AlignKind = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom';
export type DistributeAxis = 'h' | 'v';

export interface Rect { left: number; top: number; right: number; bottom: number }
export interface AlignDeps {
  rectOf: (id: string) => Rect | null;
  parentRectOf: (id: string) => Rect | null;
}
export type Deltas = Record<string, { dx: number; dy: number }>;
export interface AlignPlan { deltas: Deltas; message?: string }
export function domAlignDeps(zoom: number): AlignDeps {
  const s = zoom / 100;
  const el = (id: string) => document.querySelector<HTMLElement>(`[data-node-id="${id}"]`);
  return {
    rectOf: (id) => {
      const e = el(id);
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { left: r.left / s, top: r.top / s, right: r.right / s, bottom: r.bottom / s };
    },
    parentRectOf: (id) => {
      const parent = el(id)?.parentElement?.closest<HTMLElement>('[data-node-id]');
      if (!parent) return null;
      const r = parent.getBoundingClientRect();
      const left = r.left + parent.clientLeft * s;
      const top = r.top + parent.clientTop * s;
      return { left: left / s, top: top / s, right: (left + parent.clientWidth * s) / s, bottom: (top + parent.clientHeight * s) / s };
    },
  };
}

const EPS = 0.01;

function targets(
  design: Node,
  selection: string[],
  bp: Breakpoint
): { free: Node[]; parentId: string; skipped: number } | { error: string } {
  const locks = lockedIds(design);
  const ids = topLevelOnly(design, selection).filter((id) => id !== design.id && !locks.has(id));
  const nodes: Node[] = [];
  for (const id of ids) {
    const loc = locate(design, id);
    if (loc) nodes.push(loc.parent.children![loc.index]);
  }
  if (!nodes.length) return { error: $t('Pilih elemen yang akan diratakan.') };

  const free = nodes.filter((n) => !!resolveAt(n, bp).free);
  if (!free.length) {
    return { error: $t('Align dan Distribute hanya untuk elemen berposisi bebas. Ubah posisi elemen di panel Posisi.') };
  }
  const parents = new Set(free.map((n) => locate(design, n.id)!.parent.id));
  if (parents.size > 1) return { error: $t('Elemen yang diratakan harus berada di induk yang sama.') };

  return { free, parentId: [...parents][0], skipped: nodes.length - free.length };
}

const skippedMessage = (n: number) => (n > 0 ? $t('{0} elemen yang mengikuti alur dilewati.', n) : undefined);

export function planAlign(
  design: Node,
  selection: string[],
  bp: Breakpoint,
  kind: AlignKind,
  deps: AlignDeps
): AlignPlan | { error: string } {
  const t = targets(design, selection, bp);
  if ('error' in t) return t;

  const rects = new Map<string, Rect>();
  for (const n of t.free) {
    const r = deps.rectOf(n.id);
    if (!r) return { error: $t('Elemen belum tampil di canvas, jadi posisinya belum bisa dihitung.') };
    rects.set(n.id, r);
  }

  let ref: Rect | null;
  if (t.free.length >= 2) {
    const all = [...rects.values()];
    ref = {
      left: Math.min(...all.map((r) => r.left)),
      top: Math.min(...all.map((r) => r.top)),
      right: Math.max(...all.map((r) => r.right)),
      bottom: Math.max(...all.map((r) => r.bottom)),
    };
  } else {
    ref = deps.parentRectOf(t.free[0].id);
    if (!ref) return { error: $t('Induk elemen belum tampil di canvas.') };
  }

  const deltas: Deltas = {};
  for (const n of t.free) {
    const r = rects.get(n.id)!;
    let dx = 0;
    let dy = 0;
    if (kind === 'left') dx = ref.left - r.left;
    else if (kind === 'right') dx = ref.right - r.right;
    else if (kind === 'hcenter') dx = (ref.left + ref.right) / 2 - (r.left + r.right) / 2;
    else if (kind === 'top') dy = ref.top - r.top;
    else if (kind === 'bottom') dy = ref.bottom - r.bottom;
    else dy = (ref.top + ref.bottom) / 2 - (r.top + r.bottom) / 2;
    if (Math.abs(dx) > EPS || Math.abs(dy) > EPS) deltas[n.id] = { dx, dy };
  }
  return { deltas, message: skippedMessage(t.skipped) };
}

// Jarak antar elemen dibuat sama; elemen paling kiri/atas dan paling kanan/bawah tidak bergeser.
export function planDistribute(
  design: Node,
  selection: string[],
  bp: Breakpoint,
  axis: DistributeAxis,
  deps: AlignDeps
): AlignPlan | { error: string } {
  const t = targets(design, selection, bp);
  if ('error' in t) return t;
  if (t.free.length < 3) return { error: $t('Distribute butuh minimal 3 elemen berposisi bebas.') };

  const items: { id: string; r: Rect }[] = [];
  for (const n of t.free) {
    const r = deps.rectOf(n.id);
    if (!r) return { error: $t('Elemen belum tampil di canvas, jadi posisinya belum bisa dihitung.') };
    items.push({ id: n.id, r });
  }

  const h = axis === 'h';
  const start = (r: Rect) => (h ? r.left : r.top);
  const end = (r: Rect) => (h ? r.right : r.bottom);
  items.sort((a, b) => start(a.r) + end(a.r) - (start(b.r) + end(b.r))); // urut menurut titik tengah

  const first = items[0];
  const last = items[items.length - 1];
  const span = end(last.r) - start(first.r);
  const total = items.reduce((sum, i) => sum + (end(i.r) - start(i.r)), 0);
  const gap = (span - total) / (items.length - 1);

  const deltas: Deltas = {};
  let cursor = start(first.r);
  for (const it of items) {
    const d = cursor - start(it.r);
    if (Math.abs(d) > EPS) deltas[it.id] = h ? { dx: d, dy: 0 } : { dx: 0, dy: d };
    cursor += end(it.r) - start(it.r) + gap;
  }
  return { deltas, message: skippedMessage(t.skipped) };
}
