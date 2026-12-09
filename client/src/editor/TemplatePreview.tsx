import { useEffect, useMemo, useRef, useState } from 'react';
import type { SyntheticEvent } from 'react';
import { buildPage } from './generator';
import type { Node } from './types';
import type { CustomFont } from './fonts';
import { $t } from '../i18n/index';

const NO_FONTS: CustomFont[] = [];  

interface Props {
  structure: Node;
  fonts?: CustomFont[];             
  ratio?: number;
  fit?: 'page' | 'content';
  className?: string;
}

const PAGE_W = 1280;
const VIEW_H = 800;
const PAD = 24;
const MAX_SCALE = 2.5;

interface Props {
  structure: Node;
  ratio?: number;
  fit?: 'page' | 'content';
  className?: string;
}

interface Crop { x: number; y: number; w: number; h: number }

const SKIP = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'BR', 'NOSCRIPT']);

function measureContent(doc: Document): Crop | null {
  if (!doc.body) return null;
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  doc.body.querySelectorAll('*').forEach((el) => {
    if (SKIP.has(el.tagName)) return;
    const hasText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent?.trim());
    if (el.childElementCount > 0 && !hasText) return;
    const rc = el.getBoundingClientRect();
    if (rc.width < 1 || rc.height < 1) return;
    l = Math.min(l, rc.left); t = Math.min(t, rc.top);
    r = Math.max(r, rc.right); b = Math.max(b, rc.bottom);
  });
  if (!isFinite(l)) return null;
  if (r - l > PAGE_W * 0.6) return { x: 0, y: 0, w: PAGE_W, h: Math.ceil(b + PAD) };
  const x = Math.max(0, l - PAD);
  const y = Math.max(0, t - PAD);
  return { x, y, w: Math.min(PAGE_W, r + PAD) - x, h: Math.ceil(b + PAD) - y };
}

export default function TemplatePreview({ structure, fonts = NO_FONTS, ratio = 0.66, fit = 'page', className = '' }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [visible, setVisible] = useState(false);
  const [crop, setCrop] = useState<Crop | null>(null);
  const content = fit === 'content';

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const html = useMemo(() => (visible ? buildPage(structure, fonts).single : ''), [visible, structure, fonts]);

  const onLoad = (e: SyntheticEvent<HTMLIFrameElement>) => {
    if (!content) return;
    const doc = e.currentTarget.contentDocument;
    if (!doc) return;
    const run = () => setCrop(measureContent(doc));
    run();
    doc.fonts?.ready.then(run).catch(() => {});
  };

  if (!content) {
    const scale = box.w / PAGE_W || 0.2;
    return (
      <div ref={boxRef} className={`relative w-full overflow-hidden rounded-lg bg-white ${className}`} style={{ aspectRatio: `1 / ${ratio}` }}>
        {visible && (
          <iframe title={$t('Pratinjau template')} sandbox="" srcDoc={html} tabIndex={-1} aria-hidden
            style={{ width: PAGE_W, height: PAGE_W * ratio, border: 0, transform: `scale(${scale})`, transformOrigin: 'top left', pointerEvents: 'none' }} />
        )}
      </div>
    );
  }

  const avail = { w: Math.max(1, box.w - 16), h: Math.max(1, box.h - 16) };
  const s = crop ? Math.min(avail.w / crop.w, avail.h / crop.h, MAX_SCALE) : 1;
  const H = crop ? Math.max(VIEW_H, Math.ceil(crop.y + crop.h)) : VIEW_H;
  const tx = crop ? (box.w - crop.w * s) / 2 - crop.x * s : 0;
  const ty = crop ? (box.h - crop.h * s) / 2 - crop.y * s : 0;

  return (
    <div ref={boxRef} className={`absolute inset-0 overflow-hidden bg-[#f6f6f6] ${className}`}>
      {visible && (
        <iframe title={$t('Pratinjau komponen')} sandbox="allow-same-origin" srcDoc={html} tabIndex={-1} aria-hidden onLoad={onLoad}
          style={{
            position: 'absolute', left: 0, top: 0, width: PAGE_W, height: H, border: 0,
            transformOrigin: '0 0',
            transform: crop ? `translate(${tx}px, ${ty}px) scale(${s})` : undefined,
            clipPath: crop ? `inset(${crop.y}px ${PAGE_W - crop.x - crop.w}px ${H - crop.y - crop.h}px ${crop.x}px)` : undefined,
            opacity: crop ? 1 : 0,
            pointerEvents: 'none',
          }} />
      )}
    </div>
  );
}