import { useMemo, useState } from 'react';
import { Download, Eye, Image as ImageIcon, Layers, PackageSearch, Pencil, Plus, Puzzle, ShieldCheck, ArrowDownUp } from 'lucide-react';
import { timeAgo } from './format';
import TemplatePreview from '../editor/TemplatePreview';
import { useAdm } from './adminHooks';
import { useAdminUi } from './adminStore';
import { BTN_LIGHT, BTN_PRIMARY, COMPONENT_STATUS, COMPONENT_TYPES, FOCUS, MUTED, TEXT } from './adminStyles';
import AssetsAdmin from './AssetsAdmin';
import { ComponentDialog, PreviewModal } from './dialogs';
import { Card, EmptyBox, ErrorBox, PageTitle, Pager, Pill, SearchBox, SelectBox, Skeleton, StatCard } from './ui';
import type { Tone } from './ui';
import type { AdminComponent } from './types';
import { $t, LOCALE } from '../i18n/index';

const PER = 6;
const STATUS_TONE: Record<string, Tone> = { live: 'green', draft: 'gray' };

export default function ComponentsView() {
  const [seg, setSeg] = useState<'komponen' | 'aset'>('komponen');
  const tabs = [
    { key: 'komponen', label: $t('Komponen'), icon: Puzzle },
    { key: 'aset', label: $t('Aset'), icon: ImageIcon },
  ] as const;
  return (
    <div>
      <div role="tablist" aria-label={$t('Bagian pustaka')} className="mb-6 inline-flex gap-1 rounded-xl bg-[#eef1fb] p-1">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button key={key} role="tab" aria-selected={seg === key} onClick={() => setSeg(key)}
            className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-medium transition ${FOCUS} ${seg === key ? 'bg-white text-[#4f46e5] shadow-sm' : `${MUTED} hover:text-[#0f1a36]`}`}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>
      {seg === 'komponen' ? <ComponentsPanel /> : <AssetsAdmin />}
    </div>
  );
}

function ComponentsPanel() {
  const { search, setSearch, notify } = useAdminUi();
  const { data, error, loading, reload } = useAdm<AdminComponent[]>('/components');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('new');
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<null | { initial?: AdminComponent; imp?: boolean }>(null);
  const [preview, setPreview] = useState<AdminComponent | null>(null);

  const all = useMemo(() => data ?? [], [data]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const l = all.filter((c) =>
      (!category || c.type === category) && (!status || (status === 'live' ? c.status === 'live' : c.status !== 'live')) &&
      (!q || `${c.name} ${c.description ?? ''}`.toLowerCase().includes(q)));
    return sort === 'name' ? [...l].sort((a, b) => a.name.localeCompare(b.name, 'id')) : l;
  }, [all, search, category, status, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER));
  const cur = Math.min(page, pages);
  const visible = filtered.slice((cur - 1) * PER, cur * PER);
  const live = all.filter((c) => c.status === 'live').length;
  const draft = all.filter((c) => c.status === 'draft').length;
  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };

  return (
    <div>
      <PageTitle title={$t('Pustaka Komponen')} desc={$t('Kelola dan pantau komponen UI siap pakai untuk visual builder Layzen.')}>
        <button onClick={() => setDialog({ imp: true })} className={BTN_LIGHT}><Download size={16} /> {$t('Import')}</button>
        <button onClick={() => setDialog({})} className={BTN_PRIMARY}><Plus size={16} /> {$t('Tambah Komponen')}</button>
      </PageTitle>

      <div className="grid gap-5 sm:grid-cols-3">
        {data ? (
          <>
            <StatCard label={$t('Total Komponen')} value={all.length.toLocaleString(LOCALE)} icon={Layers} sub={$t('Tersedia di library')} />
            <StatCard label={$t('Komponen Publish')} value={live.toLocaleString(LOCALE)} icon={ShieldCheck} tone="green" delay={60}
              sub={<span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />{all.length ? $t('{0}% sudah dipublikasikan', Math.round((live / all.length) * 1000) / 10) : $t('Belum ada komponen')}</span>} />
            <StatCard label={$t('Komponen Draf')} value={draft.toLocaleString(LOCALE)} icon={PackageSearch} tone="gray" delay={120} sub={$t('Belum dipublikasikan')} />
          </>
        ) : [0, 1, 2].map((i) => <Skeleton key={i} className="h-32" />)}
      </div>

      <Card className="mt-6 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <SearchBox value={search} onChange={reset(setSearch)} placeholder={$t('Cari komponen UI...')} className="min-w-55 flex-1" />
          <SelectBox label={$t('Kategori')} value={category} onChange={reset(setCategory)} options={[{ value: '', label: $t('Semua Kategori') }, ...COMPONENT_TYPES.map((t) => ({ value: t, label: t }))]} />
          <SelectBox label={$t('Status')} value={status} onChange={reset(setStatus)} options={[{ value: '', label: $t('Semua Status') }, ...Object.entries(COMPONENT_STATUS).map(([v, l]) => ({ value: v, label: l }))]} />
          <span className="inline-flex items-center gap-1.5 text-[#5d6882]"><ArrowDownUp size={14} />
            <SelectBox label={$t('Urutkan')} value={sort} onChange={reset(setSort)} options={[{ value: 'new', label: $t('Terbaru') }, { value: 'name', label: $t('Nama A–Z') }]} />
          </span>
        </div>
      </Card>

      {error && <div className="mt-5"><ErrorBox message={error} onRetry={reload} /></div>}

      <div className="mt-5 grid gap-5 grid-cols-[repeat(auto-fill,minmax(340px,1fr))]">
        {loading && !data && [0, 1, 2].map((i) => <Skeleton key={i} className="h-80" />)}
        {visible.map((c, i) => (
          <article key={c.id} className="dash-in rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(16,24,40,0.07)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_14px_30px_-14px_rgba(79,70,229,0.4)]"
            style={{ ['--d' as string]: `${i * 50}ms` }}>
            <div className="mb-3 flex items-center justify-between">
              <Pill tone="indigo">{c.type ?? $t('Lainnya')}</Pill>
              <Pill tone={STATUS_TONE[c.status] ?? 'gray'} dot>{COMPONENT_STATUS[c.status] ?? $t('Draf')}</Pill>
            </div>
            <button onClick={() => setPreview(c)} aria-label={$t('Pratinjau {0}', c.name)}
              className={`relative block aspect-4/3 w-full overflow-hidden rounded-xl bg-[#f6f6f6] ring-1 ring-[#e6eaf3] ${FOCUS}`}>
              <TemplatePreview structure={c.structure} fit="content" />
            </button>
            <h3 className={`mt-4 text-lg font-bold ${TEXT}`}>{c.name}</h3>
            <p className={`mt-1 line-clamp-2 min-h-10 text-[13px] leading-relaxed ${MUTED}`}>{c.description || $t('Belum ada deskripsi.')}</p>
            <div className="mt-3 flex items-center justify-between rounded-xl bg-[#f4f6fc] px-3 py-2.5 text-[13px] text-[#3b4660]">
              <span>{$t('Diubah')} {timeAgo(c.updated_at)}</span>
              <span className="flex gap-1">
                <button onClick={() => setPreview(c)} aria-label={$t('Pratinjau {0}', c.name)} className={`rounded-md p-1.5 hover:bg-white ${FOCUS}`}><Eye size={16} /></button>
                <button onClick={() => setDialog({ initial: c })} aria-label={$t('Ubah {0}', c.name)} className={`rounded-md p-1.5 hover:bg-white ${FOCUS}`}><Pencil size={16} /></button>
              </span>
            </div>
          </article>
        ))}
      </div>

      {data && filtered.length === 0 && (
        <Card className="mt-5">
          <EmptyBox icon={Puzzle} title={all.length === 0 ? $t('Belum ada komponen') : $t('Tidak ada komponen yang cocok')}
            desc={all.length === 0 ? $t('Tambahkan komponen pertama atau impor dari HTML.') : $t('Coba ubah kata kunci atau filter.')}
            action={all.length === 0 ? <button onClick={() => setDialog({})} className={BTN_PRIMARY}><Plus size={15} /> {$t('Tambah Komponen')}</button> : undefined} />
        </Card>
      )}

      {filtered.length > 0 && <Card className="mt-6 px-5 py-3"><Pager page={cur} total={filtered.length} per={PER} noun="komponen" onChange={setPage} /></Card>}

      {dialog && (
        <ComponentDialog initial={dialog.initial} startWithImport={dialog.imp} onClose={() => setDialog(null)}
          onSaved={(_, created) => { setDialog(null); reload(); notify(created ? $t('Komponen ditambahkan') : $t('Komponen diperbarui')); }}
          onDeleted={() => { setDialog(null); reload(); notify($t('Komponen dipindahkan ke Sampah')); }} />
      )}
      {preview && <PreviewModal title={preview.name} structure={preview.structure} onClose={() => setPreview(null)} />}
    </div>
  );
}
