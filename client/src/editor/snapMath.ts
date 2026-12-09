// Perhitungan snap dan garis bantu. Semua koordinat dalam piksel layar.

export const SNAP_PX = 6;

export interface SnapRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Guide {
  orient: 'v' | 'h'; // v = garis vertikal, h = garis horizontal
  pos: number;       // posisi garis (x untuk v, y untuk h)
  from: number;      // awal garis pada sumbu lainnya
  to: number;        // akhir garis
}

const cx = (r: SnapRect) => (r.left + r.right) / 2;
const cy = (r: SnapRect) => (r.top + r.bottom) / 2;

const xLines = (cands: SnapRect[]) => cands.flatMap((c) => [c.left, cx(c), c.right]);
const yLines = (cands: SnapRect[]) => cands.flatMap((c) => [c.top, cy(c), c.bottom]);

export function nearest(features: number[], lines: number[], threshold: number): number | null {
  let best: number | null = null;
  for (const f of features) {
    for (const l of lines) {
      const d = l - f;
      if (Math.abs(d) <= threshold && (best === null || Math.abs(d) < Math.abs(best))) best = d;
    }
  }
  return best;
}

export function buildGuides(r: SnapRect, cands: SnapRect[], tol: number): Guide[] {
  const map = new Map<string, Guide>();
  const add = (orient: Guide['orient'], pos: number, from: number, to: number) => {
    const key = orient + Math.round(pos);
    const g = map.get(key);
    if (g) {
      g.from = Math.min(g.from, from);
      g.to = Math.max(g.to, to);
    } else {
      map.set(key, { orient, pos, from, to });
    }
  };

  const rx = [r.left, cx(r), r.right];
  const ry = [r.top, cy(r), r.bottom];

  for (const c of cands) {
    for (const l of [c.left, cx(c), c.right]) {
      if (rx.some((f) => Math.abs(f - l) <= tol)) {
        add('v', l, Math.min(r.top, c.top), Math.max(r.bottom, c.bottom));
      }
    }
    for (const l of [c.top, cy(c), c.bottom]) {
      if (ry.some((f) => Math.abs(f - l) <= tol)) {
        add('h', l, Math.min(r.left, c.left), Math.max(r.right, c.right));
      }
    }
  }
  return [...map.values()];
}

export function snapMove(
  start: SnapRect,
  dxScreen: number,
  dyScreen: number,
  cands: SnapRect[],
  threshold: number,
  scale: number
): { dx: number; dy: number; guides: Guide[] } {
  const at = (dx: number, dy: number): SnapRect => ({
    left: start.left + dx,
    right: start.right + dx,
    top: start.top + dy,
    bottom: start.bottom + dy,
  });

  let dx = dxScreen;
  let dy = dyScreen;
  let r = at(dx, dy);

  const sx = nearest([r.left, cx(r), r.right], xLines(cands), threshold);
  if (sx !== null) dx += sx;
  const sy = nearest([r.top, cy(r), r.bottom], yLines(cands), threshold);
  if (sy !== null) dy += sy;

  const dxD = Math.round(dx / scale);
  const dyD = Math.round(dy / scale);
  r = at(dxD * scale, dyD * scale);

  return { dx: dxD, dy: dyD, guides: buildGuides(r, cands, 0.5 * scale + 0.5) };
}

export function snapResize(
  start: SnapRect,
  hasE: boolean,
  hasW: boolean,
  hasS: boolean,
  hasN: boolean,
  dxScreen: number,
  dyScreen: number,
  cands: SnapRect[],
  threshold: number
): { dx: number; dy: number; guides: Guide[] } {
  const xl = xLines(cands);
  const yl = yLines(cands);
  let dx = dxScreen;
  let dy = dyScreen;

  if (hasE) {
    const s = nearest([start.right + dx], xl, threshold);
    if (s !== null) dx += s;
  }
  if (hasW) {
    const s = nearest([start.left + dx], xl, threshold);
    if (s !== null) dx += s;
  }
  if (hasS) {
    const s = nearest([start.bottom + dy], yl, threshold);
    if (s !== null) dy += s;
  }
  if (hasN) {
    const s = nearest([start.top + dy], yl, threshold);
    if (s !== null) dy += s;
  }

  const r: SnapRect = {
    left: start.left + (hasW ? dx : 0),
    right: start.right + (hasE ? dx : 0),
    top: start.top + (hasN ? dy : 0),
    bottom: start.bottom + (hasS ? dy : 0),
  };
  return { dx, dy, guides: buildGuides(r, cands, 1) };
}
