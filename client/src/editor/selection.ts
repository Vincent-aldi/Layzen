import type { Node } from './types';

export interface SelState {
  selectedId: string | null;
  selectedIds: string[];
}

export function selectionOf(s: SelState): string[] {
  if (!s.selectedId) return [];
  return s.selectedIds.includes(s.selectedId) ? s.selectedIds : [s.selectedId];
}

function find(n: Node, id: string): Node | null {
  if (n.id === id) return n;
  for (const c of n.children ?? []) {
    const f = find(c, id);
    if (f) return f;
  }
  return null;
}

export function isAncestor(design: Node, a: string, b: string): boolean {
  const an = find(design, a);
  return !!an && an.id !== b && !!find(an, b);
}

export function topLevelOnly(design: Node, ids: string[]): string[] {
  return ids.filter((id) => !ids.some((o) => o !== id && isAncestor(design, o, id)));
}

export function dropConflicts(design: Node, ids: string[], add: string): string[] {
  return [...ids.filter((x) => x !== add && !isAncestor(design, x, add) && !isAncestor(design, add, x)), add];
}

export function docOrder(design: Node): string[] {
  const out: string[] = [];
  const walk = (n: Node) => {
    out.push(n.id);
    n.children?.forEach(walk);
  };
  walk(design);
  return out;
}

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function lockedIds(design: Node): Set<string> {
  const out = new Set<string>();
  const walk = (n: Node, inherited: boolean) => {
    const l = inherited || !!n.locked;
    if (l) out.add(n.id);
    n.children?.forEach((c) => walk(c, l));
  };
  walk(design, false);
  return out;
}

export function pickInRect(design: Node, r: Rect, rectOf: (id: string) => Rect | null): string[] {
  const out: string[] = [];
  const visit = (n: Node) => {
    if (n.locked) return;
    const b = rectOf(n.id);
    if (!b) return;
    if (b.right < r.left || b.left > r.right || b.bottom < r.top || b.top > r.bottom) return;
    const inside = b.left >= r.left && b.right <= r.right && b.top >= r.top && b.bottom <= r.bottom;
    if (inside) {
      out.push(n.id);
      return;
    }
    if (n.group) {
      out.push(n.id);
      return;
    }
    const isBox = n.type === 'container' || n.type === 'navbar';
    if (isBox && n.children?.length) n.children.forEach(visit);
    else out.push(n.id);
  };
  design.children?.forEach(visit);
  return out;
}
