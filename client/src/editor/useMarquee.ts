import { useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { useEditor } from './store';
import { useUi } from './uiStore';
import { pickInRect, selectionOf, lockedIds } from './selection';
import type { Rect } from './selection';

// Kotak seleksi (marquee): seret di area kosong (di luar kertas, atau bagian halaman yang kosong).
// Shift/Ctrl/Cmd = tambahkan ke pilihan yang sudah ada.
export function useMarquee() {
  const [rect, setRect] = useState<Rect | null>(null);
  const suppressClick = useRef(false);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const ui = useUi.getState();
    if (ui.tool !== 'select' || ui.editingId) return;

    const st = useEditor.getState();
    const hit = (e.target as Element).closest('[data-node-id]');
    const hitId = hit?.getAttribute('data-node-id');
    // Mulai di atas elemen: itu seret elemen. Elemen terkunci dianggap area kosong (seperti Figma).
    if (hitId && hitId !== st.design.id && !lockedIds(st.design).has(hitId)) return;

    // Abaikan klik pada scrollbar
    const box = e.currentTarget.getBoundingClientRect();
    if (e.clientX - box.left >= e.currentTarget.clientWidth || e.clientY - box.top >= e.currentTarget.clientHeight) return;

    const x0 = e.clientX;
    const y0 = e.clientY;
    const additive = e.shiftKey || e.metaKey || e.ctrlKey;
    const base = additive ? selectionOf(st) : [];
    let active = false;

    const rectOf = (id: string): Rect | null => {
      const el = document.querySelector<HTMLElement>(`[data-node-id="${id}"]`);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    };

    const onMove = (ev: PointerEvent) => {
      if (!active && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
      active = true;
      const r: Rect = {
        left: Math.min(x0, ev.clientX),
        top: Math.min(y0, ev.clientY),
        right: Math.max(x0, ev.clientX),
        bottom: Math.max(y0, ev.clientY),
      };
      setRect(r);
      const picked = pickInRect(useEditor.getState().design, r, rectOf);
      useEditor.getState().selectMany(additive ? [...base.filter((id) => !picked.includes(id)), ...picked] : picked);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      setRect(null);
      if (active) {
        // klik yang menyusul setelah melepas mouse tidak boleh membatalkan pilihan
        suppressClick.current = true;
        setTimeout(() => { suppressClick.current = false; }, 50);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const onClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (suppressClick.current) {
      e.stopPropagation();
      suppressClick.current = false;
    }
  };

  return { rect, onPointerDown, onClickCapture };
}
