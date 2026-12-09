import { useEditor, findNode, findParent, canFreeParent } from './store';
import type { DropAt } from './store';
import { useUi } from './uiStore';
import { resolveAt } from './responsive';
import type { FreePosition, Node } from './types';

const f = (v: string) => parseFloat(v) || 0;

function geometry(id: string) {
  const st = useEditor.getState();
  const loc = findParent(st.design, id);
  if (!loc) return null;
  const el = document.querySelector<HTMLElement>(`[data-node-id="${id}"]`);
  const pel = document.querySelector<HTMLElement>(`[data-node-id="${loc.parent.id}"]`);
  if (!el || !pel) return null;

  const s = useUi.getState().zoom / 100;
  const ec = getComputedStyle(el);
  const pc = getComputedStyle(pel);
  const pr = pel.getBoundingClientRect();

  let r = el.getBoundingClientRect();
  if (/rotate\(/.test(el.style.transform)) {
    const w = el.offsetWidth * s;
    const h = el.offsetHeight * s;
    const cx = (r.left + r.right) / 2;
    const cy = (r.top + r.bottom) / 2;
    r = new DOMRect(cx - w / 2, cy - h / 2, w, h);
  }

  return {
    loc, s, r, pr,
    pl: pr.left + f(pc.borderLeftWidth) * s,
    pt: pr.top + f(pc.borderTopWidth) * s,
    prr: pr.right - f(pc.borderRightWidth) * s,
    pb: pr.bottom - f(pc.borderBottomWidth) * s,
    ml: f(ec.marginLeft), mr: f(ec.marginRight),
    mt: f(ec.marginTop), mb: f(ec.marginBottom),
  };
}

type Geo = NonNullable<ReturnType<typeof geometry>>;

function offsets(g: Geo, ax: FreePosition['ax'], ay: FreePosition['ay']) {
  const { r, s } = g;
  const x =
    ax === 'left'
      ? (r.left - g.pl) / s - g.ml
      : ax === 'right'
        ? (g.prr - r.right) / s - g.mr
        : ((r.left + r.right) / 2 - (g.pl + g.prr) / 2) / s - g.ml;
  const y =
    ay === 'top'
      ? (r.top - g.pt) / s - g.mt
      : ay === 'bottom'
        ? (g.pb - r.bottom) / s - g.mb
        : ((r.top + r.bottom) / 2 - (g.pt + g.pb) / 2) / s - g.mt;
  return { x: Math.round(x), y: Math.round(y) };
}

export function lockedWidth(widthPx: number, parentInnerPx: number): string {
  return Math.abs(parentInnerPx - widthPx) <= 1.5 ? '100%' : `${Math.round(widthPx)}px`;
}

export function enableFree(id: string, patch: Partial<FreePosition> = {}) {
  const g = geometry(id);
  if (!g) return;
  const st = useEditor.getState();
  const node = findNode(st.design, id);
  if (!node) return;

  const bp = useUi.getState().device;
  const ax = patch.ax ?? 'left';
  const ay = patch.ay ?? 'top';
  const measured = offsets(g, ax, ay);
  const free: FreePosition = { ax, ay, x: patch.x ?? measured.x, y: patch.y ?? measured.y };
  const nodePatch: Record<string, string> = {};
  if (!resolveAt(node, bp).styles.width) {
    nodePatch.width = lockedWidth(g.r.width / g.s, (g.prr - g.pl) / g.s);
  }

  const parent = g.loc.parent;
  const ph = Math.round(g.pr.height / g.s);
  const ps = resolveAt(parent, bp).styles;
  const mh = ps.minHeight;
  const mhPx = mh ? (mh.endsWith('px') ? parseFloat(mh) : Infinity) : 0;
  const parentPatch: Record<string, string> = {};
  if (!ps.height && mhPx < ph) parentPatch.minHeight = `${ph}px`;

  st.convertToFree(id, free, nodePatch, parent.id, parentPatch);
}

export function reanchor(id: string, ax: FreePosition['ax'], ay: FreePosition['ay']) {
  const g = geometry(id);
  if (!g) return;
  const { x, y } = offsets(g, ax, ay);
  useEditor.getState().setFree(id, { ax, ay, x, y });
}

// panel Position dan penyisipan elemen baru
export function canFreeNode(id: string): boolean {
  const st = useEditor.getState();
  const loc = findParent(st.design, id);
  return !!loc && canFreeParent(loc.parent, useUi.getState().device);
}

export function measuredPosition(id: string): { x: number; y: number } | null {
  const g = geometry(id);
  return g ? offsets(g, 'left', 'top') : null;
}

export function setPosition(id: string, axis: 'x' | 'y', value: number) {
  const st = useEditor.getState();
  const node = findNode(st.design, id);
  if (!node) return;
  const f = resolveAt(node, useUi.getState().device).free;
  if (f) st.setFree(id, { ...f, [axis]: value });
  else enableFree(id, { [axis]: value });
}

export type AlignH = 'left' | 'center' | 'right';
export type AlignV = 'top' | 'center' | 'bottom';

export function alignTo(id: string, to: { h: AlignH } | { v: AlignV }) {
  const st = useEditor.getState();
  const node = findNode(st.design, id);
  if (!node) return;
  const f = resolveAt(node, useUi.getState().device).free;

  if (!f) {
    enableFree(id, 'h' in to ? { ax: to.h, x: 0 } : { ay: to.v, y: 0 });
    return;
  }
  st.setFree(id, 'h' in to ? { ...f, ax: to.h, x: 0 } : { ...f, ay: to.v, y: 0 });
}

export function fitParentToChild(id: string) {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const st = useEditor.getState();
      const loc = findParent(st.design, id);
      if (!loc) return;
      const el = document.querySelector<HTMLElement>(`[data-node-id="${id}"]`);
      const pel = document.querySelector<HTMLElement>(`[data-node-id="${loc.parent.id}"]`);
      if (!el || !pel) return;

      const bp = useUi.getState().device;
      if (resolveAt(loc.parent, bp).styles.height) return;

      const s = useUi.getState().zoom / 100;
      const bottom = (el.getBoundingClientRect().bottom - pel.getBoundingClientRect().top) / s;
      const need = Math.ceil(bottom) + 24;
      if (pel.getBoundingClientRect().height / s >= need) return;
      st.updateStylesLive(loc.parent.id, { minHeight: `${need}px` });
    })
  );
}

export function addFree(child: Node, at?: DropAt) {
  useEditor.getState().addNode(child, at);
  fitParentToChild(useEditor.getState().selectedId ?? child.id);
}

export function insertFree(child: Node, parentId: string, index: number, at?: DropAt) {
  useEditor.getState().insertNode(child, parentId, index, at);
  fitParentToChild(useEditor.getState().selectedId ?? child.id);
}
