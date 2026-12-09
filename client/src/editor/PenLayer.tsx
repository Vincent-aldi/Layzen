import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { Check, X } from 'lucide-react';
import { useEditor, findNode, canFreeParent } from './store';
import { useUi } from './uiStore';
import { insertFree } from './freeLayout';
import { MAX_ANCHORS, dedupe, makePenNode, pathD, segment, shift } from './penPath';
import type { Anchor, Pt } from './penPath';
import { $t } from '../i18n/index';

const CLOSE_RADIUS = 10;
const ACCENT = '#7c5cff';

export default function PenLayer({ paperRef }: { paperRef: RefObject<HTMLDivElement | null> }) {
  const zoom = useUi((s) => s.zoom);
  const s = zoom / 100;

  const [anchors, setAnchors] = useState<Anchor[]>([]);
  const [cursor, setCursor] = useState<Pt | null>(null);
  const [dragging, setDragging] = useState(false);

  const anchorsRef = useRef<Anchor[]>([]);
  const draggingRef = useRef(false);
  const parentRef = useRef<string>('');
  const finishRef = useRef<(closed: boolean) => void>(() => {});

  const commit = (next: Anchor[]) => {
    anchorsRef.current = next;
    setAnchors(next);
  };
  const reset = () => {
    commit([]);
    setCursor(null);
    draggingRef.current = false;
    setDragging(false);
  };

  const toPaper = (clientX: number, clientY: number): Pt | null => {
    const paper = paperRef.current;
    if (!paper) return null;
    const r = paper.getBoundingClientRect();
    const sc = useUi.getState().zoom / 100;
    return { x: (clientX - r.left) / sc, y: (clientY - r.top) / sc };
  };

  const pickParent = (clientX: number, clientY: number): string => {
    const st = useEditor.getState();
    const bp = useUi.getState().device;
    for (const el of document.elementsFromPoint(clientX, clientY)) {
      const id = el.closest('[data-node-id]')?.getAttribute('data-node-id');
      if (!id) continue;
      const n = findNode(st.design, id);
      if (n && (n.type === 'container' || n.type === 'navbar') && canFreeParent(n, bp)) return n.id;
    }
    return st.design.id;
  };

  const finish = (closed: boolean) => {
    const list = dedupe(anchorsRef.current);
    if (list.length < 2) return;
    const paper = paperRef.current;
    const st = useEditor.getState();
    const parentId = parentRef.current || st.design.id;
    const pel = document.querySelector<HTMLElement>(`[data-node-id="${parentId}"]`);
    if (!paper || !pel) return;

    const sc = useUi.getState().zoom / 100;
    const pr = pel.getBoundingClientRect();
    const pc = getComputedStyle(pel);
    const padL = pr.left + (parseFloat(pc.borderLeftWidth) || 0) * sc;
    const padT = pr.top + (parseFloat(pc.borderTopWidth) || 0) * sc;
    const paperR = paper.getBoundingClientRect();
    const local = shift(list, (paperR.left - padL) / sc, (paperR.top - padT) / sc);

    const made = makePenNode(local, closed, crypto.randomUUID().slice(0, 8));
    if (!made) return;
    const parent = findNode(st.design, parentId);
    insertFree(made.node, parentId, parent?.children?.length ?? 0, made.at);
    reset();
    useUi.getState().setTool('select');
  };
  useEffect(() => {
    finishRef.current = finish;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const stop = () => { e.preventDefault(); e.stopPropagation(); };
      const undoKey = (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z';

      if (e.key === 'Enter') {
        stop();
        finishRef.current(false);
      } else if (e.key === 'Escape') {
        stop();
        if (anchorsRef.current.length) reset();
        else useUi.getState().setTool('select');
      } else if (e.key === 'Backspace' || e.key === 'Delete' || undoKey) {
        stop();
        commit(anchorsRef.current.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const p = toPaper(e.clientX, e.clientY);
    if (!p) return;
    const cur = anchorsRef.current;
    if (cur.length === 0) parentRef.current = pickParent(e.clientX, e.clientY);
    if (cur.length >= 3 && Math.hypot(p.x - cur[0].x, p.y - cur[0].y) * s < CLOSE_RADIUS) {
      finish(true);
      return;
    }
    if (cur.length >= MAX_ANCHORS) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    setDragging(true);
    commit([...cur, p]);
  };

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = toPaper(e.clientX, e.clientY);
    if (!p) return;
    setCursor(p);
    if (!draggingRef.current) return;
    const cur = anchorsRef.current;
    const last = cur[cur.length - 1];
    if (!last) return;
    const far = Math.hypot(p.x - last.x, p.y - last.y) * s > 4;
    commit([...cur.slice(0, -1), far ? { x: last.x, y: last.y, out: p } : { x: last.x, y: last.y }]);
  };

  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const sc = (p: Pt): Pt => ({ x: p.x * s, y: p.y * s });
  const scaled: Anchor[] = anchors.map((a) => ({ ...sc(a), ...(a.out ? { out: sc(a.out) } : {}) }));
  const last = scaled[scaled.length - 1];
  const cur = cursor ? sc(cursor) : null;
  const rubber = last && cur && !dragging ? `M ${last.x} ${last.y} ${segment(last, cur)}` : '';
  const nearFirst =
    !!cur && scaled.length >= 3 && Math.hypot(cur.x - scaled[0].x, cur.y - scaled[0].y) < CLOSE_RADIUS;

  const chip = 'pointer-events-auto flex items-center gap-2 rounded-lg border border-edge bg-panel px-3 py-1.5 text-[12px] text-ink shadow-lg';
  const btn = 'flex h-7 items-center gap-1 rounded-md px-2 text-[12px] font-medium disabled:opacity-40';

  return (
    <div
      className="absolute inset-0 touch-none select-none"
      style={{ zIndex: 50, cursor: 'crosshair' }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerLeave={() => setCursor(null)}
      onDoubleClick={(e) => { e.stopPropagation(); finish(false); }}
      onClick={(e) => e.stopPropagation()}
    >
      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        {anchors.length > 0 && (
          <path d={pathD(scaled, false)} fill="none" stroke={ACCENT} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        )}
        {rubber && <path d={rubber} fill="none" stroke={ACCENT} strokeWidth={1.5} strokeDasharray="5 4" opacity={0.7} />}
        {scaled.map((a, i) => (
          <g key={i}>
            {a.out && (
              <>
                <line x1={2 * a.x - a.out.x} y1={2 * a.y - a.out.y} x2={a.out.x} y2={a.out.y} stroke={ACCENT} strokeWidth={1} />
                <circle cx={a.out.x} cy={a.out.y} r={3} fill={ACCENT} />
                <circle cx={2 * a.x - a.out.x} cy={2 * a.y - a.out.y} r={3} fill={ACCENT} />
              </>
            )}
            <rect
              x={a.x - (i === 0 && nearFirst ? 6 : 4)}
              y={a.y - (i === 0 && nearFirst ? 6 : 4)}
              width={i === 0 && nearFirst ? 12 : 8}
              height={i === 0 && nearFirst ? 12 : 8}
              fill={i === 0 && nearFirst ? ACCENT : '#fff'}
              stroke={ACCENT}
              strokeWidth={1.5}
            />
          </g>
        ))}
      </svg>

      <div className="pointer-events-none sticky top-2 flex justify-center">
        <div className={chip} onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
          <span className="text-muted">
            {anchors.length === 0
              ? $t('Pen tool: klik untuk menaruh titik, seret untuk kurva')
              : $t('{0} titik · klik titik awal untuk menutup · Enter selesai · Backspace hapus titik', anchors.length)}
          </span>
          <button type="button" disabled={dedupe(anchors).length < 2} onClick={() => finish(false)} className={`${btn} bg-accent text-white`}>
            <Check size={13} /> {$t('Selesai')}
          </button>
          <button type="button" onClick={() => (anchors.length ? reset() : useUi.getState().setTool('select'))} className={`${btn} text-muted hover:text-ink`}>
            <X size={13} /> {anchors.length ? $t('Batal') : $t('Tutup')}
          </button>
        </div>
      </div>
    </div>
  );
}
