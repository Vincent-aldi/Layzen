import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Info, Layers, History, RotateCcw, Search, Trash2, Trash } from 'lucide-react';
import { api } from '../api';
import { useDash } from './dashStore';
import { formatBytes, formatDateTime, timeAgo } from './format';
import { ConfirmDialog, EmptyState, PageHeader, Skeleton } from './ui';
import { FOCUS, GHOST_BTN } from './dashStyles';
import { ProjectPreview } from './ProjectPreview';
import { $t } from '../i18n/index';

interface TrashItem {
  id: number;
  project_name: string;
  deleted_at: string;
  size_bytes: number;
  days_left: number;
}

type Tab = 'all' | 'project' | 'component' | 'asset';

function Remaining({ days }: { days: number }) {
  const tone = days <= 7 ? 'bg-red-100 text-red-700' : days <= 21 ? 'bg-raised text-ink/70' : 'bg-emerald-100 text-emerald-700';
  const dot  = days <= 7 ? 'bg-red-500' : days <= 21 ? 'bg-ink/50' : 'bg-emerald-600';
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs ${tone}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} /> {days} {$t('hari tersisa')}
    </span>
  );
}

export default function TrashView() {
  const notify = useDash((s) => s.notify);
  const [items, setItems] = useState<TrashItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [confirm, setConfirm] = useState<null | { title: string; message: string; label: string; run: () => Promise<void> }>(null);
  const infoRef = useRef<HTMLDivElement>(null);

  const [tick, setTick] = useState(0);
  const reload = () => setTick((n) => n + 1);

  useEffect(() => {
    let alive = true;
    api<TrashItem[]>('/projects/trash')
      .then((r) => { if (alive) { setItems(r); setError(''); } })
      .catch((e: Error) => alive && setError(e.message || $t('Gagal memuat sampah')))
      .finally(() => alive && setLoaded(true));
    return () => { alive = false; };
  }, [tick]);

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'all', label: $t('Semua'), count: items.length },
    { id: 'project', label: $t('Proyek Website'), count: items.length },
    { id: 'component', label: $t('Komponen & Blok'), count: 0 },
    { id: 'asset', label: $t('Aset Gambar'), count: 0 },
  ];

  const visible = useMemo(() => {
    if (tab === 'component' || tab === 'asset') return [];
    const q = query.trim().toLowerCase();
    return items.filter((i) => !q || i.project_name.toLowerCase().includes(q));
  }, [items, tab, query]);

  const totalBytes = items.reduce((a, i) => a + (i.size_bytes || 0), 0);
  const selected = visible.filter((i) => picked.has(i.id));
  const allPicked = visible.length > 0 && selected.length === visible.length;

  const toggle = (id: number) =>
    setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setPicked(allPicked ? new Set() : new Set(visible.map((i) => i.id)));

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      notify(ok);
      setPicked(new Set());
      reload();
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal'));
    }
  };

  const restoreOne = (i: TrashItem) => act(() => api(`/projects/${i.id}/restore`, { method: 'POST' }), $t('Proyek dipulihkan'));
  const restoreMany = (ids: number[]) =>
    act(() => Promise.all(ids.map((id) => api(`/projects/${id}/restore`, { method: 'POST' }))), $t('{0} proyek dipulihkan', ids.length));

  const askDeleteOne = (i: TrashItem) => setConfirm({
    title: $t('Hapus permanen?'),
    message: $t('“{0}” akan dihapus permanen dan tidak bisa dipulihkan.', i.project_name),
    label: $t('Hapus permanen'),
    run: () => act(() => api(`/projects/${i.id}/permanent`, { method: 'DELETE' }), $t('Proyek dihapus permanen')),
  });
  const askDeleteMany = (ids: number[]) => setConfirm({
    title: $t('Hapus permanen?'),
    message: $t('{0} proyek akan dihapus permanen dan tidak bisa dipulihkan.', ids.length),
    label: $t('Hapus permanen'),
    run: () => act(() => Promise.all(ids.map((id) => api(`/projects/${id}/permanent`, { method: 'DELETE' }))), $t('{0} proyek dihapus permanen', ids.length)),
  });
  const askEmpty = () => setConfirm({
    title: $t('Kosongkan sampah?'),
    message: $t('Seluruh {0} item di sampah akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.', items.length),
    label: $t('Kosongkan sekarang'),
    run: () => act(() => api('/projects/trash', { method: 'DELETE' }), 'Sampah dikosongkan'),
  });

  return (
    <div>
      <PageHeader
        title={$t('Sampah')}
        desc={$t('Item di dalam sampah akan dihapus secara permanen setelah 30 hari.')}
        right={
          <div className="flex items-center gap-4 rounded-xl border border-edge bg-panel px-5 py-3.5 text-sm">
            <Trash2 size={18} className="text-muted" />
            <span>{$t('Penyimpanan Terpakai di Sampah')}</span>
            <span className="rounded-md bg-raised px-2 py-0.5 font-mono text-xs">{formatBytes(totalBytes) === '—' ? '0 B' : formatBytes(totalBytes)}</span>
          </div>
        }
      />

      <div className="mb-6 flex items-center gap-4 rounded-xl border border-edge border-l-[3px] border-l-amber-600 bg-panel p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-600"><Info size={18} /></span>
        <div className="flex-1">
          <p className="text-sm font-semibold">{$t('Pembersihan Otomatis Aktif')}</p>
          <p className="text-xs leading-relaxed text-ink/75">{$t('Item yang berada di sampah lebih dari 30 hari akan dibersihkan otomatis oleh sistem demi menghemat ruang penyimpanan Anda.')}</p>
        </div>
        <button onClick={() => infoRef.current?.scrollIntoView({ behavior: 'smooth' })}
          className={`hidden shrink-0 items-center gap-1.5 text-xs text-amber-700 hover:underline sm:inline-flex ${FOCUS}`}>
          {$t('Pelajari kebijakan retensi')} <ArrowRight size={13} />
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <label className="mb-3 flex h-10 w-72 max-w-full items-center gap-2 rounded-lg border border-edge bg-panel px-3 text-sm focus-within:border-accent">
            <Search size={14} className="text-muted" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={$t('Cari item di sampah...')} aria-label={$t('Cari item di sampah')}
              className="min-w-0 flex-1 border-0 bg-transparent p-0 text-ink outline-none placeholder:text-muted" />
          </label>
          <div className="flex flex-wrap gap-1 rounded-lg bg-raised p-1" role="tablist">
            {tabs.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                className={`h-8 rounded-md px-3 text-[13px] transition ${FOCUS} ${tab === t.id ? 'bg-white text-accent shadow-sm' : 'text-ink/70 hover:text-ink'}`}>
                {t.label} ({t.count})
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {selected.length > 0 ? (
            <>
              <button onClick={() => restoreMany(selected.map((i) => i.id))} className={GHOST_BTN}><History size={15} /> {$t('Pulihkan Terpilih (')}{selected.length})</button>
              <button onClick={() => askDeleteMany(selected.map((i) => i.id))}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 text-sm text-red-700 hover:bg-red-100">
                <Trash size={15} /> {$t('Hapus Permanen (')}{selected.length})
              </button>
            </>
          ) : (
            <>
              <button onClick={() => restoreMany(items.map((i) => i.id))} disabled={items.length === 0} className={GHOST_BTN}><History size={15} /> {$t('Pulihkan Semua')}</button>
              <button onClick={askEmpty} disabled={items.length === 0}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 text-sm text-red-700 hover:bg-red-100 disabled:opacity-40">
                <Trash size={15} /> {$t('Kosongkan Trash Sekarang')}
              </button>
            </>
          )}
        </div>
      </div>

      {error && <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {!loaded ? (
        <Skeleton className="h-72" />
      ) : visible.length === 0 ? (
        <EmptyState icon={Trash2} title={items.length === 0 ? $t('Sampah kosong') : $t('Tidak ada item di sini')}
          desc={items.length === 0 ? $t('Proyek yang Anda hapus akan muncul di sini selama 30 hari.') : $t('Coba ganti tab atau kata kunci pencarian.')} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-edge bg-panel">
          <table className="w-full min-w-180 border-collapse text-left">
            <thead>
              <tr className="bg-raised/50 text-[11px] tracking-wider text-muted">
                <th className="w-12 py-3.5 pl-5">
                  <input type="checkbox" checked={allPicked} onChange={toggleAll} aria-label={$t('Pilih semua')} className="h-4 w-4 accent-accent" />
                </th>
                <th className="py-3.5 font-medium">{$t('NAMA ITEM')}</th>
                <th className="py-3.5 font-medium">{$t('TIPE KONTEN')}</th>
                <th className="py-3.5 font-medium">{$t('DIHAPUS PADA')}</th>
                <th className="py-3.5 pr-5 text-right font-medium">{$t('SISA WAKTU & AKSI')}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((i) => (
                <tr key={i.id} className="border-t border-edge/70 transition hover:bg-raised/60">
                  <td className="py-4 pl-5">
                    <input type="checkbox" checked={picked.has(i.id)} onChange={() => toggle(i.id)} aria-label={$t('Pilih {0}', i.project_name)} className="h-4 w-4 accent-accent" />
                  </td>
                  <td className="py-4 pr-3">
                    <div className="flex items-center gap-3">
                      <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-raised"><ProjectPreview id={i.id} version={i.deleted_at} ratio={0.58} /></div>
                      <div className="min-w-0">
                        <p className="max-w-65 truncate text-sm font-semibold">{i.project_name}</p>
                        <p className="font-mono text-[11px] text-muted">{$t('HTML •')} {formatBytes(i.size_bytes)}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 pr-3">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-accent/10 px-2.5 py-1 text-xs text-accent">
                      <Layers size={12} /> {$t('Proyek Website')}
                    </span>
                  </td>
                  <td className="py-4 pr-3 text-xs">
                    <p className="text-ink/90">{timeAgo(i.deleted_at)}</p>
                    <p className="text-muted">{formatDateTime(i.deleted_at)}</p>
                  </td>
                  <td className="py-4 pr-5">
                    <div className="flex items-center justify-end gap-2">
                      <Remaining days={i.days_left} />
                      <button onClick={() => restoreOne(i)} aria-label={$t('Pulihkan {0}', i.project_name)} title={$t('Pulihkan')}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg bg-raised text-ink/80 transition hover:bg-accent hover:text-white ${FOCUS}`}><RotateCcw size={15} /></button>
                      <button onClick={() => askDeleteOne(i)} aria-label={$t('Hapus permanen {0}', i.project_name)} title={$t('Hapus permanen')}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg bg-raised text-ink/80 transition hover:bg-red-600 hover:text-white ${FOCUS}`}><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {confirm && (
        <ConfirmDialog title={confirm.title} message={confirm.message} confirmLabel={confirm.label} danger
          onConfirm={confirm.run} onClose={() => setConfirm(null)} />
      )}
    </div>
  );
}
