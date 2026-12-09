import type { Breakpoint, FreePosition, Node, ResponsiveOverride } from './types';
export const BREAKPOINT_MAX = { tablet: 1024, mobile: 640 } as const;

type Level = 'tablet' | 'mobile';

const LEVELS: Record<Breakpoint, Level[]> = {
  desktop: [],
  tablet: ['tablet'],
  mobile: ['tablet', 'mobile'],
};

const PARENT: Record<Level, Breakpoint> = { tablet: 'desktop', mobile: 'tablet' };

export interface Resolved {
  styles: Record<string, string>;
  free: FreePosition | undefined;
  hidden: boolean;
}

// Nilai akhir sebuah elemen pada ukuran layar tertentu (dasar + override yang berlaku).
export function resolveAt(node: Node, bp: Breakpoint): Resolved {
  const styles: Record<string, string> = { ...node.styles };
  let free = node.free;
  let hidden = !!node.hidden;

  for (const level of LEVELS[bp]) {
    const o = node.responsive?.[level];
    if (!o) continue;
    if (o.styles) {
      for (const [k, v] of Object.entries(o.styles)) {
        if (v === '') delete styles[k];
        else styles[k] = v;
      }
    }
    if (o.free !== undefined) free = o.free === null ? undefined : o.free;
    if (o.hidden !== undefined) hidden = o.hidden;
  }
  return { styles, free, hidden };
}

export function overrideOf(node: Node, bp: Breakpoint): ResponsiveOverride | undefined {
  return bp === 'desktop' ? undefined : node.responsive?.[bp];
}

function clean(o: ResponsiveOverride): ResponsiveOverride | undefined {
  const out: ResponsiveOverride = {};
  if (o.styles && Object.keys(o.styles).length) out.styles = o.styles;
  if (o.free !== undefined) out.free = o.free;
  if (o.hidden !== undefined) out.hidden = o.hidden;
  return Object.keys(out).length ? out : undefined;
}

function withOverride(
  node: Node,
  level: Level,
  fn: (o: ResponsiveOverride) => ResponsiveOverride
): Node {
  const next = clean(fn(node.responsive?.[level] ?? {}));
  const responsive = { ...node.responsive };
  if (next) responsive[level] = next;
  else delete responsive[level];
  return { ...node, responsive: Object.keys(responsive).length ? responsive : undefined };
}

const sameFree = (a?: FreePosition, b?: FreePosition) =>
  a === b || (!!a && !!b && a.ax === b.ax && a.ay === b.ay && a.x === b.x && a.y === b.y);

export function applyStyleAt(node: Node, bp: Breakpoint, key: string, value: string): Node {
  if (bp === 'desktop') {
    const styles = { ...node.styles };
    if (value === '') delete styles[key];
    else styles[key] = value;
    return { ...node, styles };
  }
  const inherited = resolveAt(node, PARENT[bp]).styles[key] ?? '';
  return withOverride(node, bp, (o) => {
    const styles = { ...o.styles };
    if (value === inherited) delete styles[key];
    else styles[key] = value;
    return { ...o, styles };
  });
}

export function applyStylesAt(node: Node, bp: Breakpoint, patch: Record<string, string>): Node {
  return Object.entries(patch).reduce((n, [k, v]) => applyStyleAt(n, bp, k, v), node);
}

export function applyFreeAt(node: Node, bp: Breakpoint, free: FreePosition | undefined): Node {
  if (bp === 'desktop') return { ...node, free };
  const inherited = resolveAt(node, PARENT[bp]).free;
  return withOverride(node, bp, (o) => {
    const next = { ...o };
    if (sameFree(free, inherited)) delete next.free;
    else next.free = free ?? null;
    return next;
  });
}

export function applyHiddenAt(node: Node, bp: Breakpoint, hidden: boolean): Node {
  if (bp === 'desktop') return { ...node, hidden: hidden || undefined };
  const inherited = resolveAt(node, PARENT[bp]).hidden;
  return withOverride(node, bp, (o) => {
    const next = { ...o };
    if (hidden === inherited) delete next.hidden;
    else next.hidden = hidden;
    return next;
  });
}

export function removeOverride(
  node: Node,
  bp: Breakpoint,
  field: 'all' | 'style' | 'free' | 'hidden',
  key?: string
): Node {
  if (bp === 'desktop') return node;
  return withOverride(node, bp, (o) => {
    if (field === 'all') return {};
    const next = { ...o };
    if (field === 'free') delete next.free;
    else if (field === 'hidden') delete next.hidden;
    else if (key && next.styles) {
      const styles = { ...next.styles };
      delete styles[key];
      next.styles = styles;
    }
    return next;
  });
}

export function flowAll(node: Node, bp: Breakpoint): Node {
  if (bp === 'desktop') return node;
  const self = resolveAt(node, bp).free ? applyFreeAt(node, bp, undefined) : node;
  return { ...self, children: self.children?.map((c) => flowAll(c, bp)) };
}
