import { $t } from '../i18n';
import { useLayoutEffect, useState } from 'react';
import type { RefObject } from 'react';
import { TriangleAlert } from 'lucide-react';
import { useEditor, findNode } from './store';
import { useUi } from './uiStore';
import { measureOverflow } from './overflow';

const LABEL = { desktop: 'Desktop', tablet: 'Tablet', mobile: 'Mobile' } as const;
const btn = 'h-6 rounded-md border-0 bg-transparent px-2 text-[12px] font-medium hover:bg-raised';

export default function OverflowNotice({
  paperRef,
  remeasureKey,
}: {
  paperRef: RefObject<HTMLDivElement | null>;
  remeasureKey: number;
}) {
  const design = useEditor((s) => s.design);
  const device = useUi((s) => s.device);
  const tool = useUi((s) => s.tool);
  const [ids, setIds] = useState<string[]>([]);
  const [ignored, setIgnored] = useState('');

  useLayoutEffect(() => {
    const measure = () => {
      const paper = paperRef.current;
      const next = paper && device !== 'desktop' ? measureOverflow(paper) : [];
      setIds((prev) => (prev.length === next.length && prev.every((v, i) => v === next[i]) ? prev : next));
    };
    measure();
  }, [design, device, remeasureKey, paperRef]);

  const key = `${device}:${ids.join(',')}`;
  if (device === 'desktop' || tool === 'pen' || ids.length === 0 || ignored === key) return null;

  const first = findNode(design, ids[0]);
  const name = first?.name ?? first?.type ?? $t('elemen');

  return (
    <div className="sticky top-0 z-30 h-0">
      <div className="pointer-events-none flex justify-center pt-1">
        <div
          role="status"
          className="pointer-events-auto flex max-w-[92%] items-center gap-2 rounded-lg border border-amber-500/40 bg-panel px-3 py-1.5 text-[12px] text-ink shadow-lg"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <TriangleAlert size={14} className="shrink-0 text-amber-400" />
          <span className="min-w-0 truncate">
            {$t('{0} elemen keluar dari lebar {1} (mulai dari "{2}")', ids.length, LABEL[device], name)}
          </span>
          <button type="button" className={`${btn} bg-accent text-white hover:bg-accent`} onClick={() => useEditor.getState().applyAutoResponsive()}>
            {$t('Perbaiki otomatis')}
          </button>
          <button type="button" className={`${btn} text-muted hover:text-ink`} onClick={() => useEditor.getState().select(ids[0])}>
            {$t('Pilih elemen')}
          </button>
          <button type="button" className={`${btn} text-muted hover:text-ink`} onClick={() => setIgnored(key)} title={$t('Sembunyikan peringatan ini')}>
            {$t('Abaikan')}
          </button>
        </div>
      </div>
    </div>
  );
}
