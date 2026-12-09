const SVG_TAGS = new Set([
  'svg', 'g', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'rect',
  'defs', 'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask',
]);

const SVG_ATTRS = new Set([
  'viewbox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
  'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity',
  'fill-opacity', 'fill-rule', 'clip-rule', 'clip-path', 'd', 'cx', 'cy', 'r', 'rx', 'ry',
  'x', 'y', 'x1', 'x2', 'y1', 'y2', 'width', 'height', 'points', 'transform', 'opacity',
  'offset', 'stop-color', 'stop-opacity', 'id', 'gradientunits', 'gradienttransform',
  'mask', 'preserveaspectratio', 'aria-hidden', 'role', 'focusable',
  'vector-effect', 'overflow',
]);

const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function attrOk(name: string, value: string): boolean {
  if (!SVG_ATTRS.has(name.toLowerCase())) return false;
  if (/javascript:|data:|expression\(/i.test(value)) return false;
  // url(...) hanya boleh menunjuk ke id di dalam SVG itu sendiri
  if (/url\(/i.test(value) && !/^url\(\s*['"]?#[\w-]+['"]?\s*\)$/i.test(value.trim())) return false;
  return true;
}

function ser(el: Element, root: boolean): string {
  const tag = el.localName;
  if (!SVG_TAGS.has(tag.toLowerCase())) return '';

  let attrs = '';
  for (const a of Array.from(el.attributes)) {
    if (root && ['width', 'height', 'class', 'style'].includes(a.name.toLowerCase())) continue;
    if (!attrOk(a.name, a.value)) continue;
    attrs += ` ${a.name}="${esc(a.value)}"`;
  }

  if (root) {
    attrs += ' width="100%" height="100%"';
    if (!el.hasAttribute('viewBox')) {
      const w = parseFloat(el.getAttribute('width') ?? '');
      const h = parseFloat(el.getAttribute('height') ?? '');
      if (w > 0 && h > 0) attrs += ` viewBox="0 0 ${w} ${h}"`;
    }
  }

  const kids = Array.from(el.children).map((c) => ser(c, false)).join('');
  return `<${tag}${attrs}>${kids}</${tag}>`;
}

export function serializeSvg(el: Element): string {
  return ser(el, true);
}

const cache = new Map<string, string>();

// Bersihkan teks markup SVG apa pun yang tersimpan di data desain.
export function cleanSvg(markup: string): string {
  const hit = cache.get(markup);
  if (hit !== undefined) return hit;
  const doc = new DOMParser().parseFromString(markup, 'text/html');
  const svg = doc.body.querySelector('svg');
  const out = svg ? serializeSvg(svg) : '';
  cache.set(markup, out);
  return out;
}
