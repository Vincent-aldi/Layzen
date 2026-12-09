import type { Node } from './types';
import { DEFAULT_FILL, svgMarkup } from './svgPaint';

export interface Pt { x: number; y: number }
export interface Anchor extends Pt { out?: Pt }

export const MAX_ANCHORS = 300;
const r1 = (v: number) => Math.round(v * 10) / 10;

export const inHandle = (a: Anchor): Pt | undefined =>
  a.out ? { x: 2 * a.x - a.out.x, y: 2 * a.y - a.out.y } : undefined;

export function segment(a: Anchor, b: Anchor): string {
  const c1 = a.out;
  const c2 = inHandle(b);
  if (!c1 && !c2) return `L ${r1(b.x)} ${r1(b.y)}`;
  return `C ${r1(c1?.x ?? a.x)} ${r1(c1?.y ?? a.y)} ${r1(c2?.x ?? b.x)} ${r1(c2?.y ?? b.y)} ${r1(b.x)} ${r1(b.y)}`;
}

export function pathD(anchors: Anchor[], closed: boolean): string {
  if (!anchors.length) return '';
  let d = `M ${r1(anchors[0].x)} ${r1(anchors[0].y)}`;
  for (let i = 1; i < anchors.length; i++) d += ` ${segment(anchors[i - 1], anchors[i])}`;
  if (closed && anchors.length > 2) d += ` ${segment(anchors[anchors.length - 1], anchors[0])} Z`;
  return d;
}

export const shift = (anchors: Anchor[], dx: number, dy: number): Anchor[] =>
  anchors.map((a) => ({
    x: a.x + dx,
    y: a.y + dy,
    ...(a.out ? { out: { x: a.out.x + dx, y: a.out.y + dy } } : {}),
  }));

export function bounds(anchors: Anchor[], closed: boolean) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const add = (x: number, y: number) => {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  };
  const pairs: [Anchor, Anchor][] = [];
  for (let i = 1; i < anchors.length; i++) pairs.push([anchors[i - 1], anchors[i]]);
  if (closed && anchors.length > 2) pairs.push([anchors[anchors.length - 1], anchors[0]]);
  if (!pairs.length && anchors[0]) add(anchors[0].x, anchors[0].y);
  for (const [a, b] of pairs) {
    const c1 = a.out ?? a;
    const c2 = inHandle(b) ?? b;
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, u = 1 - t;
      add(
        u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
        u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y
      );
    }
  }
  return { minX, minY, maxX, maxY };
}

// Hilangkan titik ganda berurutan (mis. akibat klik dua kali).
export function dedupe(anchors: Anchor[], eps = 2): Anchor[] {
  return anchors.filter((a, i) => i === 0 || Math.hypot(a.x - anchors[i - 1].x, a.y - anchors[i - 1].y) > eps);
}

export function makePenNode(
  raw: Anchor[],
  closed: boolean,
  id: string
): { node: Node; at: { x: number; y: number } } | null {
  const anchors = dedupe(raw);
  const isClosed = closed && anchors.length >= 3;
  if (anchors.length < 2) return null;

  const b = bounds(anchors, isClosed);
  const W = Math.max(1, Math.ceil(b.maxX - b.minX));
  const H = Math.max(1, Math.ceil(b.maxY - b.minY));
  const local = shift(anchors, -b.minX, -b.minY);

  const svg = svgMarkup(W, H, 'path', `d="${pathD(local, isClosed)}"`, isClosed
    ? { fill: DEFAULT_FILL, stroke: 'none' }
    : { fill: 'none', stroke: DEFAULT_FILL, strokeWidth: 3, cap: 'round', join: 'round' });

  return {
    node: {
      id,
      type: 'svg',
      name: isClosed ? 'Bentuk bebas' : 'Garis bebas',
      props: { svg },
      styles: { display: 'block', width: `${W}px`, height: `${H}px`, flexShrink: '0' },
    },
    at: { x: Math.round(b.minX), y: Math.round(b.minY) },
  };
}
