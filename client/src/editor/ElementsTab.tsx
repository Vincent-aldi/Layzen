import { useState } from 'react';
import { Search, ClipboardPaste, PenTool } from 'lucide-react';
import { useDraggable } from '@dnd-kit/core';
import { addFree } from './freeLayout';
import { makeElement } from './presets';
import { SECTIONS } from './elementsCatalog';
import type { CatalogItem } from './elementsCatalog';
import ImportDialog from './ImportDialog';
import { useUi } from './uiStore';
import { $t } from '../i18n/index';

function DraggableCard({ item, compact }: { item: CatalogItem; compact?: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: 'el-' + item.key,
    data: { kind: 'new', key: item.key },
  });
  const Icon = item.icon;

  return (
    <button
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => addFree(makeElement(item.key))}
      title={compact ? `${item.label}: ${item.desc}` : undefined}
      className={`cursor-grab rounded-lg border border-edge bg-raised text-left hover:border-accent active:cursor-grabbing ${
        compact ? 'flex flex-col items-center gap-1.5 px-1.5 py-2.5 text-center' : 'p-3'
      } ${isDragging ? 'opacity-40' : ''}`}
    >
      <Icon size={compact ? 22 : 20} className={compact ? 'text-accent' : 'mb-2 text-accent'} />
      <div className={compact ? 'text-[11px] leading-3.5 font-medium text-ink' : 'text-[13px] font-medium text-ink'}>
        {item.label}
      </div>
      {!compact && <div className="text-[11px] leading-4 text-muted">{item.desc}</div>}
    </button>
  );
}

export default function ElementsTab() {
  const [query, setQuery] = useState('');
  const [importing, setImporting] = useState(false);
  const q = query.trim().toLowerCase();

  return (
    <div className="p-3">
      <div className="relative mb-3">
        <Search size={14} className="absolute left-2.5 top-2.5 text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari elemen web, grid, section"
          className="h-9 w-full rounded-md border border-edge bg-app pl-8 pr-2 text-[13px] text-ink outline-none focus:border-accent"
        />
      </div>

      <button
        onClick={() => setImporting(true)}
        className="mb-4 flex h-9 w-full items-center justify-center gap-2 rounded-md border border-dashed border-accent text-[13px] font-medium text-accent hover:bg-accent/10"
      >
        <ClipboardPaste size={15} /> {$t('Import HTML')}
      </button>

      <button
        onClick={() => useUi.getState().setTool('pen')}
        title={$t('Klik untuk menaruh titik, seret untuk kurva, Enter untuk selesai')}
        className="mb-4 flex h-9 w-full items-center justify-center gap-2 rounded-md border border-edge bg-raised text-[13px] font-medium text-ink hover:border-accent"
      >
        <PenTool size={15} className="text-accent" /> {$t('Pen tool: gambar bentuk bebas')}
      </button>

      <p className="mb-4 text-[11px] leading-4 text-muted">
        {$t('Seret kartu ke canvas atau panel Layer, atau klik untuk menambahkan ke elemen terpilih.')}
      </p>

      {SECTIONS.map((sec) => {
        const items = sec.items.filter((i) => i.label.toLowerCase().includes(q));
        if (items.length === 0) return null;
        return (
          <div key={sec.title} className="mb-5">
            <h3 className="mb-2 text-xs font-semibold text-ink">{sec.title}</h3>
            <div className={`grid gap-2 ${sec.compact ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {items.map((item) => (
                <DraggableCard key={item.key} item={item} compact={sec.compact} />
              ))}
            </div>
          </div>
        );
      })}

      {importing && <ImportDialog onClose={() => setImporting(false)} />}
    </div>
  );
}
