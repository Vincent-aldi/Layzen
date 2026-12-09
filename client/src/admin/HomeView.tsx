import { useState } from 'react';
import {
  ArrowRight, Clock3, Download, Eye, LayoutGrid, LayoutTemplate, ListFilter, Pencil, Plus, Puzzle, TrendingUp, Users, UsersRound,
} from 'lucide-react';
import { timeAgo } from './format';
import TemplatePreview from '../editor/TemplatePreview';
import { downloadCsv } from './adminApi';
import { useAdm, useDebounced } from './adminHooks';
import { useAdminUi } from './adminStore';
import { BTN_LIGHT, BTN_PRIMARY, FOCUS, MUTED, TEXT, TH } from './adminStyles';
import { ComponentDialog, PreviewModal, TemplateDialog } from './dialogs';
import { Avatar, Card, EmptyBox, ErrorBox, IconBox, PageTitle, Pill, RowMenu, SearchBox, Skeleton, StatCard } from './ui';
import type { AdminComponent, AdminTemplate, Overview, UserList } from './types';
import { $t, LOCALE } from '../i18n/index';

function growth(total: number, added: number): string | null {
  const before = total - added;
  return before > 0 ? `${Math.round((added / before) * 100)}%` : null;
}

function Delta({ pct, text }: { pct: string | null; text: string }) {
  return (
    <span className="flex items-center gap-1.5 text-[#5d6882]">
      <TrendingUp size={13} className="text-emerald-600" />
      <b className="text-emerald-700">{pct ?? $t('Baru')}</b> {text}
    </span>
  );
}

export default function HomeView({ onEdit }: { onEdit: (id: number) => void }) {
  const { setView, setSearch, notify } = useAdminUi();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const dq = useDebounced(q);

  const overview = useAdm<Overview>('/overview');
  const users = useAdm<UserList>(`/users?per=5&sort=new${dq ? `&q=${encodeURIComponent(dq)}` : ''}${status ? `&status=${status}` : ''}`);
  const templates = useAdm<AdminTemplate[]>('/templates');
  const components = useAdm<AdminComponent[]>('/components');

  const [dialog, setDialog] = useState<null | 'template' | 'component'>(null);
  const [preview, setPreview] = useState<AdminComponent | null>(null);
  const [editing, setEditing] = useState<AdminComponent | null>(null);

  const o = overview.data;
  const tpls = (templates.data ?? []).slice(0, 4);
  const comps = (components.data ?? []).slice(0, 5);

  const exportReport = () => {
    if (!o) return;
    downloadCsv('laporan-layzen.csv', [
      ['Metrik', 'Nilai', 'Bertambah 30 hari terakhir'],
      [$t('Total pengguna'), o.users.total, o.users.new30],
      ['Komponen', o.components.total, o.components.new30],
      ['Template website', o.templates.total, o.templates.new30],
      ['Template terbit', o.templates.published, ''],
      [$t('Aktivitas admin hari ini'), o.activity.today, ''],
      ['Dibuat pada', new Date().toLocaleString(LOCALE), ''],
    ]);
  };


  return (
    <div>
      <PageTitle title={$t('Dashboard Admin')} desc={$t('Kelola akun, komponen, dan template website Layzen.')}>
        <button onClick={exportReport} disabled={!o} className={BTN_LIGHT}><Download size={16} /> {$t('Ekspor Laporan')}</button>
        <button onClick={() => setDialog('template')} className={BTN_PRIMARY}><Plus size={16} /> {$t('Buat Baru')}</button>
      </PageTitle>

      {overview.error && <div className="mb-6"><ErrorBox message={overview.error} onRetry={overview.reload} /></div>}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {o ? (
          <>
            <StatCard label={$t('Total Pengguna')} value={o.users.total.toLocaleString(LOCALE)} icon={UsersRound} foot={<Delta pct={growth(o.users.total, o.users.new30)} text={$t('dari 30 hari lalu')} />} />
            <StatCard label={$t('Komponen')} value={o.components.total.toLocaleString(LOCALE)} icon={LayoutGrid} delay={60} foot={<Delta pct={growth(o.components.total, o.components.new30)} text={$t('dari 30 hari lalu')} />} />
            <StatCard label={$t('Template Website')} value={o.templates.total.toLocaleString(LOCALE)} icon={LayoutTemplate} delay={120} foot={<Delta pct={growth(o.templates.total, o.templates.new30)} text={$t('dari 30 hari lalu')} />} />
            <StatCard label={$t('Aktivitas Hari Ini')} value={o.activity.today.toLocaleString(LOCALE)} icon={Clock3} tone="green" delay={180}
              foot={<Delta pct={o.activity.yesterday > 0 ? `${Math.round(((o.activity.today - o.activity.yesterday) / o.activity.yesterday) * 100)}%` : null} text={$t('dari kemarin')} />} />
          </>
        ) : [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <IconBox icon={Users} size="lg" />
              <div>
                <h2 className={`text-lg font-bold ${TEXT}`}>{$t('Manajemen Akun')}</h2>
                <p className={`text-[13px] ${MUTED}`}>{$t('Kelola akun pengguna yang terdaftar di Layzen.')}</p>
              </div>
            </div>
            <button onClick={() => setView('users')} className={`inline-flex items-center gap-1.5 text-sm font-medium text-[#4f46e5] hover:underline ${FOCUS}`}>
              {$t('Lihat Semua')} <ArrowRight size={14} />
            </button>
          </div>

          <div className="mt-5 flex items-center gap-2">
            <SearchBox value={q} onChange={setQ} placeholder={$t('Cari nama atau email...')} className="flex-1" />
            <RowMenu label={$t('Filter status')} items={[
              { label: $t('Semua status'), onClick: () => setStatus('') },
              { label: $t('Hanya aktif'), onClick: () => setStatus('active') },
              { label: $t('Hanya ditangguhkan'), onClick: () => setStatus('suspended') },
            ]} />
            <span className={`hidden items-center gap-1 text-xs sm:flex ${MUTED}`}><ListFilter size={13} /> {status === 'active' ? $t('Aktif') : status === 'suspended' ? $t('Ditangguhkan') : $t('Semua')}</span>
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl">
            <table className="w-full min-w-130 border-collapse">
              <thead><tr className="bg-[#f1f3fb]"><th className={TH}>{$t('No')}</th><th className={TH}>{$t('Pengguna')}</th><th className={TH}>{$t('Email')}</th><th className={TH}>{$t('Role')}</th><th className={TH}>{$t('Status')}</th></tr></thead>
              <tbody>
                {(users.data?.items ?? []).map((u, i) => (
                  <tr key={u.id} className="border-t border-[#eef0f7] transition hover:bg-[#f8f9fe]">
                    <td className="px-4 py-3.5 text-sm text-[#5d6882]">{i + 1}</td>
                    <td className="px-4 py-3.5"><div className="flex items-center gap-3"><Avatar name={u.username} url={u.avatar_url} /><span className={`text-sm font-semibold ${TEXT}`}>{u.username}</span></div></td>
                    <td className="px-4 py-3.5 text-sm text-[#5d6882]">{u.email}</td>
                    <td className="px-4 py-3.5"><Pill tone="gray">{$t('User')}</Pill></td>
                    <td className="px-4 py-3.5"><Pill tone={u.status === 'active' ? 'green' : 'red'} dot>{u.status === 'active' ? $t('Aktif') : $t('Nonaktif')}</Pill></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {users.loading && !users.data && <Skeleton className="mt-3 h-40" />}
            {users.data && users.data.items.length === 0 && <EmptyBox icon={Users} title={$t('Tidak ada pengguna')} desc={q || status ? $t('Tidak ada yang cocok dengan pencarian ini.') : $t('Belum ada pengguna yang mendaftar.')} />}
            {users.error && <ErrorBox message={users.error} onRetry={users.reload} />}
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <IconBox icon={LayoutTemplate} size="lg" />
              <div>
                <h2 className={`text-lg font-bold ${TEXT}`}>{$t('Template Terbaru')}</h2>
                <p className={`text-[13px] ${MUTED}`}>{$t('Template website yang baru ditambahkan.')}</p>
              </div>
            </div>
            <button onClick={() => setDialog('template')} className={`${BTN_PRIMARY} h-8 px-3 text-xs`}><Plus size={13} /> {$t('Tambah')}</button>
          </div>
          <div className="mt-5 grid gap-3">
            {templates.loading && !templates.data && [0, 1].map((i) => <Skeleton key={i} className="h-24" />)}
            {templates.data && tpls.length === 0 && <EmptyBox icon={LayoutTemplate} title={$t('Belum ada template')} desc={$t('Tambahkan template pertama untuk galeri pengguna.')} />}
            {tpls.map((t) => (
              <article key={t.id} className="flex gap-3 rounded-xl bg-[#f4f6fc] p-3 transition hover:bg-[#eef1fb]">
                <div className="w-20 shrink-0 self-start overflow-hidden rounded-lg ring-1 ring-[#e0e5f2]"><TemplatePreview structure={t.structure} ratio={0.8} /></div>
                <div className="min-w-0 flex-1">
                  <h3 className={`truncate text-sm font-bold ${TEXT}`}>{t.name}</h3>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <Pill tone="indigo">{t.category ?? $t('Lainnya')}</Pill>
                    <Pill tone={t.is_published ? 'green' : 'gray'}>{t.is_published ? $t('Terbit') : $t('Draf')}</Pill>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className={`text-xs ${MUTED}`}>{$t('Diperbarui')} {timeAgo(t.updated_at)}</span>
                    <button onClick={() => onEdit(t.id)} className={`rounded-md bg-white px-2.5 py-1 text-xs font-medium text-[#4f46e5] shadow-sm hover:bg-[#e4e6fb] ${FOCUS}`}>{$t('Edit')}</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </Card>
      </div>

      <Card className="mt-6 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <IconBox icon={Puzzle} size="lg" />
            <div>
              <h2 className={`text-lg font-bold ${TEXT}`}>{$t('Komponen Terbaru')}</h2>
              <p className={`text-[13px] ${MUTED}`}>{$t('Komponen UI yang baru ditambahkan ke library.')}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => setDialog('component')} className={BTN_PRIMARY}><Plus size={15} /> {$t('Tambah Komponen')}</button>
            <button onClick={() => { setSearch(''); setView('components'); }} className={`inline-flex items-center gap-1.5 text-sm font-medium text-[#4f46e5] hover:underline ${FOCUS}`}>{$t('Lihat Semua')} <ArrowRight size={14} /></button>
          </div>
        </div>
        <div className="mt-5 overflow-x-auto rounded-xl">
          <table className="w-full min-w-140 border-collapse">
            <thead><tr className="bg-[#f1f3fb]"><th className={TH}>{$t('No')}</th><th className={TH}>{$t('Nama Komponen')}</th><th className={TH}>{$t('Kategori')}</th><th className={TH}>{$t('Terakhir Diubah')}</th><th className={TH}>{$t('Status')}</th><th className={TH}><span className="sr-only">{$t('Aksi')}</span></th></tr></thead>
            <tbody>
              {comps.map((c, i) => (
                <tr key={c.id} className="border-t border-[#eef0f7] transition hover:bg-[#f8f9fe]">
                  <td className="px-4 py-3.5 text-sm text-[#5d6882]">{i + 1}</td>
                  <td className={`px-4 py-3.5 text-sm font-semibold ${TEXT}`}>{c.name}</td>
                  <td className="px-4 py-3.5"><Pill tone="blue">{c.type ?? $t('Lainnya')}</Pill></td>
                  <td className="px-4 py-3.5 text-sm text-[#5d6882]">{timeAgo(c.updated_at)}</td>
                  <td className="px-4 py-3.5"><Pill tone={c.status === 'live' ? 'green' : 'gray'} dot>{c.status === 'live' ? $t('Aktif') : $t('Draf')}</Pill></td>
                  <td className="px-4 py-3.5">
                    <div className="flex gap-1">
                      <button onClick={() => setPreview(c)} aria-label={$t('Pratinjau {0}', c.name)} className={`rounded-md p-1.5 text-[#5d6882] hover:bg-[#eef1fb] hover:text-[#0f1a36] ${FOCUS}`}><Eye size={16} /></button>
                      <button onClick={() => setEditing(c)} aria-label={$t('Ubah {0}', c.name)} className={`rounded-md p-1.5 text-[#5d6882] hover:bg-[#eef1fb] hover:text-[#0f1a36] ${FOCUS}`}><Pencil size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {components.loading && !components.data && <Skeleton className="mt-3 h-40" />}
          {components.data && comps.length === 0 && <EmptyBox icon={Puzzle} title={$t('Belum ada komponen')} desc={$t('Tambahkan komponen pertama ke library.')} />}
          {components.error && <ErrorBox message={components.error} onRetry={components.reload} />}
        </div>
      </Card>

      {dialog === 'template' && (
        <TemplateDialog onClose={() => setDialog(null)} onSaved={(t) => { setDialog(null); onEdit(t.id); }} />
      )}
      {dialog === 'component' && (
        <ComponentDialog onClose={() => setDialog(null)} onSaved={() => { setDialog(null); components.reload(); overview.reload(); notify($t('Komponen ditambahkan')); }} />
      )}
      {editing && (
        <ComponentDialog initial={editing} onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); components.reload(); notify($t('Komponen diperbarui')); }}
          onDeleted={() => { setEditing(null); components.reload(); overview.reload(); notify($t('Komponen dihapus')); }} />
      )}
      {preview && <PreviewModal title={preview.name} structure={preview.structure} onClose={() => setPreview(null)} />}
    </div>
  );
}
