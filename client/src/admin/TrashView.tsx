import { useState } from 'react';
import { FileCode, FileText, Image as ImageIcon, Info, RotateCcw, Trash2, Type } from 'lucide-react';
import TemplatePreview from '../editor/TemplatePreview';
import { adm } from './adminApi';
import { useAdm, useDebounced } from './adminHooks';
import { useAdminUi } from './adminStore';
import { BTN_DANGER, BTN_LIGHT, FOCUS, MUTED, TEXT } from './adminStyles';
import { formatBytes, timeAgo } from './format';
import { Card, ConfirmModal, EmptyBox, ErrorBox, PageTitle, Pager, Pill, SearchBox, Skeleton } from './ui';
import type { TrashItem, TrashKind, TrashList } from './types';
import { $t } from '../i18n/index';

const PER = 24;
type Tab = '' | TrashKind;
const TABS: { key: Tab; label: string; count: 'all' | TrashKind }[] = [
  { key: '', label: $t('Semua'), count: 'all' },
  { key: 'template', label: $t('Template'), count: 'template' },
  { key: 'component', label: $t('Komponen'), count: 'component' },
  { key: 'asset', label: $t('Aset'), count: 'asset' },
];
const KIND_LABEL: Record<TrashKind, string> = { template: 'Template', component: 'Komponen', asset: 'Aset' };
const keyOf = (i: Pick<TrashItem, 'kind' | 'id'>) => `${i.kind}:${i.id}`;

function Remaining({ days }: { days: number }) {
  const tone = days <= 7 ? 'bg-red-50 text-red-700' : days <= 21 ? 'bg-[#eef1fb] text-[#3b4660]' : 'bg-emerald-50 text-emerald-700';
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {days <= 0 ? $t('Segera dihapus') : $t('{0} hari tersisa', days)}
    </span>
  );
}

function AssetBox({ item }: { item: TrashItem }) {
  const Icon = item.sub === 'image' ? ImageIcon : item.sub === 'font' ? Type : item.sub === 'script' ? FileCode : FileText;
  const { size, width, height, mime } = item.info;
  return (
    <div className="flex h-32 flex-col items-center justify-center gap-1.5 rounded-xl bg-[#f4f6fc] text-[#6b7590] ring-1 ring-[#e6eaf3]">
      <Icon size={28} />
      <span className="text-xs font-semibold uppercase tracking-wide">{item.name.split('.').pop()}</span>
      <span className="text-[11px]">{[mime, size ? formatBytes(size) : '', width && height ? `${width}×${height}` : ''].filter(Boolean).join(' • ')}</span>
    </div>
  );
}

interface Pending { title: string; message: string; confirmLabel: string; run: () => Promise<void> }

export default function TrashView() {
  const { notify } = useAdminUi();
  const [tab, setTab] = useState<Tab>('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);

  const dq = useDebounced(q.trim());
  const qs = new URLSearchParams({ per: String(PER), page: String(page) });
  if (tab) qs.set('kind', tab);
  if (dq) qs.set('q', dq);
  const { data, error, loading, reload } = useAdm<TrashList>('/trash?' + qs.toString());

  const items = data?.items ?? [];
  const counts = data?.counts;
  const days = data?.retention_days ?? 30;
  const chosen = items.filter((i) => picked.has(keyOf(i)));
  const allPicked = items.length > 0 && chosen.length === items.length;

  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); setPicked(new Set()); };
  const toggle = (i: TrashItem) => setPicked((s) => { const n = new Set(s); const k = keyOf(i); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  const after = (affected: number) => {
    setPicked(new Set());
    if (page > 1 && items.length - affected <= 0) setPage(page - 1);
    reload();
  };

  const restore = async (list: TrashItem[]) => {
    setBusy(true);
    let done = 0;
    let last = '';
    for (const i of list) {
      try {
        await adm('/trash/restore', { method: 'POST', body: { kind: i.kind, id: i.id } });
        done++;
      } catch (e) {
        last = e instanceof Error ? e.message : $t('Gagal memulihkan');
      }
    }
    setBusy(false);
    const asDraft = list.some((i) => i.kind !== 'asset');
    notify(done === 0 ? last : $t('{0} item dipulihkan{1}{2}', done, asDraft ? ' (template dan komponen kembali sebagai draf)' : '', done < list.length ? `, ${list.length - done} gagal: ${last}` : ''));
    after(done);
  };

  const removeForever = async (list: TrashItem[]) => {
    let done = 0;
    let last = '';
    for (const i of list) {
      try {
        await adm(`/trash/${i.kind}/${i.id}`, { method: 'DELETE' });
        done++;
      } catch (e) {
        last = e instanceof Error ? e.message : $t('Gagal menghapus');
      }
    }
    notify(done === 0 ? last : $t('{0} item dihapus permanen{1}', done, done < list.length ? `, ${list.length - done} gagal: ${last}` : ''));
    after(done);
  };

  const emptyTrash = async () => {
    try {
      const r = await adm<{ deleted: number; skipped: number }>('/trash' + (tab ? `?kind=${tab}` : ''), { method: 'DELETE' });
      notify($t('{0} item dihapus permanen{1}', r.deleted, r.skipped ? `, ${r.skipped} aset dilewati karena masih dipakai` : ''));
      setPage(1);
      setPicked(new Set());
      reload();
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal mengosongkan Sampah'));
    }
  };

  const askForever = (list: TrashItem[]) => setPending({
    title: $t('Hapus permanen?'),
    confirmLabel: $t('Hapus permanen'),
    message: list.length === 1 ? $t('“{0}” akan dihapus permanen dan tidak bisa dipulihkan.', list[0].name) : $t('{0} item akan dihapus permanen dan tidak bisa dipulihkan.', list.length),
    run: () => removeForever(list),
  });

  const askEmpty = () => {
    const n = tab ? (counts?.[tab] ?? 0) : (counts?.all ?? 0);
    setPending({
      title: $t('Kosongkan Sampah?'),
      confirmLabel: $t('Kosongkan sekarang'),
      message: $t('{0} di Sampah akan dihapus permanen dan tidak bisa dipulihkan. Aset yang masih dipakai akan dilewati.', tab ? `Seluruh ${n} ${KIND_LABEL[tab].toLowerCase()}` : `Seluruh ${n} item`),
      run: emptyTrash,
    });
  };

  return (
    <div>
      <PageTitle title={$t('Sampah')} desc={$t('Template, komponen, dan aset yang dihapus disimpan di sini selama {0} hari sebelum dihapus permanen.', days)}>
        <button onClick={askEmpty} disabled={!counts || (tab ? counts[tab] : counts.all) === 0} className={`${BTN_DANGER} disabled:opacity-50`}>
          <Trash2 size={16} /> {$t('Kosongkan Sampah')}
        </button>
      </PageTitle>

      <div className="mb-5 flex items-start gap-3 rounded-2xl border-l-[3px] border-amber-400 bg-amber-50 p-4">
        <Info size={18} className="mt-0.5 shrink-0 text-amber-600" />
        <div>
          <p className="text-sm font-semibold text-amber-900">{$t('Pembersihan otomatis aktif')}</p>
          <p className="text-xs leading-relaxed text-amber-900/80">
            {$t('Item yang berada di Sampah lebih dari')} {days} {$t('hari dihapus permanen oleh sistem. Template dan komponen yang dipulihkan kembali sebagai')} <b>draf</b>{$t(', jadi tidak langsung tampil ke pengguna. Aset yang masih dipakai template, komponen, atau project tidak bisa dihapus permanen.')}
          </p>
        </div>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div role="tablist" aria-label={$t('Jenis item')} className="flex flex-wrap gap-1.5">
            {TABS.map((t) => {
              const on = tab === t.key;
              return (
                <button key={t.key} role="tab" aria-selected={on} onClick={() => reset(setTab)(t.key)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition ${FOCUS} ${on ? 'bg-[#4f46e5] text-white' : 'bg-[#eef1fb] text-[#3b4660] hover:bg-[#e3e8f8]'}`}>
                  {t.label} <span className={`text-xs ${on ? 'text-white/80' : 'text-[#6b7590]'}`}>{counts?.[t.count] ?? 0}</span>
                </button>
              );
            })}
          </div>
          <SearchBox value={q} onChange={reset(setQ)} placeholder={$t('Cari item di Sampah...')} className="min-w-50 flex-1" />
        </div>
        {items.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#eef0f7] pt-3 text-sm">
            <label className={`inline-flex items-center gap-2 ${MUTED}`}>
              <input type="checkbox" checked={allPicked} onChange={() => setPicked(allPicked ? new Set() : new Set(items.map(keyOf)))} className="h-4 w-4 accent-[#4f46e5]" />
              {$t('Pilih semua di halaman ini')}
            </label>
            {chosen.length > 0 && (
              <span className="ml-auto flex flex-wrap items-center gap-2">
                <span className={`text-sm font-medium ${TEXT}`}>{chosen.length} dipilih</span>
                <button onClick={() => void restore(chosen)} disabled={busy} className={`${BTN_LIGHT} border border-[#dfe4f0]`}><RotateCcw size={14} /> {$t('Pulihkan')}</button>
                <button onClick={() => askForever(chosen)} className={BTN_DANGER}><Trash2 size={14} /> {$t('Hapus permanen')}</button>
              </span>
            )}
          </div>
        )}
      </Card>

      {error && <div className="mt-5"><ErrorBox message={error} onRetry={reload} /></div>}

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {loading && !data && [0, 1, 2].map((i) => <Skeleton key={i} className="h-72" />)}
        {items.map((i) => (
          <article key={keyOf(i)} aria-label={i.name} className={`flex flex-col rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(16,24,40,0.07)] ${picked.has(keyOf(i)) ? 'ring-2 ring-[#4f46e5]' : ''}`}>
            <div className="mb-3 flex items-center gap-2">
              <input type="checkbox" checked={picked.has(keyOf(i))} onChange={() => toggle(i)} aria-label={$t('Pilih {0}', i.name)} className="h-4 w-4 accent-[#4f46e5]" />
              <Pill tone={i.kind === 'template' ? 'indigo' : i.kind === 'component' ? 'blue' : 'gray'}>{KIND_LABEL[i.kind]}</Pill>
              {i.sub && i.kind !== 'asset' && <span className={`truncate text-xs ${MUTED}`}>{i.sub}</span>}
            </div>
            {i.structure ? (
              <div className="pointer-events-none overflow-hidden rounded-xl bg-[#f4f6fc] ring-1 ring-[#e6eaf3]">
                <TemplatePreview structure={i.structure} ratio={0.55} />
              </div>
            ) : (
              <AssetBox item={i} />
            )}
            <h3 title={i.name} className={`mt-4 truncate text-base font-bold ${TEXT}`}>{i.name}</h3>
            <p className={`mt-0.5 text-xs ${MUTED}`}>{$t('Dihapus')} {timeAgo(i.deleted_at)}{i.deleted_by_name ? ` oleh ${i.deleted_by_name}` : ''}</p>
            <div className="mt-3"><Remaining days={i.days_left} /></div>
            <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
              <button onClick={() => void restore([i])} disabled={busy} aria-label={$t('Pulihkan {0}', i.name)}
                className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#e4e6fb] px-2 py-2 text-xs font-semibold text-[#4f46e5] hover:bg-[#d6daf8] disabled:opacity-60 ${FOCUS}`}>
                <RotateCcw size={14} /> {$t('Pulihkan')}
              </button>
              <button onClick={() => askForever([i])} aria-label={$t('Hapus permanen {0}', i.name)}
                className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-2 py-2 text-xs font-semibold text-red-600 ring-1 ring-red-200 hover:bg-red-50 ${FOCUS}`}>
                <Trash2 size={14} /> {$t('Hapus permanen')}
              </button>
            </div>
          </article>
        ))}
      </div>

      {data && items.length === 0 && (
        <div className="mt-5">
          <EmptyBox icon={Trash2}
            title={tab || dq ? $t('Tidak ada item yang cocok') : $t('Sampah kosong')}
            desc={tab || dq ? $t('Ubah jenis atau kata kunci pencarian.') : $t('Template, komponen, dan aset yang Anda hapus akan muncul di sini dan bisa dipulihkan.')} />
        </div>
      )}

      {data && data.total > PER && <div className="mt-5"><Pager page={page} total={data.total} per={PER} noun="item" onChange={(p) => { setPage(p); setPicked(new Set()); }} /></div>}

      {pending && (
        <ConfirmModal title={pending.title} confirmLabel={pending.confirmLabel} message={pending.message}
          onConfirm={pending.run} onClose={() => setPending(null)} />
      )}
    </div>
  );
}
