import { useEffect, useMemo, useState } from 'react';
import { Search, ClipboardPaste, Package, X } from 'lucide-react';
import { useDraggable } from '@dnd-kit/core';
import { cloneWithNewIds } from './store';
import { addFree } from './freeLayout';
import { useLibrary } from './libraryStore';
import type { SavedComponent } from './libraryStore';
import ImportDialog from './ImportDialog';
import TemplatePreview from './TemplatePreview';
import { componentNode, useComponentLibrary } from './componentsStore';
import type { LibraryComponent } from './componentsStore';
import { useUi } from './uiStore';
import { $t } from '../i18n/index';

function SavedCard({ item }: { item: SavedComponent }) {
  const remove = useLibrary((s) => s.remove);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: 'saved-' + item.id,
    data: { kind: 'saved', id: item.id },
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => addFree(cloneWithNewIds(item.node))}
      className={`relative cursor-grab rounded-lg border border-edge bg-raised p-3 text-left hover:border-accent active:cursor-grabbing ${
        isDragging ? 'opacity-40' : ''
      }`}
    >
      <Package size={20} className="mb-2 text-accent" />
      <div className="truncate pr-4 text-[13px] font-medium text-ink">{item.name}</div>
      <button
        title={$t('Hapus dari Komponen Saya')}
        aria-label={$t('Hapus {0}', item.name)}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          if (confirm($t('Hapus "{0}" dari Komponen Saya?', item.name))) remove(item.id);
        }}
        className="absolute right-1.5 top-1.5 text-muted hover:text-red-400"
      >
        <X size={14} />
      </button>
    </div>
  );
}

function LibraryCard({ item }: { item: LibraryComponent }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: 'lib-' + item.id,
    data: { kind: 'library', id: item.id },
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      title={item.description ?? item.name}
      onClick={() => addFree(cloneWithNewIds(componentNode(item)))}
      className={`cursor-grab rounded-lg border border-edge bg-raised p-2 text-left hover:border-accent active:cursor-grabbing ${
        isDragging ? 'opacity-40' : ''
      }`}
    >
      <div className="pointer-events-none mb-2 overflow-hidden rounded-md">
        <TemplatePreview structure={item.structure} ratio={0.6} />
      </div>
      <div className="truncate text-[13px] font-medium text-ink">{item.name}</div>
      <div className="truncate text-[11px] text-muted">{item.type ?? $t('Lainnya')}</div>
    </div>
  );
}

function LibrarySection({ query }: { query: string }) {
  const adminMode = useUi((s) => s.adminMode);
  const { items, status, load } = useComponentLibrary();
  const [category, setCategory] = useState('Semua');

  useEffect(() => {
    void load(adminMode);
  }, [load, adminMode]);

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(items.map((c) => c.type ?? 'Lainnya')))],
    [items]
  );
  const shown = items.filter(
    (c) =>
      (category === 'Semua' || (c.type ?? 'Lainnya') === category) &&
      `${c.name} ${c.type ?? ''} ${c.description ?? ''}`.toLowerCase().includes(query)
  );

  if (status === 'error' && items.length === 0) {
    return (
      <div className="mb-5 rounded-md border border-edge p-3 text-[11px] leading-4 text-muted">
        {$t('Pustaka Layzen belum bisa dimuat.')}{' '}
        <button onClick={() => void load(adminMode)} className="text-accent hover:underline">{$t('Coba lagi')}</button>
      </div>
    );
  }
  if (items.length === 0) return null;

  return (
    <div className="mb-5">
      <h3 className="mb-2 text-xs font-semibold text-ink">{$t('Pustaka Layzen')}</h3>
      {categories.length > 2 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className={`rounded-full px-2.5 py-0.5 text-[11px] ${
                category === c ? 'bg-accent text-white' : 'bg-raised text-muted hover:text-ink'
              }`}
            >
              {$t(c)}
            </button>
          ))}
        </div>
      )}
      {shown.length === 0 ? (
        <p className="text-[11px] text-muted">{$t('Tidak ada komponen yang cocok.')}</p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {shown.map((item) => (
            <LibraryCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ComponentsTab() {
  const [query, setQuery] = useState('');
  const [importing, setImporting] = useState(false);
  const saved = useLibrary((s) => s.items);
  const libStatus = useComponentLibrary((s) => s.status);
  const libCount = useComponentLibrary((s) => s.items.length);
  const q = query.trim().toLowerCase();
  const savedShown = saved.filter((i) => i.name.toLowerCase().includes(q));

  return (
    <div className="p-3">
      <div className="relative mb-3">
        <Search size={14} className="absolute left-2.5 top-2.5 text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={$t('Cari komponen')}
          aria-label={$t('Cari komponen')}
          className="h-9 w-full rounded-md border border-edge bg-app pl-8 pr-2 text-[13px] text-ink outline-none focus:border-accent"
        />
      </div>

      <button
        onClick={() => setImporting(true)}
        className="mb-4 flex h-9 w-full items-center justify-center gap-2 rounded-md border border-dashed border-accent text-[13px] font-medium text-accent hover:bg-accent/10"
      >
        <ClipboardPaste size={15} /> {$t('Import HTML')}
      </button>

      <p className="mb-4 text-[11px] leading-4 text-muted">
        {$t('Komponen siap pakai seperti navbar, hero, kartu, dan footer. Seret ke canvas atau klik untuk menambahkan.')}
      </p>

      <LibrarySection query={q} />

      {savedShown.length > 0 && (
        <div className="mb-5">
          <h3 className="mb-2 text-xs font-semibold text-ink">{$t('Komponen Saya')}</h3>
          <div className="grid grid-cols-2 gap-2">
            {savedShown.map((item) => (
              <SavedCard key={item.id} item={item} />
            ))}
          </div>
        </div>
      )}

      {libStatus === 'ready' && libCount === 0 && saved.length === 0 && (
        <p className="rounded-md border border-edge p-3 text-[11px] leading-4 text-muted">
          {$t('Belum ada komponen. Komponen dari Layzen muncul di sini setelah admin menayangkannya. Anda juga bisa menyimpan hasil Impor HTML ke Komponen Saya.')}
        </p>
      )}

      {importing && <ImportDialog onClose={() => setImporting(false)} />}
    </div>
  );
}
