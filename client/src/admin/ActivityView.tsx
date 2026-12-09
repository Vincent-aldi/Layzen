import { useState } from 'react';
import { Download, History, RefreshCw, ShieldAlert, ShieldCheck, TriangleAlert } from 'lucide-react';
import { formatDateTime, timeAgo } from './format';
import { adm, downloadCsv } from './adminApi';
import { useAdm, useDebounced } from './adminHooks';
import { useAdminUi } from './adminStore';
import { BTN_LIGHT, CATEGORY_LABEL, FOCUS, MUTED, TEXT, TH } from './adminStyles';
import { Avatar, Card, EmptyBox, ErrorBox, Modal, PageTitle, Pager, Pill, SearchBox, SelectBox, Skeleton } from './ui';
import type { Tone } from './ui';
import type { ActivityItem, ActivityList, ActivitySummary } from './types';
import { $t, LOCALE } from '../i18n/index';

const PER = 10;
const LEVEL: Record<string, { label: string; tone: Tone }> = {
  sukses: { label: $t('Sukses'), tone: 'green' },
  info: { label: $t('Info'), tone: 'blue' },
  peringatan: { label: $t('Peringatan'), tone: 'amber' },
  kritis: { label: $t('Kritis'), tone: 'red' },
};
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });

export default function ActivityView() {
  const { search, setSearch, notify } = useAdminUi();
  const [category, setCategory] = useState('');
  const [days, setDays] = useState('7');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<ActivityItem | null>(null);
  const [exporting, setExporting] = useState(false);
  const dq = useDebounced(search);

  const filters = `days=${days}${category ? `&category=${category}` : ''}${dq ? `&q=${encodeURIComponent(dq)}` : ''}`;
  const summary = useAdm<ActivitySummary>('/activity/summary');
  const list = useAdm<ActivityList>(`/activity?page=${page}&per=${PER}&${filters}`);
  const s = summary.data;
  const items = list.data?.items ?? [];
  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };

  const exportLog = async () => {
    setExporting(true);
    try {
      const r = await adm<ActivityList>(`/activity?page=1&per=1000&${filters}`);
      downloadCsv('log-aktivitas-admin.csv', [
        ['Waktu', 'Admin', 'Tindakan', 'Kategori', 'Target', 'Detail', 'Status'],
        ...r.items.map((a) => [new Date(a.created_at).toLocaleString(LOCALE), a.admin_name, $t(a.action), CATEGORY_LABEL[a.category] ?? a.category, a.target ?? '', a.detail ?? '', LEVEL[a.level]?.label ?? a.level]),
      ]);
      notify(r.total > 1000 ? $t('Mengekspor 1.000 log terbaru') : $t('{0} log diekspor', r.items.length));
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal mengekspor'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <PageTitle title={$t('Log Aktivitas Admin')} desc={$t('Rekam jejak tindakan admin, pembaruan komponen/template, dan perubahan otorisasi sistem.')}>
        <button onClick={exportLog} disabled={exporting} className={BTN_LIGHT}><Download size={16} /> {exporting ? $t('Mengekspor...') : $t('Ekspor Log')}</button>
        <button onClick={() => { list.reload(); summary.reload(); }} aria-label={$t('Muat ulang')} className={`${BTN_LIGHT} w-10 px-0`}><RefreshCw size={16} /></button>
      </PageTitle>

      <div className="grid gap-5 md:grid-cols-3">
        {s ? (
          <>
            <Card className="dash-in flex items-center justify-between p-6">
              <div><p className={`text-[15px] font-medium ${TEXT}`}>{$t('Total Aktivitas Hari Ini')}</p>
                <p className={`mt-2 flex items-baseline gap-2 text-[34px] font-bold leading-none ${TEXT}`}>{s.today.toLocaleString(LOCALE)}
                  {s.yesterday > 0 && <span className={`text-xs font-semibold ${s.today >= s.yesterday ? 'text-emerald-700' : 'text-red-600'}`}>{s.today >= s.yesterday ? '↑' : '↓'}{Math.abs(Math.round(((s.today - s.yesterday) / s.yesterday) * 100))}%</span>}</p></div>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e4e6fb] text-[#4f46e5]"><History size={20} /></span>
            </Card>
            <Card className="dash-in flex items-center justify-between p-6" >
              <div><p className={`text-[15px] font-medium ${TEXT}`}>{$t('Peristiwa Kritis (24 jam)')}</p>
                <p className="mt-2 flex items-center gap-2 text-[34px] font-bold leading-none text-[#b91c1c]">{s.critical}
                  {s.critical > 0 && <Pill tone="red">{$t('Perlu Perhatian')}</Pill>}</p></div>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#fde2e2] text-[#b91c1c]"><TriangleAlert size={20} /></span>
            </Card>
            <Card className="dash-in flex items-center justify-between p-6">
              <div><p className={`text-[15px] font-medium ${TEXT}`}>{$t('Admin Masuk (8 jam terakhir)')}</p>
                <p className={`mt-2 flex items-baseline gap-2 text-[34px] font-bold leading-none ${TEXT}`}>{s.active_admins}<span className={`text-xs font-normal ${MUTED}`}>{$t('Akun')}</span></p></div>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e4e6fb] text-[#4f46e5]"><ShieldCheck size={20} /></span>
            </Card>
          </>
        ) : [0, 1, 2].map((i) => <Skeleton key={i} className="h-28" />)}
      </div>

      <Card className="mt-6">
        <div className="flex flex-wrap items-center gap-3 p-4">
          <SearchBox value={search} onChange={reset(setSearch)} placeholder={$t('Cari admin, tindakan, atau target...')} className="min-w-55 flex-1" />
          <SelectBox label={$t('Kategori')} value={category} onChange={reset(setCategory)} options={[{ value: '', label: $t('Semua Kategori') }, ...Object.entries(CATEGORY_LABEL).map(([v, l]) => ({ value: v, label: l }))]} />
          <SelectBox label={$t('Periode')} value={days} onChange={reset(setDays)} options={[{ value: '1', label: $t('Hari Ini') }, { value: '7', label: $t('7 Hari Terakhir') }, { value: '30', label: $t('30 Hari Terakhir') }, { value: 'all', label: $t('Semua Waktu') }]} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-205 border-collapse">
            <thead><tr className="bg-[#f1f3fb]"><th className={TH}>{$t('WAKTU')}</th><th className={TH}>{$t('ADMIN')}</th><th className={TH}>{$t('TINDAKAN')}</th><th className={TH}>{$t('TARGET / OBJEK')}</th><th className={`${TH} text-center`}>{$t('STATUS')}</th><th className={`${TH} text-center`}>{$t('AKSI')}</th></tr></thead>
            <tbody>
              {items.map((a) => (
                <tr key={a.id} className={`border-t border-[#eef0f7] transition hover:bg-[#f8f9fe] ${a.level === 'kritis' ? 'bg-[#fff5f3]' : ''}`}>
                  <td className="px-4 py-3.5"><p className={`text-sm font-medium ${TEXT}`}>{timeAgo(a.created_at)}</p><p className="text-xs text-[#7b86a0]">{hhmm(a.created_at)}</p></td>
                  <td className="px-4 py-3.5"><div className="flex items-center gap-2.5"><Avatar name={a.admin_name} size={34} /><span className={`text-sm font-medium ${TEXT}`}>{a.admin_name}</span></div></td>
                  <td className={`px-4 py-3.5 text-sm font-medium ${a.level === 'kritis' ? 'text-[#b91c1c]' : TEXT}`}>{$t(a.action)}</td>
                  <td className="px-4 py-3.5"><p className={`text-sm font-medium ${a.level === 'kritis' ? 'text-[#b91c1c]' : TEXT}`}>{a.target ?? '—'}</p><p className="max-w-65 truncate text-xs text-[#7b86a0]">{a.detail}</p></td>
                  <td className="px-4 py-3.5 text-center"><Pill tone={LEVEL[a.level].tone}>{LEVEL[a.level].label}</Pill></td>
                  <td className="px-4 py-3.5 text-center"><button onClick={() => setDetail(a)} className={`text-sm font-medium text-[#4f46e5] hover:underline ${FOCUS}`}>{$t('Detail')}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.loading && !list.data && <div className="p-4"><Skeleton className="h-64" /></div>}
          {list.data && items.length === 0 && <EmptyBox icon={ShieldAlert} title={$t('Belum ada aktivitas')} desc={$t('Tidak ada catatan yang cocok dengan filter ini.')} />}
        </div>
        {list.error && <div className="p-4"><ErrorBox message={list.error} onRetry={list.reload} /></div>}
        {list.data && list.data.total > 0 && <div className="border-t border-[#eef0f7] px-5 py-3"><Pager page={page} total={list.data.total} per={PER} noun="aktivitas" onChange={setPage} /></div>}
      </Card>

      {detail && (
        <Modal title={$t('Detail aktivitas')} onClose={() => setDetail(null)}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-[#f4f6fc] p-4 text-sm">
            {[
              ['Waktu', formatDateTime(detail.created_at)],
              ['Admin', detail.admin_name],
              [$t('Tindakan'), $t(detail.action)],
              ['Kategori', CATEGORY_LABEL[detail.category] ?? detail.category],
              ['Target', detail.target ?? '—'],
              ['Status', LEVEL[detail.level].label],
            ].map(([k, v]) => <div key={k}><dt className="text-xs text-[#7b86a0]">{k}</dt><dd className={`mt-0.5 wrap-break-words font-medium ${TEXT}`}>{v}</dd></div>)}
          </dl>
          <p className="mb-1 mt-4 text-xs text-[#7b86a0]">{$t('Keterangan')}</p>
          <p className={`whitespace-pre-wrap wrap-break-words rounded-xl bg-[#f4f6fc] p-4 text-sm ${TEXT}`}>{detail.detail || '—'}</p>
        </Modal>
      )}
    </div>
  );
}
