import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useTemplates } from './templatesStore';
import TemplatePreview from './TemplatePreview';
import TemplateDialog from './TemplateDialog';
import type { TemplateItem } from './templateTypes';
import { $t } from '../i18n/index';

export default function TemplatesTab() {
  const { items, status, error, load } = useTemplates();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Semua');
  const [selected, setSelected] = useState<TemplateItem | null>(null);

  useEffect(() => {
    void load();
  }, [load]);

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(items.map((t) => t.category ?? 'Lainnya')))],
    [items]
  );
  
  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () =>
      items.filter(
        (t) =>
          (category === 'Semua' || (t.category ?? 'Lainnya') === category) &&
          t.name.toLowerCase().includes(q)
      ),
    [items, category, q]
  );

  return (
    <div className="p-3">
      <div className="relative mb-4">
        <Search size={14} className="absolute left-2.5 top-2.5 text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={$t('Cari template web')}
          className="h-9 w-full rounded-md border border-edge bg-app pl-8 pr-2 text-[13px] text-ink outline-none focus:border-accent"
        />
      </div>

      <h3 className="mb-2 text-[11px] font-semibold tracking-wider text-muted">{$t('KATEGORI')}</h3>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`rounded-full px-3 py-1 text-[11px] ${
              category === c ? 'bg-accent text-white' : 'bg-raised text-muted hover:text-ink'
            }`}
          >
            {$t(c)}
          </button>
        ))}
      </div>

      {status === 'loading' && <p className="text-[13px] text-muted">{$t('Memuat template...')}</p>}

      {status === 'error' && (
        <div className="rounded-md bg-red-500/10 px-3 py-2 text-[13px] text-red-400">
          {error}
          <button onClick={() => void load(true)} className="mt-1 block text-accent hover:underline">
            {$t('Coba lagi')}
          </button>
        </div>
      )}

      {status === 'ready' && items.length === 0 && (
        <p className="text-[13px] leading-5 text-muted">
          {$t('Belum ada template yang diterbitkan.')}
        </p>
      )}

      {status === 'ready' && items.length > 0 && shown.length === 0 && (
        <p className="text-[13px] text-muted">{$t('Tidak ada template yang cocok.')}</p>
      )}

      <div className="grid grid-cols-2 gap-2">
        {shown.map((t) => (
          <button
            key={t.id}
            onClick={() => setSelected(t)}
            className="rounded-lg border border-edge bg-raised p-2 text-left hover:border-accent"
          >
            <TemplatePreview structure={t.structure} fonts={t.fonts} />
            <div className="mt-2 truncate text-[13px] font-medium text-ink">{t.name}</div>
            <div className="truncate text-[11px] text-muted">{t.category ?? $t('Lainnya')}</div>
          </button>
        ))}
      </div>

      {selected && <TemplateDialog template={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
