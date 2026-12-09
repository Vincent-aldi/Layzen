import { useLayoutEffect, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { useEditor, findNode, findParent } from './store';
import { useUi } from './uiStore';
import { resolveAt } from './responsive';
import { candidateRects } from './snap';
import { snapResize, SNAP_PX } from './snapMath';
import { rotationOf } from './transformStyles';
import { selectionOf, lockedIds } from './selection';

type Handle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
  angle: number;
}

const MIN_SIZE = 8;
const BLUE = '#3b82f6';

const FLOW_HANDLES: Handle[] = ['e', 's', 'se'];
const FREE_HANDLES: Handle[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

const HANDLE_STYLE: Record<Handle, { cursor: string; style: CSSProperties }> = {
  n: { cursor: 'ns-resize', style: { top: -5, left: '50%', marginLeft: -5 } },
  s: { cursor: 'ns-resize', style: { bottom: -5, left: '50%', marginLeft: -5 } },
  e: { cursor: 'ew-resize', style: { right: -5, top: '50%', marginTop: -5 } },
  w: { cursor: 'ew-resize', style: { left: -5, top: '50%', marginTop: -5 } },
  ne: { cursor: 'nesw-resize', style: { top: -5, right: -5 } },
  nw: { cursor: 'nwse-resize', style: { top: -5, left: -5 } },
  se: { cursor: 'nwse-resize', style: { bottom: -5, right: -5 } },
  sw: { cursor: 'nesw-resize', style: { bottom: -5, left: -5 } },
};

const sameBox = (a: Box | null, b: Box | null) =>
  a === b ||
  (!!a && !!b && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height && a.angle === b.angle);

export default function SelectionOverlay({
  wrapperRef,
}: {
  wrapperRef: { current: HTMLDivElement | null };
}) {
  const design = useEditor((s) => s.design);
  const selectedId = useEditor((s) => s.selectedId);
  const zoom = useUi((s) => s.zoom);
  const device = useUi((s) => s.device);
  const dragging = useUi((s) => s.dragMode !== 'none');
  const editing = useUi((s) => s.editingId !== null && s.editingId === selectedId);
  const multi = useEditor((s) => selectionOf(s).length > 1); // pilihan ganda digambar oleh MultiSelectionOverlay
  const locked = useEditor((s) => !!selectedId && lockedIds(s.design).has(selectedId)); // terkunci: tanpa pegangan resize

  const [box, setBox] = useState<Box | null>(null);
  const [live, setLive] = useState<{ w: number; h: number } | null>(null);

  useLayoutEffect(() => {
    const wrap = wrapperRef.current;
    if (!wrap || !selectedId) return;

    const el = wrap.querySelector<HTMLElement>(`[data-node-id="${selectedId}"]`);

    const measure = () => {
      if (!el) {
        setBox(null);
        return;
      }
      const w = wrap.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const sel = findNode(design, selectedId);
      const angle = sel ? rotationOf(resolveAt(sel, device).styles) : 0;
      let next: Box = { left: r.left - w.left, top: r.top - w.top, width: r.width, height: r.height, angle: 0 };
      if (angle) {
        const s = zoom / 100;
        const bw = el.offsetWidth * s;
        const bh = el.offsetHeight * s;
        const cx = r.left - w.left + r.width / 2;
        const cy = r.top - w.top + r.height / 2;
        next = { left: cx - bw / 2, top: cy - bh / 2, width: bw, height: bh, angle };
      }
      setBox((prev) => (sameBox(prev, next) ? prev : next));
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    if (el) ro.observe(el);
    return () => ro.disconnect();
  }, [design, selectedId, zoom, device, wrapperRef]);

  if (!selectedId || !box || dragging || multi) return null;
  const node = findNode(design, selectedId);
  if (!node) return null;

  const isRoot = node.id === design.id;
  const isFree = !!resolveAt(node, device).free;
  const scale = zoom / 100;
  const size = live ?? { w: Math.round(box.width / scale), h: Math.round(box.height / scale) };

  const startResize = (handle: Handle) => (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();

    const store = useEditor.getState();
    const startDesign = store.design;
    const n0 = findNode(startDesign, selectedId);
    const free0 = n0 ? resolveAt(n0, device).free : undefined;
    const loc = findParent(startDesign, selectedId);
    const parentIsFlex = !!loc && resolveAt(loc.parent, device).styles.display === 'flex';

    const startX = e.clientX;
    const startY = e.clientY;
    const startW = box.width / scale;
    const startH = box.height / scale;
    const aspect = startW / startH;

    // Snap saat resize hanya untuk elemen berposisi bebas
    const startEl = document.querySelector<HTMLElement>(`[data-node-id="${selectedId}"]`);
    const sb = startEl?.getBoundingClientRect();
    const startRect = sb ? { left: sb.left, top: sb.top, right: sb.right, bottom: sb.bottom } : null;
    const cands = free0 ? candidateRects(selectedId) : [];

    const hasE = handle.includes('e');
    const hasW = handle.includes('w');
    const hasS = handle.includes('s');
    const hasN = handle.includes('n');

    store.checkpoint();

    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);

    const onMove = (ev: PointerEvent) => {
      let dx = (ev.clientX - startX) / scale;
      let dy = (ev.clientY - startY) / scale;

      const ui = useUi.getState();
      if (free0 && startRect && ui.snap && !ev.ctrlKey && !ev.metaKey) {
        const sn = snapResize(startRect, hasE, hasW, hasS, hasN, dx * scale, dy * scale, cands, SNAP_PX);
        dx = sn.dx / scale;
        dy = sn.dy / scale;
        ui.setGuides(sn.guides);
      } else if (ui.guides.length) {
        ui.setGuides([]);
      }

      let w = startW;
      let h = startH;
      if (hasE) w = startW + dx;
      if (hasW) w = startW - dx;
      if (hasS) h = startH + dy;
      if (hasN) h = startH - dy;
      if (ev.shiftKey && (hasE || hasW) && (hasS || hasN)) h = w / aspect;

      w = Math.max(MIN_SIZE, Math.round(w));
      h = Math.max(MIN_SIZE, Math.round(h));

      const patch: Record<string, string> = {};
      if (hasE || hasW) {
        patch.width = w + 'px';
        if (parentIsFlex && !free0) patch.flexShrink = '0';
      }
      if (hasS || hasN) {
        patch.height = h + 'px';
        patch.minHeight = '';
      }
      useEditor.getState().updateStylesLive(selectedId, patch);

      if (free0) {
        const dW = w - startW;
        const dH = h - startH;
        let x = free0.x;
        let y = free0.y;

        if (hasE) {
          if (free0.ax === 'right') x = free0.x - dW;
          else if (free0.ax === 'center') x = free0.x + dW / 2;
        }
        if (hasW) {
          if (free0.ax === 'left') x = free0.x - dW;
          else if (free0.ax === 'center') x = free0.x - dW / 2;
        }
        if (hasS) {
          if (free0.ay === 'bottom') y = free0.y - dH;
          else if (free0.ay === 'center') y = free0.y + dH / 2;
        }
        if (hasN) {
          if (free0.ay === 'top') y = free0.y - dH;
          else if (free0.ay === 'center') y = free0.y - dH / 2;
        }
        useEditor.getState().freeLive(selectedId, { x: Math.round(x), y: Math.round(y) });
      }

      setLive({ w, h });
    };

    const onUp = () => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onUp);
      setLive(null);
      useUi.getState().setGuides([]);
      if (useEditor.getState().design === startDesign) useEditor.getState().dropCheckpoint();
    };

    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
    target.addEventListener('pointercancel', onUp);
  };

  const handles = box.angle || editing || locked ? [] : isFree ? FREE_HANDLES : FLOW_HANDLES;

  return (
    <div
      className="pointer-events-none absolute z-20"
      style={{
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
        boxShadow: `0 0 0 1.5px ${BLUE}`,
        transform: box.angle ? `rotate(${box.angle}deg)` : undefined,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className="absolute left-0 whitespace-nowrap rounded px-1.5 text-[11px] leading-5 text-white"
        style={{ top: -22, background: BLUE }}
      >
        {node.name ?? node.type}
        {locked ? ' 🔒' : ''}
      </div>

      {!isRoot &&
        handles.map((h) => (
          <div
            key={h}
            onPointerDown={startResize(h)}
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto absolute touch-none rounded-sm bg-white"
            style={{
              width: 10,
              height: 10,
              border: `1.5px solid ${BLUE}`,
              cursor: HANDLE_STYLE[h].cursor,
              ...HANDLE_STYLE[h].style,
            }}
          />
        ))}

      <div
        className="absolute left-1/2 whitespace-nowrap rounded px-1.5 text-[11px] leading-5 text-white"
        style={{ bottom: -26, transform: 'translateX(-50%)', background: BLUE }}
      >
        {size.w} × {size.h}
      </div>
    </div>
  );
}
