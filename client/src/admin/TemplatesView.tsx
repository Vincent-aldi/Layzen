import { useMemo, useState } from 'react';
import { ArrowDownUp, CircleCheck, Copy, Eye, FileArchive, FilePen, FileText, LayoutTemplate, Link2, Pencil, Plus, Settings2, Tag, Trash2 } from 'lucide-react';
import { timeAgo } from './format';
import TemplatePreview from '../editor/TemplatePreview';
import { TEMPLATE_CATEGORIES } from '../editor/templateTypes';
import { adm } from './adminApi';
import { useAdm } from './adminHooks';
import { useAdminUi } from './adminStore';
import { BTN_LIGHT, BTN_PRIMARY, FOCUS, MUTED, TEXT } from './adminStyles';
import AddTemplateDialog from './AddTemplateDialog';
import { PreviewModal, TemplateDialog } from './dialogs';
import { Card, ConfirmModal, EmptyBox, ErrorBox, Modal, PageTitle, Pager, Pill, RowMenu, SearchBox, SelectBox, Skeleton, StatCard } from './ui';
import type { AdminTemplate } from './types';
import { $t, LOCALE } from '../i18n/index';

const PER = 6;

export default function TemplatesView({ onEdit }: { onEdit: (id: number) => void }) {
  const { search, setSearch, notify } = useAdminUi();
  const { data, error, loading, reload, mutate } = useAdm<AdminTemplate[]>('/templates');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('popular');
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<null | 'new' | AdminTemplate>(null);
  const [preview, setPreview] = useState<AdminTemplate | null>(null);
  const [removing, setRemoving] = useState<AdminTemplate | null>(null);
  const [cats, setCats] = useState(false);

  const all = useMemo(() => data ?? [], [data]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const l = all.filter((t) =>
      (!category || t.category === category) &&
      (!status || (status === 'published') === t.is_published) &&
      (!q || `${t.name} ${t.category ?? ''} ${t.description ?? ''}`.toLowerCase().includes(q)));
    const by: Record<string, (a: AdminTemplate, b: AdminTemplate) => number> = {
      popular: (a, b) => (b.usage_count ?? 0) - (a.usage_count ?? 0),
      new: (a, b) => +new Date(b.updated_at) - +new Date(a.updated_at),
      name: (a, b) => a.name.localeCompare(b.name, 'id'),
    };
    return [...l].sort(by[sort]);
  }, [all, search, category, status, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER));
  const cur = Math.min(page, pages);
  const visible = filtered.slice((cur - 1) * PER, cur * PER);
  const published = all.filter((t) => t.is_published).length;
  const usedCats = new Set(all.map((t) => t.category ?? 'Lainnya')).size;
  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };

  // Mengganti status langsung dari kartu. Server menolak template kosong, dan pesannya ditampilkan sebagai notifikasi.
  const [pending, setPending] = useState<number | null>(null);
  const setPublished = async (t: AdminTemplate, next: boolean) => {
    if (pending !== null) return;
    setPending(t.id);
    try {
      const meta = await adm<Partial<AdminTemplate>>('/templates/' + t.id, { method: 'PUT', body: { is_published: next } });
      mutate((l) => l.map((x) => (x.id === t.id ? { ...x, ...meta } : x)));
      notify(meta.is_published ? $t('Template diterbitkan') : $t('Template ditarik dari galeri'));
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal mengubah status'));
    } finally {
      setPending(null);
    }
  };

  const duplicate = async (t: AdminTemplate) => {
    try {
      const copy = await adm<AdminTemplate>('/templates/' + t.id + '/duplicate', { method: 'POST' });
      mutate((l) => [{ ...copy, usage_count: 0 }, ...l]);
      notify($t('Template disalin sebagai draf'));
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal menyalin template'));
    }
  };

  const remove = async (t: AdminTemplate) => {
    try {
      await adm('/templates/' + t.id, { method: 'DELETE' });
      mutate((l) => l.filter((x) => x.id !== t.id));
      notify($t('Template dipindahkan ke Sampah'));
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal menghapus'));
    }
  };

  return (
    <div>
      <PageTitle title={$t('Manajemen Template')} desc={$t('Kelola template website siap pakai, status publikasi, dan pemakaiannya oleh pengguna Layzen.')}>
        <button onClick={() => setCats(true)} className={BTN_LIGHT}><Tag size={16} /> {$t('Kelola Kategori')}</button>
        <button onClick={() => setDialog('new')} className={BTN_PRIMARY}><Plus size={16} /> {$t('Tambah Template')}</button>
      </PageTitle>

      <div className="grid gap-5 sm:grid-cols-3">
        {data ? (
          <>
            <StatCard label={$t('Total Template')} value={all.length.toLocaleString(LOCALE)} icon={LayoutTemplate} sub={$t('Tersedia di {0} kategori', usedCats)} />
            <StatCard label={$t('Template Publik')} value={published.toLocaleString(LOCALE)} icon={CircleCheck} tone="green" delay={60}
              sub={<span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />{$t('Siap digunakan pengguna')}</span>} />
            <StatCard label={$t('Draf')} value={(all.length - published).toLocaleString(LOCALE)} icon={FilePen} tone="amber" delay={120} sub={$t('Belum terbit di galeri')} />
          </>
        ) : [0, 1, 2].map((i) => <Skeleton key={i} className="h-32" />)}
      </div>

      <Card className="mt-6 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <SearchBox value={search} onChange={reset(setSearch)} placeholder={$t('Cari judul template, kategori, atau kata kunci...')} className="min-w-55 flex-1" />
          <SelectBox label={$t('Kategori')} value={category} onChange={reset(setCategory)} options={[{ value: '', label: $t('Semua Kategori') }, ...TEMPLATE_CATEGORIES.map((c) => ({ value: c, label: c }))]} />
          <SelectBox label={$t('Status')} value={status} onChange={reset(setStatus)} options={[{ value: '', label: $t('Semua Status') }, { value: 'published', label: $t('Terbit') }, { value: 'draft', label: $t('Draf') }]} />
          <span className="inline-flex items-center gap-1.5 text-[#5d6882]"><ArrowDownUp size={14} />
            <SelectBox label={$t('Urutkan')} value={sort} onChange={reset(setSort)} options={[{ value: 'popular', label: $t('Terpopuler') }, { value: 'new', label: $t('Terbaru') }, { value: 'name', label: $t('Nama A–Z') }]} />
          </span>
        </div>
      </Card>

      {error && <div className="mt-5"><ErrorBox message={error} onRetry={reload} /></div>}

      <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {loading && !data && [0, 1, 2].map((i) => <Skeleton key={i} className="h-80" />)}
        {visible.map((t, i) => (
          <article key={t.id} className="dash-in flex h-full flex-col rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(16,24,40,0.07)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_14px_30px_-14px_rgba(79,70,229,0.4)]"
            style={{ ['--d' as string]: `${i * 50}ms` }} aria-label={t.name}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <Pill tone="indigo">{t.category ?? $t('Lainnya')}</Pill>
              {(t.source_type === 'url' || t.source_type === 'zip') && (
                <span title={t.source_url ?? undefined}>
                  <Pill tone="blue">
                    {t.source_type === 'url' ? <Link2 size={11} /> : <FileArchive size={11} />} {t.source_type === 'url' ? $t('Dari link') : $t('Dari ZIP')}
                  </Pill>
                </span>
              )}
            </div>
            <button onClick={() => setPreview(t)} aria-label={$t('Pratinjau {0}', t.name)} className={`block w-full overflow-hidden rounded-xl bg-[#f4f6fc] ring-1 ring-[#e6eaf3] ${FOCUS}`}>
              <TemplatePreview structure={t.structure} ratio={0.55} />
            </button>
            <h3 className={`mt-4 text-lg font-bold ${TEXT}`}>{t.name}</h3>
            <p className={`mt-1 line-clamp-2 min-h-10 text-[13px] leading-relaxed ${MUTED}`}>{t.description || $t('Belum ada deskripsi.')}</p>
            {t.credit && <p title={t.credit} className={`mt-1 truncate text-xs ${MUTED}`}>{$t('Sumber:')} {t.credit}</p>}

            <div className="mt-auto">
              <StatusSwitch name={t.name} published={t.is_published} busy={pending === t.id} onChange={(next) => void setPublished(t, next)} />

              <div className="mt-3 rounded-xl bg-[#f4f6fc] px-3 py-2.5 text-[13px] text-[#3b4660]">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <p className="flex min-w-0 items-center gap-1.5 text-xs leading-4">
                    <FileText size={13} className="shrink-0" /> {(t.usage_count ?? 0).toLocaleString(LOCALE)} dipakai <span aria-hidden>•</span> {$t('Diubah')} {timeAgo(t.updated_at)}
                  </p>
                  <div className="flex shrink-0 items-center gap-1">
                    <button onClick={() => setPreview(t)} aria-label={$t('Pratinjau {0}', t.name)} title={$t('Pratinjau')} className={`rounded-lg p-1.5 text-[#3b4660] hover:bg-white ${FOCUS}`}><Eye size={15} /></button>
                    <RowMenu label={$t('Opsi {0}', t.name)} items={[
                      { label: $t('Duplikat'), icon: Copy, onClick: () => void duplicate(t) },
                      { label: $t('Pindahkan ke Sampah'), icon: Trash2, danger: true, onClick: () => setRemoving(t) },
                    ]} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setDialog(t)} aria-label={$t('Ubah info {0}', t.name)} className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#3b4660] ring-1 ring-[#dfe4f0] hover:bg-[#eef1fb] ${FOCUS}`}>
                    <Settings2 size={14} /> {$t('Ubah info')}
                  </button>
                  <button onClick={() => onEdit(t.id)} aria-label={`${t.is_published ? 'Edit isi' : 'Lanjutkan edit'} ${t.name}`} className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${t.is_published ? 'bg-[#e4e6fb] text-[#4f46e5] hover:bg-[#d6daf8]' : 'bg-[#4f46e5] text-white hover:bg-[#4338ca]'} ${FOCUS}`}>
                    <Pencil size={14} /> {t.is_published ? $t('Edit isi') : $t('Lanjutkan edit')}
                  </button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      {data && filtered.length === 0 && (
        <Card className="mt-5">
          <EmptyBox icon={LayoutTemplate} title={all.length === 0 ? $t('Belum ada template') : $t('Tidak ada template yang cocok')}
            desc={all.length === 0 ? $t('Buat template pertama, impor dari link atau file ZIP, atau jalankan node scripts/seedTemplates.js di folder server untuk memuat template bawaan.') : $t('Coba ubah kata kunci atau filter.')}
            action={all.length === 0 ? <button onClick={() => setDialog('new')} className={BTN_PRIMARY}><Plus size={15} /> {$t('Tambah Template')}</button> : undefined} />
        </Card>
      )}
      {filtered.length > 0 && <Card className="mt-6 px-5 py-3"><Pager page={cur} total={filtered.length} per={PER} noun="template" onChange={setPage} /></Card>}

      {dialog === 'new' && (
        <AddTemplateDialog onClose={() => setDialog(null)} onCreated={(saved) => { setDialog(null); onEdit(saved.id); }} />
      )}
      {dialog && dialog !== 'new' && (
        <TemplateDialog initial={dialog} onClose={() => setDialog(null)}
          onSaved={(saved) => {
            setDialog(null);
            mutate((l) => l.map((x) => (x.id === saved.id ? { ...x, ...saved } : x)));
            notify($t('Info template disimpan'));
          }} />
      )}
      {preview && <PreviewModal title={preview.name} structure={preview.structure} onClose={() => setPreview(null)} />}
      {removing && (
        <ConfirmModal title={$t('Pindahkan ke Sampah?')} confirmLabel={$t('Pindahkan ke Sampah')}
          message={$t('“{0}” akan dipindahkan ke Sampah dan bisa dipulihkan selama 30 hari.{1} Proyek pengguna yang sudah dibuat dari template ini tidak terpengaruh.', removing.name, removing.is_published ? ' Template ini sedang terbit dan akan hilang dari galeri pengguna.' : '')}
          onConfirm={() => remove(removing)} onClose={() => setRemoving(null)} />
      )}
      {cats && (
        <Modal title={$t('Kategori template')} onClose={() => setCats(false)}>
          <p className={`mb-3 text-sm ${MUTED}`}>{$t('Daftar kategori bersifat tetap di server. Angka menunjukkan jumlah template di tiap kategori.')}</p>
          <ul className="divide-y divide-[#eef0f7] rounded-xl bg-[#f4f6fc]">
            {TEMPLATE_CATEGORIES.map((c) => (
              <li key={c} className="flex items-center justify-between px-4 py-2.5 text-sm"><span className={TEXT}>{c}</span>
                <Pill tone="indigo">{all.filter((t) => (t.category ?? 'Lainnya') === c).length}</Pill></li>
            ))}
          </ul>
          <div className="mt-5 flex justify-end"><button onClick={() => setCats(false)} className={`${BTN_LIGHT} border border-[#dfe4f0]`}>{$t('Tutup')}</button></div>
        </Modal>
      )}
    </div>
  );
}

// Pemilih status langsung di kartu: klik "Publik" untuk menayangkan ke galeri pengguna, "Draf" untuk menyembunyikannya.
function StatusSwitch({ name, published, busy, onChange }: { name: string; published: boolean; busy: boolean; onChange: (next: boolean) => void }) {
  const option = (value: boolean, label: string, hint: string, active: string) => {
    const on = published === value;
    return (
      <button type="button" role="radio" aria-checked={on} disabled={busy} title={on ? undefined : hint}
        onClick={() => { if (!on) onChange(value); }}
        className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${FOCUS} ${on ? active : 'text-[#6b7590] hover:bg-white/70'} ${busy ? 'opacity-60' : ''}`}>
        {on && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />} {label}
      </button>
    );
  };
  return (
    <div role="radiogroup" aria-label={$t('Status {0}', name)} className="mt-3 flex gap-1 rounded-xl bg-[#eef1fb] p-1">
      {option(false, 'Draf', $t('Sembunyikan dari galeri pengguna'), 'bg-white text-[#3b4660] shadow-sm')}
      {option(true, 'Publik', $t('Tampilkan di galeri pengguna'), 'bg-emerald-500 text-white shadow-sm')}
    </div>
  );
}
