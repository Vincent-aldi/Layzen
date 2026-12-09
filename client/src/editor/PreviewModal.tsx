import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, Monitor, RotateCw, Smartphone, Tablet, X } from 'lucide-react';
import { useEditor } from './store';
import { useUi, DEVICE_WIDTH } from './uiStore';
import type { Device } from './uiStore';
import { buildPage } from './generator';
import { classifyHref, clampWidth, previewScale } from './preview';
import { $t } from '../i18n/index';

const DEVICES: { key: Device; icon: typeof Monitor; label: string }[] = [
  { key: 'desktop', icon: Monitor, label: $t('Desktop') },
  { key: 'tablet', icon: Tablet, label: $t('Tablet') },
  { key: 'mobile', icon: Smartphone, label: $t('Mobile') },
];

export default function PreviewModal({ onClose }: { onClose: () => void }) {
  const pages = useEditor((s) => s.pages);
  const activePageId = useEditor((s) => s.activePageId);
  const editorDevice = useUi((s) => s.device);

  const [width, setWidth] = useState(DEVICE_WIDTH[editorDevice]);
  const [widthText, setWidthText] = useState(String(DEVICE_WIDTH[editorDevice]));
  const [pageId, setPageId] = useState(activePageId);
  const [tick, setTick] = useState(0);
  const [note, setNote] = useState('');
  const [area, setArea] = useState({ w: 0, h: 0 });

  const areaRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const pagesRef = useRef(pages);
  useEffect(() => {
    pagesRef.current = pages;
  });

  const html = useMemo(() => {
    const st = useEditor.getState();
    const entries = st.pageEntries();
    const entry = entries.find((e) => e.page.id === pageId) ?? entries[0];
    return buildPage(entry.tree, st.fonts).single;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId, tick]);

  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const measure = () => setArea({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const onFrameLoad = () => {
    const doc = frameRef.current?.contentDocument;
    if (!doc) return;
    doc.addEventListener('click', (e) => {
      const a = (e.target as HTMLElement | null)?.closest?.('a[href]');
      if (!a) return;
      const kind = classifyHref(a.getAttribute('href') ?? '', pagesRef.current);
      if (kind.type === 'anchor') return;
      e.preventDefault();
      if (kind.type === 'page') {
        setPageId(kind.id);
        setNote('');
      } else if (kind.type === 'missing') setNote($t('Berkas "{0}" tidak ada di proyek ini.', kind.href));
      else setNote($t('Tautan luar dinonaktifkan di pratinjau: {0}', kind.href));
    });
  };

  const applyWidth = (n: number) => {
    const w = clampWidth(n);
    setWidth(w);
    setWidthText(String(w));
  };

  const scale = area.w ? previewScale(area.w - 32, width) : 1;
  const frameH = Math.max(200, area.h - 24);

  const openInTab = () => {
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    window.open(url, '_blank');
  };

  const btn = 'flex h-8 items-center justify-center gap-1.5 rounded-md px-2.5 text-[13px] text-muted hover:bg-raised hover:text-ink';

  return createPortal(
    <div className="chrome fixed inset-0 flex flex-col bg-app text-ink" style={{ zIndex: 1000 }} role="dialog" aria-label={$t('Pratinjau')}>
      <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-edge bg-panel px-3 py-2">
        <span className="mr-2 text-[13px] font-semibold">{$t('Pratinjau')}</span>

        <div className="flex items-center gap-0.5 rounded-lg bg-app p-0.5">
          {DEVICES.map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              type="button"
              title={`${label} (${DEVICE_WIDTH[key]}px)`}
              onClick={() => applyWidth(DEVICE_WIDTH[key])}
              className={`flex h-7 w-8 items-center justify-center rounded-md ${
                width === DEVICE_WIDTH[key] ? 'bg-accent/25 text-ink' : 'text-muted hover:text-ink'
              }`}
            >
              <Icon size={15} />
            </button>
          ))}
        </div>

        <label className="flex items-center gap-1 text-[12px] text-muted">
          {$t('Lebar')}
          <input
            type="number"
            min={280}
            max={1920}
            value={widthText}
            onChange={(e) => setWidthText(e.target.value)}
            onBlur={() => applyWidth(Number(widthText))}
            onKeyDown={(e) => e.key === 'Enter' && applyWidth(Number(widthText))}
            className="h-7 w-20 rounded-md border border-edge bg-app px-2 text-[13px] text-ink outline-none focus:border-accent"
          />
          px
        </label>

        {pages.length > 1 && (
          <select
            value={pageId}
            onChange={(e) => { setPageId(e.target.value); setNote(''); }}
            className="h-7 rounded-md border border-edge bg-app px-2 text-[13px] text-ink outline-none focus:border-accent"
            aria-label={$t('Halaman')}
          >
            {pages.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.slug}.html)</option>
            ))}
          </select>
        )}

        <span className="text-[12px] text-muted">{Math.round(scale * 100)}%</span>
        {note && <span className="min-w-0 truncate text-[12px] text-amber-400" title={note}>{note}</span>}

        <div className="ml-auto flex items-center gap-1">
          <button type="button" className={btn} onClick={() => { setTick((t) => t + 1); setNote(''); }} title={$t('Segarkan dari editor')}>
            <RotateCw size={14} /> {$t('Segarkan')}
          </button>
          <button type="button" className={btn} onClick={openInTab} title={$t('Buka di tab baru')}>
            <ExternalLink size={14} /> {$t('Tab baru')}
          </button>
          <button type="button" className={btn} onClick={onClose} title={$t('Tutup (Esc)')}>
            <X size={15} />
          </button>
        </div>
      </header>

      <div ref={areaRef} className="flex min-h-0 flex-1 justify-center overflow-auto p-3">
        <div style={{ width: width * scale, height: frameH, flexShrink: 0 }}>
          <iframe
            ref={frameRef}
            key={`${pageId}:${tick}`}
            title={$t('Pratinjau halaman')}
            srcDoc={html}
            sandbox="allow-same-origin"
            onLoad={onFrameLoad}
            style={{
              width,
              height: frameH / scale,
              border: 0,
              background: '#fff',
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
              boxShadow: '0 0 0 1px rgba(255,255,255,0.08)',
            }}
          />
        </div>
      </div>
    </div>,
    document.body
  );
}
