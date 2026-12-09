import { useState } from 'react';
import { X } from 'lucide-react';
import { useEditor, cloneWithNewIds } from './store';
import TemplatePreview from './TemplatePreview';
import type { TemplateItem } from './templateTypes';
import { $t } from '../i18n/index';

interface Props {
  template: TemplateItem;
  onClose: () => void;
}

export default function TemplateDialog({ template, onClose }: Props) {
  const design = useEditor((s) => s.design);
  const setDesign = useEditor((s) => s.setDesign);
  const select = useEditor((s) => s.select);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const addFont = useEditor((s) => s.addFont);                         
  const adoptFonts = () => template.fonts?.forEach((f) => addFont(f)); 

  const hasContent = (design.children?.length ?? 0) > 0;

  const replacePage = () => {
    if (hasContent && !confirmReplace) {
      setConfirmReplace(true);
      return;
    }
    adoptFonts();
    setDesign(cloneWithNewIds(template.structure));
    select(null);
    onClose();
  };

  const appendBelow = () => {
    const copy = cloneWithNewIds(template.structure);
    adoptFonts();
    setDesign({ ...design, children: [...(design.children ?? []), ...(copy.children ?? [])] });
    select(null);
    onClose();
  };

  return (
    <div
      className="chrome fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={$t('Template {0}', template.name)}
        className="flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-edge bg-panel text-ink shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-edge px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold">{template.name}</h2>
            {template.category && (
              <span className="mt-1 inline-block rounded-full border border-edge px-2 py-0.5 text-[11px] text-muted">
                {template.category}
              </span>
            )}
          </div>
          <button autoFocus onClick={onClose} aria-label={$t('Tutup')} className="text-muted hover:text-ink">
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto p-5">
          <TemplatePreview structure={template.structure} fonts={template.fonts} ratio={0.62} className="border border-edge" />
          {template.description && (
            <p className="mt-4 text-[13px] leading-5 text-muted">{template.description}</p>
          )}
          {template.credit && (
            <p className="mt-3 rounded-md border border-edge px-3 py-2 text-[12px] leading-5 text-muted">
              <span className="font-medium text-ink">{$t('Sumber / lisensi:')}</span> {template.credit}
              <span className="mt-0.5 block text-[11px]">{$t('Jika lisensinya mewajibkan atribusi, cantumkan kredit ini saat Anda menerbitkan halaman.')}</span>
            </p>
          )}
          {confirmReplace && (
            <p role="alert" className="mt-4 rounded-md bg-amber-500/10 px-3 py-2 text-[13px] text-amber-400">
              {$t('Halaman Anda saat ini akan diganti seluruhnya. Anda masih bisa membatalkannya dengan Ctrl+Z.')}
            </p>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-edge px-5 py-3">
          <button
            onClick={appendBelow}
            className="h-9 rounded-md border border-edge px-4 text-sm hover:bg-raised"
          >
            {$t('Tambahkan di bawah halaman')}
          </button>
          <button
            onClick={replacePage}
            className="h-9 rounded-md bg-accent px-4 text-sm font-medium text-white"
          >
            {confirmReplace ? $t('Ya, ganti halaman') : $t('Ganti seluruh halaman')}
          </button>
        </div>
      </div>
    </div>
  );
}
