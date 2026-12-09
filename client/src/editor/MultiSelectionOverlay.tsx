import { useLayoutEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useEditor } from './store';
import { useUi } from './uiStore';
import { selectionOf } from './selection';

const BLUE = '#3b82f6';

interface Box { left: number; top: number; width: number; height: number }

const same = (a: Box[], b: Box[]) =>
  a.length === b.length &&
  a.every((x, i) => x.left === b[i].left && x.top === b[i].top && x.width === b[i].width && x.height === b[i].height);

// Bingkai untuk pilihan ganda: garis tipis di setiap elemen + satu kotak pembatas gabungan.
// Pegangan resize tidak ditampilkan; ubah ukuran lewat panel properti atau pilih satu elemen.
export default function MultiSelectionOverlay({ wrapperRef }: { wrapperRef: { current: HTMLDivElement | null } }) {
  const design = useEditor((s) => s.design);
  const ids = useEditor(useShallow(selectionOf));
  const zoom = useUi((s) => s.zoom);
  const device = useUi((s) => s.device);
  const dragging = useUi((s) => s.dragMode !== 'none');
  const [boxes, setBoxes] = useState<Box[]>([]);

  useLayoutEffect(() => {
    const wrap = wrapperRef.current;
    if (!wrap || ids.length < 2) return; // tidak digambar (lihat pengecekan sebelum render)
    const els = ids
      .map((id) => wrap.querySelector<HTMLElement>(`[data-node-id="${id}"]`))
      .filter((el): el is HTMLElement => !!el);

    const measure = () => {
      const w = wrap.getBoundingClientRect();
      const next = els.map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left - w.left, top: r.top - w.top, width: r.width, height: r.height };
      });
      setBoxes((prev) => (same(prev, next) ? prev : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    els.forEach((el) => ro.observe(el));
    return () => ro.disconnect();
  }, [design, ids, zoom, device, wrapperRef]);

  if (ids.length < 2 || boxes.length < 2 || dragging) return null;

  const left = Math.min(...boxes.map((b) => b.left));
  const top = Math.min(...boxes.map((b) => b.top));
  const right = Math.max(...boxes.map((b) => b.left + b.width));
  const bottom = Math.max(...boxes.map((b) => b.top + b.height));
  const s = zoom / 100;
  const tag = 'absolute whitespace-nowrap rounded px-1.5 text-[11px] leading-5 text-white';

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {boxes.map((b, i) => (
        <div key={i} className="absolute" style={{ left: b.left, top: b.top, width: b.width, height: b.height, boxShadow: `0 0 0 1px ${BLUE}` }} />
      ))}
      <div className="absolute" style={{ left, top, width: right - left, height: bottom - top, boxShadow: `0 0 0 1.5px ${BLUE}` }}>
        <div className={tag} style={{ left: 0, top: -22, background: BLUE }}>{ids.length} elemen</div>
        <div className={tag} style={{ left: '50%', bottom: -26, transform: 'translateX(-50%)', background: BLUE }}>
          {Math.round((right - left) / s)} × {Math.round((bottom - top) / s)}
        </div>
      </div>
    </div>
  );
}
