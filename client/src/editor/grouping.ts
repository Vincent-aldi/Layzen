import type { Breakpoint, Node } from './types';
import { resolveAt } from './responsive';
import { lockedIds, topLevelOnly } from './selection';
import { $t } from '../i18n/index';

export interface Box { x: number; y: number; w: number; h: number }
export type Measure = (id: string) => Box | null;
export interface GroupResult { ok: boolean; message?: string }

export function measureNode(id: string): Box | null {
  const el = document.querySelector<HTMLElement>(`[data-node-id="${id}"]`);
  if (!el) return null;
  return { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
}

const newId = () => 'g' + Math.random().toString(36).slice(2, 10);

// Properti flex induk yang disalin ke grup agar susunan elemen di dalam grup tidak berubah
const FLEX_KEYS = ['display', 'flexDirection', 'flexWrap', 'gap', 'rowGap', 'columnGap', 'alignItems', 'justifyContent'];

export function locate(design: Node, id: string): { parent: Node; index: number } | null {
  const kids = design.children ?? [];
  for (let i = 0; i < kids.length; i++) {
    if (kids[i].id === id) return { parent: design, index: i };
    const r = locate(kids[i], id);
    if (r) return r;
  }
  return null;
}

const pick = (src: Record<string, string> | undefined, keys: string[]) => {
  const out: Record<string, string> = {};
  for (const k of keys) if (src?.[k]) out[k] = src[k];
  return out;
};

function stripResponsiveFree(n: Node): { node: Node; stripped: boolean } {
  const r = n.responsive;
  if (!r) return { node: n, stripped: false };
  let stripped = false;
  const next: NonNullable<Node['responsive']> = {};
  for (const level of ['tablet', 'mobile'] as const) {
    const o = r[level];
    if (!o) continue;
    if (o.free !== undefined) {
      stripped = true;
      const { free: _drop, ...rest } = o;
      void _drop;
      if (Object.keys(rest).length) next[level] = rest;
    } else next[level] = o;
  }
  return { node: { ...n, responsive: Object.keys(next).length ? next : undefined }, stripped };
}

const visualBox = (n: Node, m: Box, bp: Breakpoint): Box => {
  const f = resolveAt(n, bp).free;
  return {
    x: m.x - (f?.ax === 'center' ? m.w / 2 : 0),
    y: m.y - (f?.ay === 'center' ? m.h / 2 : 0),
    w: m.w,
    h: m.h,
  };
};

export interface GroupPlan { parentId: string; ids: string[]; index: number; group: Node; message?: string }

export function planGroup(
  design: Node,
  selection: string[],
  bp: Breakpoint,
  measure: Measure,
  makeId: () => string = newId
): GroupPlan | { error: string } {
  const ids = topLevelOnly(design, selection).filter((id) => id !== design.id);
  if (!ids.length) return { error: $t('Pilih elemen yang akan dikelompokkan.') };

  const locks = lockedIds(design);
  if (ids.some((id) => locks.has(id))) return { error: $t('Elemen terkunci tidak bisa dikelompokkan. Buka kuncinya dulu.') };

  const locs = ids.map((id) => locate(design, id));
  if (locs.some((l) => !l)) return { error: $t('Elemen tidak ditemukan.') };
  const parent = locs[0]!.parent;
  if (locs.some((l) => l!.parent.id !== parent.id)) {
    return { error: $t('Elemen yang dikelompokkan harus berada di induk yang sama.') };
  }

  const kids = (parent.children ?? []).filter((k) => ids.includes(k.id));
  const index = (parent.children ?? []).findIndex((k) => k.id === kids[0].id);
  const parentDisplay = resolveAt(parent, bp).styles.display;
  if (parentDisplay === 'grid' || parentDisplay === 'inline-grid') {
    return { error: 'Mengelompokkan elemen di dalam grid belum didukung. Bungkus grid dengan container terlebih dahulu.' };
  }

  const isFree = kids.map((k) => !!resolveAt(k, bp).free);

  // --- Grup elemen biasa (mengikuti alur) ---
  if (isFree.every((f) => !f)) {
    const styles: Record<string, string> = {};
    const responsive: NonNullable<Node['responsive']> = {};
    if (parentDisplay === 'flex' || parentDisplay === 'inline-flex') {
      Object.assign(styles, pick(parent.styles, FLEX_KEYS));
      for (const level of ['tablet', 'mobile'] as const) {
        const o = pick(parent.responsive?.[level]?.styles, FLEX_KEYS);
        if (Object.keys(o).length) responsive[level] = { styles: o };
      }
    }
    const group: Node = {
      id: makeId(), type: 'container', name: 'Grup', group: true, styles,
      ...(Object.keys(responsive).length ? { responsive } : {}),
      children: kids,
    };
    return { parentId: parent.id, ids: kids.map((k) => k.id), index, group };
  }

  // --- Grup elemen berposisi bebas ---
  if (isFree.some((f) => !f)) {
    return { error: $t('Elemen berposisi bebas dan elemen biasa tidak bisa dikelompokkan bersamaan.') };
  }
  if (bp !== 'desktop') return { error: $t('Kelompokkan elemen berposisi bebas di tampilan Desktop.') };

  const boxes: Box[] = [];
  for (const k of kids) {
    const m = measure(k.id);
    if (!m) return { error: $t('Elemen belum tampil di canvas, jadi ukurannya belum bisa dihitung.') };
    boxes.push(visualBox(k, m, bp));
  }
  const gx = Math.round(Math.min(...boxes.map((b) => b.x)));
  const gy = Math.round(Math.min(...boxes.map((b) => b.y)));
  const gw = Math.round(Math.max(...boxes.map((b) => b.x + b.w)) - gx);
  const gh = Math.round(Math.max(...boxes.map((b) => b.y + b.h)) - gy);

  let stripped = false;
  const children = kids.map((k, i) => {
    const r = stripResponsiveFree(k);
    stripped = stripped || r.stripped;
    return {
      ...r.node,
      free: { ax: 'left' as const, ay: 'top' as const, x: Math.round(boxes[i].x) - gx, y: Math.round(boxes[i].y) - gy },
    };
  });

  const group: Node = {
    id: makeId(), type: 'container', name: 'Grup', group: true,
    styles: { width: `${Math.max(1, gw)}px`, height: `${Math.max(1, gh)}px` },
    free: { ax: 'left', ay: 'top', x: gx, y: gy },
    children,
  };
  return {
    parentId: parent.id, ids: kids.map((k) => k.id), index, group,
    message: stripped ? $t('Posisi khusus Tablet/Mobile pada elemen yang dikelompokkan direset.') : undefined,
  };
}

export interface UngroupEdit { parentId: string; groupId: string; children: Node[] }

export function planUngroup(
  design: Node,
  selection: string[],
  bp: Breakpoint,
  measure: Measure
): { edits: UngroupEdit[]; childIds: string[]; message?: string } | { error: string } {
  const groups = topLevelOnly(design, selection)
    .map((id) => {
      const loc = locate(design, id);
      return loc ? { node: loc.parent.children![loc.index], parent: loc.parent } : null;
    })
    .filter((g): g is { node: Node; parent: Node } => !!g && !!g.node.group);
  if (!groups.length) return { error: $t('Pilih grup yang akan dipisahkan. Ctrl+G membuat grup.') };

  const locks = lockedIds(design);
  if (groups.some((g) => locks.has(g.node.id))) return { error: $t('Grup terkunci. Buka kuncinya dulu.') };

  const edits: UngroupEdit[] = [];
  let stripped = false;

  for (const { node: g, parent } of groups) {
    const kids = g.children ?? [];
    const anyFreeKid = kids.some((k) => !!resolveAt(k, 'desktop').free);
    const gFree = !!resolveAt(g, bp).free;

    if (!anyFreeKid) {
      edits.push({ parentId: parent.id, groupId: g.id, children: kids });
      continue;
    }
    if (!gFree) {
      return { error: $t('Grup ini berisi elemen berposisi bebas tetapi grupnya mengikuti alur. Jadikan grup berposisi bebas dulu.') };
    }
    if (bp !== 'desktop') return { error: $t('Pisahkan grup berposisi bebas di tampilan Desktop.') };

    const mg = measure(g.id);
    if (!mg) return { error: $t('Grup belum tampil di canvas, jadi posisinya belum bisa dihitung.') };
    const gb = visualBox(g, mg, bp);

    const children: Node[] = [];
    for (const k of kids) {
      if (!resolveAt(k, bp).free) {
        children.push(k);
        continue;
      }
      const mk = measure(k.id);
      if (!mk) return { error: $t('Elemen di dalam grup belum tampil di canvas.') };
      const kb = visualBox(k, mk, bp);
      const r = stripResponsiveFree(k);
      stripped = stripped || r.stripped;
      children.push({
        ...r.node,
        free: { ax: 'left', ay: 'top', x: Math.round(gb.x + kb.x), y: Math.round(gb.y + kb.y) },
      });
    }
    edits.push({ parentId: parent.id, groupId: g.id, children });
  }

  return {
    edits,
    childIds: edits.flatMap((e) => e.children.map((c) => c.id)),
    message: stripped ? $t('Posisi khusus Tablet/Mobile pada elemen yang dipisahkan direset.') : undefined,
  };
}
