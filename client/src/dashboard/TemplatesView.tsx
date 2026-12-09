import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { CirclePlus, Eye, FileUp, Lock, Plus, SearchX, Smartphone, WandSparkles, CircleCheck } from 'lucide-react';
import { buildPage } from '../editor/generator';
import { useDash } from './dashStore';
import { useProjects } from './projectsStore';
import { BLANK } from './blank';
import { CATEGORIES, FEATURED, starterTree, useCatalog, useUseTemplate } from './starterTemplates';
import type { CatalogItem } from './starterTemplates';
import ImportHtmlDialog from './ImportHtmlDialog';
import { EmptyState, PageHeader, SearchField, SelectBox, ViewToggle } from './ui';
import { FOCUS, GHOST_BTN, PRIMARY_BTN } from './dashStyles';
import { CatalogPreview } from './ProjectPreview';
import { $t } from '../i18n/index';

const SORTS = ['Paling Populer', 'Nama A–Z'];
const CHIP_ICONS = [CircleCheck, Smartphone, WandSparkles];

function FeaturedMock() {
  const { bg, accent } = FEATURED.tone;
  return (
    <div aria-hidden className="w-full max-w-md rounded-xl border border-white/10 p-3 shadow-2xl" style={{ background: '#0b0d14' }}>
      <div className="mb-3 flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-red-500" /><span className="h-2 w-2 rounded-full bg-amber-500" /><span className="h-2 w-2 rounded-full bg-emerald-500" />
        <span className="mx-auto flex items-center gap-1 rounded-full bg-white/5 px-3 py-0.5 text-[10px] text-white/60"><Lock size={9} /> aurora.layzen.io</span>
      </div>
      <div className="rounded-lg p-4" style={{ background: bg }}>
        <div className="mb-4 flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs text-white"><span className="flex h-4 w-4 items-center justify-center rounded text-[9px]" style={{ background: accent }}>A</span> {$t('Aurora Tech')}</span>
          <span className="h-1.5 w-8 rounded-full" style={{ background: '#c9b8ff' }} />
        </div>
        <div className="flex gap-4">
          <div className="flex-1 space-y-2">
            <span className="block h-3 w-3/4 rounded-full bg-white/70" />
            <span className="block h-1.5 w-full rounded-full bg-white/25" />
            <span className="block h-1.5 w-2/3 rounded-full bg-white/25" />
            <div className="flex gap-2 pt-2"><span className="h-5 w-14 rounded" style={{ background: accent }} /><span className="h-5 w-12 rounded bg-white/10" /></div>
          </div>
          <span className="h-16 w-24 rounded-lg bg-white/5" />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {['#34d399', '#fbbf24', '#c4b5fd'].map((c) => (
            <span key={c} className="h-11 rounded-md bg-white/5 p-2"><span className="block h-2 w-2 rounded-full" style={{ background: c }} /></span>
          ))}
        </div>
      </div>
    </div>
  );
}

function TemplateCard({ t, i, onUse, disabled }: { t: CatalogItem; i: number; onUse: (t: CatalogItem) => void; disabled: boolean }) {
  return (
    <article
      className="dash-in group overflow-hidden rounded-2xl border border-edge bg-panel transition duration-300 hover:-translate-y-1 hover:border-accent/50 hover:shadow-[0_14px_30px_-14px_rgba(79,70,229,0.4)]"
      style={{ '--d': `${i * 50}ms` } as CSSProperties}
    >
      <div className="aspect-5/3 overflow-hidden"><div className="h-full transition-transform duration-500 group-hover:scale-105"><CatalogPreview t={t} ratio={0.6} /></div></div>
      <div className="p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex min-w-0 items-center gap-2 text-base font-semibold">
            <span className="h-4 w-1 shrink-0 rounded-full" style={{ background: t.tone.accent }} />
            <span className="truncate">{t.name}</span>
          </h3>
          <span className="shrink-0 font-mono text-[10px] text-muted">{t.tag}</span>
        </div>
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink/70">{t.desc}</p>
        <div className="mt-4 flex items-center justify-between text-[11px] text-muted">
          <span className="flex items-center gap-1.5"><t.icon size={13} /> {t.meta}</span>
          <button onClick={() => onUse(t)} disabled={disabled} aria-label={$t('Gunakan template {0}', t.name)}
            className={`flex h-8 w-8 items-center justify-center rounded-lg bg-raised text-ink transition hover:bg-accent hover:text-white disabled:opacity-50 ${FOCUS}`}>
            <Plus size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}

export default function TemplatesView({ onOpen }: { onOpen: (id: number) => void }) {
  const notify = useDash((s) => s.notify);
  const create = useProjects((s) => s.create);
  const catalog = useCatalog();
  const { use, busy } = useUseTemplate(onOpen);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Semua Template');
  const [sort, setSort] = useState(SORTS[0]);
  const [mode, setMode] = useState<'grid' | 'list'>('grid');
  const [importing, setImporting] = useState(false);

  const chips = useMemo(() => {
    const extra = catalog.map((c) => c.category).filter((c) => !CATEGORIES.includes(c));
    return ['Semua Template', ...CATEGORIES, ...Array.from(new Set(extra))];
  }, [catalog]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const l = catalog.filter(
      (t) => (category === 'Semua Template' || t.category === category) &&
        (!q || `${t.name} ${t.category} ${t.desc}`.toLowerCase().includes(q)),
    );
    return sort === 'Nama A–Z' ? [...l].sort((a, b) => a.name.localeCompare(b.name, 'id')) : l;
  }, [catalog, query, category, sort]);

  const featuredItem = { key: 'featured', name: FEATURED.name, desc: FEATURED.desc, tone: FEATURED.tone };

  const preview = () => {
    const { single } = buildPage(starterTree(FEATURED.name, FEATURED.desc, FEATURED.tone));
    window.open(URL.createObjectURL(new Blob([single], { type: 'text/html' })), '_blank');
  };

  const blank = async () => {
    try {
      onOpen(await create({ name: $t('Tanpa judul'), tree: BLANK }));
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal membuat proyek'));
    }
  };

  return (
    <div>
      <PageHeader title={$t('Galeri Template')} desc={$t('Pilih template siap pakai yang responsif dan dapat disesuaikan langsung dengan Visual Builder Layzen.')} />

      <section className="dash-in relative mb-8 overflow-hidden rounded-3xl border border-edge bg-panel shadow-[0_1px_3px_rgba(16,24,40,0.07)]">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-accent/10 blur-[90px]" />
        <div className="relative grid items-center gap-8 p-8 lg:grid-cols-2 lg:p-10">
          <div>
            <h2 className="text-2xl font-semibold">{FEATURED.name}</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink/80">{FEATURED.desc}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {FEATURED.chips.map((c, i) => {
                const Icon = CHIP_ICONS[i];
                return <span key={c} className="inline-flex items-center gap-2 rounded-lg bg-raised px-3 py-1.5 text-xs"><Icon size={13} className="text-emerald-600" /> {c}</span>;
              })}
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <button onClick={() => use(featuredItem)} disabled={busy !== null} className={PRIMARY_BTN}><CirclePlus size={16} /> {$t('Gunakan Template')}</button>
              <button onClick={preview} className={GHOST_BTN}><Eye size={16} /> {$t('Pratinjau Langsung')}</button>
            </div>
          </div>
          <div className="flex justify-center lg:justify-end"><FeaturedMock /></div>
        </div>
      </section>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchField value={query} onChange={setQuery} placeholder={$t('Cari nama template, gaya, atau fitur...')} className="min-w-60 flex-1" />
        <SelectBox prefix={$t('Urutkan:')} value={sort} onChange={setSort} options={SORTS} />
        <ViewToggle mode={mode} onChange={setMode} />
      </div>

      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label={$t('Kategori template')}>
        {chips.map((c) => (
          <button key={c} role="tab" aria-selected={category === c} onClick={() => setCategory(c)}
            className={`h-9 rounded-lg px-4 text-[13px] transition ${FOCUS} ${category === c ? 'bg-accent text-white' : 'bg-raised text-ink/85 hover:bg-[#e4e8f4]'}`}>
            {c}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState icon={SearchX} title={$t('Template tidak ditemukan')} desc={$t('Coba kata kunci lain atau pilih kategori yang berbeda.')} />
      ) : mode === 'grid' ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{list.map((t, i) => <TemplateCard key={t.key} t={t} i={i} onUse={use} disabled={busy !== null} />)}</div>
      ) : (
        <div className="grid gap-3">
          {list.map((t) => (
            <article key={t.key} className="dash-in flex items-center gap-4 rounded-xl border border-edge bg-panel p-3 transition hover:border-accent/50">
              <div className="w-28 shrink-0 overflow-hidden rounded-lg"><CatalogPreview t={t} ratio={0.57} /></div>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-semibold">{t.name} <span className="ml-2 font-mono text-[10px] font-normal text-muted">{t.tag}</span></h3>
                <p className="mt-0.5 line-clamp-1 text-xs text-ink/70">{t.desc}</p>
                <p className="mt-0.5 text-[11px] text-muted">{t.meta}</p>
              </div>
              <button onClick={() => use(t)} disabled={busy !== null} className={`${PRIMARY_BTN} h-9`}><Plus size={14} /> {$t('Gunakan')}</button>
            </article>
          ))}
        </div>
      )}

      <section className="mt-10 flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-edge bg-linear-to-r from-[#b3c3f7] to-white p-8">
        <div className="flex max-w-lg items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent/30 text-[#461ed4]"><WandSparkles size={22} /></span>
          <div>
            <h2 className="text-lg font-semibold">{$t('Punya ide template sendiri?')}</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink/75">
              Mulai rancang dari kanvas kosong dengan grid fleksibel, atau impor potongan kode HTML yang sudah Anda miliki ke dalam editor Layzen.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <button onClick={blank} className={PRIMARY_BTN}>{$t('Mulai Kanvas Kosong')}</button>
          <button onClick={() => setImporting(true)} className={GHOST_BTN}><FileUp size={16} /> {$t('Impor HTML / CSS')}</button>
        </div>
      </section>
      {importing && <ImportHtmlDialog onClose={() => setImporting(false)} onOpen={onOpen} />}
    </div>
  );
}
