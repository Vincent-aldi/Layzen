export function idsAt(x: number, y: number): string[] {
  const out: string[] = [];
  for (const el of document.elementsFromPoint(x, y)) {
    const id = el.closest('[data-node-id]')?.getAttribute('data-node-id');
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}

export function toParentCoords(parentEl: HTMLElement, x: number, y: number, zoom: number) {
  const s = zoom / 100;
  const r = parentEl.getBoundingClientRect();
  const c = getComputedStyle(parentEl);
  return {
    x: Math.round((x - r.left - (parseFloat(c.borderLeftWidth) || 0) * s) / s),
    y: Math.round((y - r.top - (parseFloat(c.borderTopWidth) || 0) * s) / s),
  };
}
