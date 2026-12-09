import { useState } from 'react';
import {
  Ban, BadgeCheck, CircleCheck, Clock3, Copy, RefreshCw, ShieldCheck, UserCog, UserPlus, UserRound, UsersRound,
} from 'lucide-react';
import { formatDate, timeAgo } from './format';
import { adm } from './adminApi';
import { useAdm, useDebounced } from './adminHooks';
import { useAdminUi } from './adminStore';
import { BTN_LIGHT, BTN_PRIMARY, FOCUS, MUTED, TEXT, TH } from './adminStyles';
import { Avatar, Card, ConfirmModal, EmptyBox, ErrorBox, Modal, PageTitle, Pager, Pill, RowMenu, SearchBox, SelectBox, Skeleton, StatCard } from './ui';
import type { AdminUser, UserList, UserStats } from './types';
import { $t, LOCALE } from '../i18n/index';

const PER = 8;
const userCode = (id: number) => `LZN-${String(id).padStart(5, '0')}`;

export default function UsersView() {
  const { search, setSearch, notify } = useAdminUi();
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('new');
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [detail, setDetail] = useState<AdminUser | null>(null);
  const [confirm, setConfirm] = useState<null | { users: AdminUser[]; to: 'active' | 'suspended' }>(null);
  const dq = useDebounced(search);

  const stats = useAdm<UserStats>('/users/stats');
  const list = useAdm<UserList>(
    `/users?page=${page}&per=${PER}&sort=${sort}${dq ? `&q=${encodeURIComponent(dq)}` : ''}${status ? `&status=${status}` : ''}`,
  );
  const items = list.data?.items ?? [];
  const selected = items.filter((u) => picked.has(u.id));
  const allPicked = items.length > 0 && selected.length === items.length;
  const s = stats.data;

  const applyStatus = async (users: AdminUser[], to: 'active' | 'suspended') => {
    try {
      await Promise.all(users.map((u) => adm(`/users/${u.id}/status`, { method: 'PUT', body: { status: to } })));
      notify(to === 'suspended' ? $t('{0} akun ditangguhkan', users.length) : $t('{0} akun diaktifkan kembali', users.length));
      setPicked(new Set());
      list.reload();
      stats.reload();
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal mengubah status'));
    }
  };

  const ask = (users: AdminUser[], to: 'active' | 'suspended') => {
    if (to === 'active') void applyStatus(users, to);
    else setConfirm({ users, to });
  };

  const toggle = (id: number) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const copy = (text: string, what: string) =>
    navigator.clipboard.writeText(text).then(() => notify(`${what} disalin`), () => notify($t('Tidak bisa menyalin')));
  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); setPicked(new Set()); };

  return (
    <div>
      <PageTitle title={$t('Manajemen Akun Pengguna')} desc={$t('Kelola akses, status, dan integritas akun pengguna di platform Layzen.')} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {s ? (
          <>
            <StatCard label={$t('Total Pengguna')} value={s.total.toLocaleString(LOCALE)} icon={UsersRound} sub={$t('{0} baru 30 hari', s.new30.toLocaleString(LOCALE))} />
            <StatCard label={$t('Administrator')} value={s.admins.toLocaleString(LOCALE)} icon={ShieldCheck} delay={50} sub={$t('Dikelola lewat skrip server')} />
            <StatCard label={$t('Pengguna Aktif')} value={s.active.toLocaleString(LOCALE)} icon={CircleCheck} tone="green" delay={100} sub={$t('Bisa masuk dan memakai editor')} />
            <StatCard label={$t('Baru 30 Hari')} value={s.new30.toLocaleString(LOCALE)} icon={UserPlus} tone="blue" delay={150} sub={$t('Akun yang mendaftar')} />
            <StatCard label={$t('Ditangguhkan')} value={s.suspended.toLocaleString(LOCALE)} icon={Ban} tone="red" danger delay={200} sub={$t('Tidak bisa masuk')} />
          </>
        ) : [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-32" />)}
      </div>

      <Card className="mt-6">
        <div className="flex flex-wrap items-center gap-3 p-4">
          <SearchBox value={search} onChange={reset(setSearch)} placeholder={$t('Cari berdasarkan nama atau email...')} className="min-w-55 flex-1" />
          <SelectBox label={$t('Filter status')} value={status} onChange={reset(setStatus)}
            options={[{ value: '', label: $t('Semua Status') }, { value: 'active', label: $t('Aktif') }, { value: 'suspended', label: $t('Ditangguhkan') }]} />
          <SelectBox label={$t('Urutkan')} value={sort} onChange={reset(setSort)}
            options={[{ value: 'new', label: $t('Terdaftar Terbaru') }, { value: 'old', label: $t('Terdaftar Terlama') }, { value: 'name', label: $t('Nama A–Z') }]} />
          <button onClick={() => { list.reload(); stats.reload(); }} aria-label={$t('Muat ulang')} className={`flex h-10 w-10 items-center justify-center rounded-lg bg-[#eef1fb] text-[#4f46e5] hover:bg-[#e2e6f8] ${FOCUS}`}><RefreshCw size={16} /></button>
        </div>

        {selected.length > 0 && (
          <div className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#e4e6fb] px-4 py-2.5 text-sm text-[#312e81]">
            <span><b>{selected.length}</b> {$t('akun dipilih')}</span>
            <div className="flex gap-2">
              <button onClick={() => setPicked(new Set())} className="px-2 text-xs hover:underline">{$t('Batalkan pilihan')}</button>
              <button onClick={() => ask(selected, 'active')} className="rounded-md bg-white px-3 py-1.5 text-xs font-medium hover:bg-[#f3f5fb]">{$t('Aktifkan')}</button>
              <button onClick={() => ask(selected, 'suspended')} className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500">{$t('Tangguhkan')}</button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-190 border-collapse">
            <thead>
              <tr className="bg-[#f1f3fb]">
                <th className="w-12 py-3.5 pl-5"><input type="checkbox" checked={allPicked} onChange={() => setPicked(allPicked ? new Set() : new Set(items.map((u) => u.id)))} aria-label={$t('Pilih semua')} className="h-4 w-4 accent-[#4f46e5]" /></th>
                <th className={TH}>{$t('PENGGUNA & ID')}</th><th className={TH}>{$t('EMAIL')}</th><th className={TH}>{$t('PERAN')}</th>
                <th className={TH} title={$t('Berdasarkan perubahan proyek terakhir')}>{$t('TERAKHIR AKTIF')}</th><th className={TH}>{$t('STATUS')}</th><th className={`${TH} text-right`}>{$t('AKSI CEPAT')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((u) => (
                <tr key={u.id} className="border-t border-[#eef0f7] transition hover:bg-[#f8f9fe]">
                  <td className="py-4 pl-5"><input type="checkbox" checked={picked.has(u.id)} onChange={() => toggle(u.id)} aria-label={$t('Pilih {0}', u.username)} className="h-4 w-4 accent-[#4f46e5]" /></td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <Avatar name={u.username} url={u.avatar_url} size={40} />
                      <div><p className={`text-sm font-bold ${TEXT}`}>{u.username}</p><p className="font-mono text-[11px] text-[#7b86a0]">{userCode(u.id)}</p></div>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-sm text-[#3b4660]">
                    <span className="inline-flex items-center gap-1.5">{u.email}{u.google && <BadgeCheck size={15} className="text-emerald-600" aria-label={$t('Email terverifikasi Google')} />}</span>
                  </td>
                  <td className="px-4 py-4"><Pill tone="blue"><UserRound size={11} /> {$t('User')}</Pill></td>
                  <td className="px-4 py-4 text-sm text-[#5d6882]">{u.last_activity ? timeAgo(u.last_activity) : $t('Belum pernah')}</td>
                  <td className="px-4 py-4"><Pill tone={u.status === 'active' ? 'green' : 'red'} dot>{u.status === 'active' ? $t('Aktif') : $t('Ditangguhkan')}</Pill></td>
                  <td className="px-4 py-4">
                    <div className="flex items-center justify-end gap-0.5">
                      <button onClick={() => setDetail(u)} aria-label={$t('Detail {0}', u.username)} title={$t('Detail')} className={`rounded-md p-1.5 text-[#5d6882] hover:bg-[#eef1fb] hover:text-[#0f1a36] ${FOCUS}`}><UserCog size={17} /></button>
                      {u.status === 'active'
                        ? <button onClick={() => ask([u], 'suspended')} aria-label={$t('Tangguhkan {0}', u.username)} title={$t('Tangguhkan')} className={`rounded-md p-1.5 text-[#5d6882] hover:bg-red-50 hover:text-red-600 ${FOCUS}`}><Ban size={17} /></button>
                        : <button onClick={() => ask([u], 'active')} aria-label={$t('Aktifkan {0}', u.username)} title={$t('Aktifkan kembali')} className={`rounded-md p-1.5 text-emerald-600 hover:bg-emerald-50 ${FOCUS}`}><CircleCheck size={17} /></button>}
                      <RowMenu label={$t('Opsi {0}', u.username)} items={[
                        { label: $t('Lihat detail'), icon: UserCog, onClick: () => setDetail(u) },
                        { label: $t('Salin email'), icon: Copy, onClick: () => copy(u.email, 'Email') },
                        { label: $t('Salin ID akun'), icon: Copy, onClick: () => copy(userCode(u.id), $t('ID akun')) },
                      ]} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.loading && !list.data && <div className="p-4"><Skeleton className="h-64" /></div>}
          {list.data && items.length === 0 && <EmptyBox icon={UsersRound} title={$t('Tidak ada pengguna')} desc={$t('Coba ubah kata kunci atau filter status.')} />}
        </div>
        {list.error && <div className="p-4"><ErrorBox message={list.error} onRetry={list.reload} /></div>}
        {list.data && list.data.total > 0 && <div className="border-t border-[#eef0f7] px-5 py-3"><Pager page={page} total={list.data.total} per={PER} noun={$t('pengguna terdaftar')} onChange={(p) => { setPage(p); setPicked(new Set()); }} /></div>}
      </Card>

      {detail && (
        <Modal title={$t('Detail pengguna')} onClose={() => setDetail(null)}>
          <div className="mb-4 flex items-center gap-3">
            <Avatar name={detail.username} url={detail.avatar_url} size={52} />
            <div><p className={`text-base font-bold ${TEXT}`}>{detail.username}</p><p className={`text-sm ${MUTED}`}>{detail.email}</p></div>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-[#f4f6fc] p-4 text-sm">
            {[
              [$t('ID akun'), userCode(detail.id)],
              ['Status', detail.status === 'active' ? 'Aktif' : 'Ditangguhkan'],
              ['Terdaftar', formatDate(detail.created_at)],
              [$t('Metode masuk'), detail.google ? 'Google' : $t('Email & kata sandi')],
              [$t('Jumlah proyek'), String(detail.project_count)],
              ['Aktivitas terakhir', detail.last_activity ? timeAgo(detail.last_activity) : $t('Belum pernah')],
            ].map(([k, v]) => <div key={k}><dt className="text-xs text-[#7b86a0]">{k}</dt><dd className={`mt-0.5 font-medium ${TEXT}`}>{v}</dd></div>)}
          </dl>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setDetail(null)} className={`${BTN_LIGHT} border border-[#dfe4f0]`}>{$t('Tutup')}</button>
            {detail.status === 'active'
              ? <button onClick={() => { const u = detail; setDetail(null); ask([u], 'suspended'); }} className="inline-flex h-10 items-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-500"><Ban size={15} /> {$t('Tangguhkan')}</button>
              : <button onClick={() => { const u = detail; setDetail(null); ask([u], 'active'); }} className={BTN_PRIMARY}><Clock3 size={15} /> {$t('Aktifkan kembali')}</button>}
          </div>
        </Modal>
      )}

      {confirm && (
        <ConfirmModal
          title={$t('Tangguhkan akun?')}
          message={confirm.users.length === 1
            ? $t('{0} ({1}) tidak akan bisa masuk, dan sesi yang sedang berjalan langsung ditolak. Proyeknya tetap tersimpan.', confirm.users[0].username, confirm.users[0].email)
            : $t('{0} akun tidak akan bisa masuk, dan sesi yang sedang berjalan langsung ditolak. Proyek mereka tetap tersimpan.', confirm.users.length)}
          confirmLabel={$t('Tangguhkan')}
          onConfirm={() => applyStatus(confirm.users, confirm.to)}
          onClose={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
