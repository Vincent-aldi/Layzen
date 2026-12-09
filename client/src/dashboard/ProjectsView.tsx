import { useMemo, useState } from 'react';
import { FolderOpen, Plus, SearchX } from 'lucide-react';
import { useDash } from './dashStore';
import { useProjects } from './projectsStore';
import { ProjectCard, ProjectRow } from './ProjectCard';
import { useProjectActions } from './useProjectActions';
import { BLANK } from './blank';
import { EmptyState, PageHeader, Pagination, SearchField, SelectBox, Skeleton, ViewToggle } from './ui';
import { PRIMARY_BTN } from './dashStyles';
import { usePrefs } from '../prefsStore';
import { $t } from '../i18n/index';

const PER_PAGE = 6;
const SORTS = ['Terakhir Diubah', 'Terlama', 'Nama A–Z'];

export default function ProjectsView({ onOpen }: { onOpen: (id: number) => void }) {
  const { search, setSearch, notify } = useDash();
  const { items, loaded, error, create } = useProjects();
  const { menu, dialogs } = useProjectActions(onOpen);

  const [category, setCategory] = useState('Semua');
  const [sort, setSort] = useState(SORTS[0]);
  const [mode, setMode] = useState<'grid' | 'list'>(() => usePrefs.getState().prefs.projectView);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(items.map((p) => p.category).filter((c): c is string => !!c)))],
    [items],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter(
      (p) => (category === 'Semua' || p.category === category) && (!q || p.project_name.toLowerCase().includes(q)),
    );
    const by: Record<string, (a: typeof list[number], b: typeof list[number]) => number> = {
      'Terakhir Diubah': (a, b) => +new Date(b.updated_at) - +new Date(a.updated_at),
      Terlama: (a, b) => +new Date(a.updated_at) - +new Date(b.updated_at),
      'Nama A–Z': (a, b) => a.project_name.localeCompare(b.project_name, 'id'),
    };
    return [...list].sort(by[sort]);
  }, [items, search, category, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const cur = Math.min(page, pages);
  const visible = filtered.slice((cur - 1) * PER_PAGE, cur * PER_PAGE);

  const createNew = async () => {
    setBusy(true);
    try {
      onOpen(await create({ name: $t('Tanpa judul'), tree: BLANK }));
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal membuat proyek'));
      setBusy(false);
    }
  };

  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };

  return (
    <div>
      <PageHeader title={$t('Semua Proyek')} desc={$t('Kelola, sunting, dan pantau seluruh proyek website Anda.')} />

      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-edge bg-panel p-4">
        <SearchField value={search} onChange={reset(setSearch)} placeholder={$t('Cari berdasarkan judul...')} className="min-w-55 flex-1" />
        <SelectBox prefix={$t('Kategori:')} value={category} onChange={reset(setCategory)} options={categories} />
        <SelectBox value={sort} onChange={reset(setSort)} options={SORTS} />
        <div className="ml-auto flex items-center gap-3">
          <ViewToggle mode={mode} onChange={setMode} />
          <button onClick={createNew} disabled={busy} className={PRIMARY_BTN}><Plus size={16} /> {$t('Buat Proyek Baru')}</button>
        </div>
      </div>

      {error && <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {!loaded ? (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72" />)}</div>
      ) : items.length === 0 ? (
        <EmptyState icon={FolderOpen} title={$t('Belum ada proyek')} desc={$t('Buat proyek pertama Anda atau mulai dari template siap pakai.')}
          action={<button onClick={createNew} className={PRIMARY_BTN}><Plus size={16} /> {$t('Buat Proyek Baru')}</button>} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={SearchX} title={$t('Tidak ada proyek yang cocok')} desc={$t('Coba ubah kata kunci pencarian atau filter kategori.')} />
      ) : mode === 'grid' ? (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((p, i) => <ProjectCard key={p.id} project={p} onOpen={onOpen} menu={menu} delay={i * 60} />)}
        </div>
      ) : (
        <div className="grid gap-3">
          {visible.map((p) => <ProjectRow key={p.id} project={p} onOpen={onOpen} menu={menu} />)}
        </div>
      )}

      {loaded && filtered.length > 0 && (
        <Pagination page={cur} pages={pages} total={filtered.length} perPage={PER_PAGE} noun="proyek" onChange={setPage} />
      )}
      {dialogs}
    </div>
  );
}
