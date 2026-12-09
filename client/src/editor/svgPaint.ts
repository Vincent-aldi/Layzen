import { serializeSvg } from './svgSafe';

export const DEFAULT_FILL = '#7c5cff';
export const DEFAULT_STROKE = '#111827';

const DRAW = ['path', 'polygon', 'polyline', 'rect', 'circle', 'ellipse', 'line'];

export type Dash = 'solid' | 'dashed' | 'dotted';
export type Join = 'miter' | 'round' | 'bevel';

export interface Paint {
  fill: string; 
  stroke: string;
  strokeWidth: number;
  dash: Dash;
  join: Join;
}

const DASH_ARRAY: Record<Exclude<Dash, 'solid'>, string> = { dashed: '10 6', dotted: '1 6' };

const num = (v: number) => String(Math.round(v * 100) / 100);

// Bangun markup SVG satu bentuk. viewBox w×h; garis tidak ikut membesar saat di-resize (non-scaling-stroke).
export function svgMarkup(
  w: number,
  h: number,
  tag: string,
  geom: string,
  paint: { fill: string; stroke: string; strokeWidth?: number; cap?: 'round' | 'butt'; join?: Join }
): string {
  const strokeAttrs = ` stroke="${paint.stroke}" stroke-width="${paint.strokeWidth ?? 2}" stroke-linecap="${paint.cap ?? 'butt'}" stroke-linejoin="${paint.join ?? 'round'}"`;
  return (
    `<svg viewBox="0 0 ${num(w)} ${num(h)}" preserveAspectRatio="none" overflow="visible">` +
    `<${tag} ${geom} fill="${paint.fill}"${strokeAttrs} vector-effect="non-scaling-stroke"/></svg>`
  );
}

function target(markup: string): { svg: Element; el: Element } | null {
  const doc = new DOMParser().parseFromString(markup, 'text/html');
  const svg = doc.body.querySelector('svg');
  if (!svg) return null;
  const els = Array.from(svg.querySelectorAll(DRAW.join(',')));
  if (els.length !== 1) return null;
  return { svg, el: els[0] };
}

export function isPaintable(markup: string): boolean {
  return !!target(markup);
}

export function readPaint(markup: string): Paint | null {
  const t = target(markup);
  if (!t) return null;
  const { el } = t;
  const da = (el.getAttribute('stroke-dasharray') ?? '').trim();
  const join = el.getAttribute('stroke-linejoin');
  return {
    fill: el.getAttribute('fill') ?? '#000000',
    stroke: el.getAttribute('stroke') ?? 'none',
    strokeWidth: parseFloat(el.getAttribute('stroke-width') ?? '') || 1,
    dash: !da || da === 'none' ? 'solid' : parseFloat(da) <= 2 ? 'dotted' : 'dashed',
    join: join === 'round' || join === 'bevel' ? join : 'miter',
  };
}

export function writePaint(markup: string, patch: Partial<Paint>): string {
  const t = target(markup);
  if (!t) return markup;
  const { svg, el } = t;

  if (patch.fill !== undefined) el.setAttribute('fill', patch.fill);
  if (patch.stroke !== undefined) el.setAttribute('stroke', patch.stroke);
  if (patch.strokeWidth !== undefined) el.setAttribute('stroke-width', num(Math.max(0, patch.strokeWidth)));
  if (patch.join !== undefined) el.setAttribute('stroke-linejoin', patch.join);
  if (patch.dash !== undefined) {
    if (patch.dash === 'solid') el.removeAttribute('stroke-dasharray');
    else {
      el.setAttribute('stroke-dasharray', DASH_ARRAY[patch.dash]);
      if (patch.dash === 'dotted') el.setAttribute('stroke-linecap', 'round');
    }
  }
  // Hanya bentuk buatan Layzen (preserveAspectRatio="none") yang garisnya dibuat tetap tebal saat di-resize.
  if (svg.getAttribute('preserveAspectRatio') === 'none') el.setAttribute('vector-effect', 'non-scaling-stroke');

  return serializeSvg(svg);
}
