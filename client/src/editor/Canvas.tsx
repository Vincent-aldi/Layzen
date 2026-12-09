import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import Renderer from './Renderer';
import SelectionOverlay from './SelectionOverlay';
import Guides from './Guides';
import PenLayer from './PenLayer';
import CanvasContextMenu from './CanvasContextMenu';
import MultiSelectionOverlay from './MultiSelectionOverlay';
import OverflowNotice from './OverflowNotice';
import { useMarquee } from './useMarquee';
import { useEditor } from './store';
import { useUi, DEVICE_WIDTH, CANVAS_DROP_ID } from './uiStore';
import { usedGoogle, loadGoogle, applyFontFaces } from './fonts';

const MIN_PAPER_HEIGHT = 900;
const CANVAS_PADDING = 80;

export default function Canvas() {
  const design = useEditor((s) => s.design);
  const fonts = useEditor((s) => s.fonts);
  const selectedId = useEditor((s) => s.selectedId);
  const select = useEditor((s) => s.select);
  const device = useUi((s) => s.device);
  const zoom = useUi((s) => s.zoom);
  const tool = useUi((s) => s.tool);
  const marquee = useMarquee();
  const notice = useUi((s) => s.notice);

  const scale = zoom / 100;
  const width = DEVICE_WIDTH[device];

  const scrollRef = useRef<HTMLDivElement>(null);
  const firstDevice = useRef(true);
  const setCanvasAvail = useUi((s) => s.setCanvasAvail);
  const fitZoom = useUi((s) => s.fitZoom);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const [paperH, setPaperH] = useState(MIN_PAPER_HEIGHT);
  const [fontTick, setFontTick] = useState(0);
  const { setNodeRef } = useDroppable({ id: CANVAS_DROP_ID });

  // Font Google
  useEffect(() => {
    usedGoogle(design, fonts).forEach((f) => void loadGoogle(f.name, f.weights));
  }, [design, fonts]);

  // Font hasil upload
  useEffect(() => {
    applyFontFaces(fonts);
  }, [fonts]);

  useEffect(() => {
    const bump = () => setFontTick((n) => n + 1);
    document.fonts.addEventListener('loadingdone', bump);
    return () => document.fonts.removeEventListener('loadingdone', bump);
  }, []);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => setCanvasAvail(Math.max(0, el.clientWidth - CANVAS_PADDING));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [setCanvasAvail]);

  useEffect(() => {
    if (firstDevice.current) {
      firstDevice.current = false;
      return;
    }
    fitZoom();
  }, [device, fitZoom]);

  useLayoutEffect(() => {
    const el = paperRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setPaperH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <>
    <div
      ref={scrollRef}
      className="flex-1 overflow-auto bg-app p-10"
      onPointerDown={marquee.onPointerDown}
      onClickCapture={marquee.onClickCapture}
      onClick={() => select(null)}
    >
      <OverflowNotice paperRef={paperRef} remeasureKey={fontTick} />
      <div ref={wrapperRef} className="relative mx-auto" style={{ width: width * scale, height: paperH * scale }}>
        <div
          ref={(el) => { paperRef.current = el; setNodeRef(el); }}
          className="bg-white shadow-2xl"
          style={{ width, minHeight: MIN_PAPER_HEIGHT, transform: `scale(${scale})`, transformOrigin: 'top left', color: '#000' }}
        >
          <Renderer node={design} selectedId={selectedId} onSelect={select} />
        </div>

        <SelectionOverlay key={fontTick} wrapperRef={wrapperRef} />
        <MultiSelectionOverlay wrapperRef={wrapperRef} />
        <Guides />
        {tool === 'pen' && <PenLayer paperRef={paperRef} />}
      </div>
    </div>
    {marquee.rect && (
      <div
        className="pointer-events-none fixed border border-blue-500 bg-blue-500/10"
        style={{ zIndex: 40, left: marquee.rect.left, top: marquee.rect.top, width: marquee.rect.right - marquee.rect.left, height: marquee.rect.bottom - marquee.rect.top }}
      />
    )}
    {notice && (
      <div
        role="status"
        className="pointer-events-none fixed bottom-6 left-1/2 max-w-[80vw] -translate-x-1/2 rounded-lg border border-edge bg-panel px-4 py-2 text-[13px] text-ink shadow-2xl"
        style={{ zIndex: 60 }}
      >
        {notice}
      </div>
    )}
    <CanvasContextMenu scrollRef={scrollRef} />
    </>
  );
}