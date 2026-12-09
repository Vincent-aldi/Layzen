import { useEditor, findParent } from './store';
import type { SnapRect } from './snapMath';
import { useUi } from './uiStore';
import { resolveAt } from './responsive';

const rectOf = (el: Element): SnapRect => {
  const b = el.getBoundingClientRect();
  return { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
};

export function candidateRects(id: string): SnapRect[] {
  const loc = findParent(useEditor.getState().design, id);
  if (!loc) return [];

  const device = useUi.getState().device;
  const out: SnapRect[] = [];
  const parentEl = document.querySelector(`[data-node-id="${loc.parent.id}"]`);
  if (parentEl) out.push(rectOf(parentEl));

  for (const c of loc.parent.children ?? []) {
    if (c.id === id || resolveAt(c, device).hidden) continue;
    const el = document.querySelector(`[data-node-id="${c.id}"]`);
    if (el) out.push(rectOf(el));
  }
  return out;
}
