import type { Breakpoint, FreePosition, Node } from './types';
import { resolveAt } from './responsive';
import { applyTransformStyles } from './transformStyles';

// Ubah data posisi bebas menjadi properti CSS.
export function freeStyles(f: FreePosition): Record<string, string> {
  const s: Record<string, string> = { position: 'absolute' };

  if (f.ax === 'left') s.left = `${f.x}px`;
  else if (f.ax === 'right') s.right = `${f.x}px`;
  else s.left = `calc(50% + ${f.x}px)`;

  if (f.ay === 'top') s.top = `${f.y}px`;
  else if (f.ay === 'bottom') s.bottom = `${f.y}px`;
  else s.top = `calc(50% + ${f.y}px)`;

  if (f.ax === 'center' || f.ay === 'center') {
    s.transform = `translate(${f.ax === 'center' ? '-50%' : '0'}, ${f.ay === 'center' ? '-50%' : '0'})`;
  }
  return s;
}

export function effectiveStyles(node: Node, bp: Breakpoint = 'desktop'): Record<string, string> {
  const r = resolveAt(node, bp);
  const out: Record<string, string> = { ...r.styles };

  if (r.free) {
    const fs = freeStyles(r.free);
    for (const k of ['left', 'right', 'top', 'bottom']) delete out[k];
    if (fs.transform && out.transform) fs.transform = `${fs.transform} ${out.transform}`;
    Object.assign(out, fs);
  }

  // Induk dari elemen berposisi bebas harus menjadi acuan posisi
  if (
    !out.position &&
    node.children?.some((c) => {
      const cr = resolveAt(c, bp);
      return cr.free && !cr.hidden;
    })
  ) {
    out.position = 'relative';
  }

  if (bp !== 'desktop' && out.width && /^[\d.]+px$/.test(out.width.trim()) && !out.maxWidth) {
    out.maxWidth = '100%';
  }

  applyTransformStyles(out);
  return out;
}
