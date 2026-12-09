import { useState } from 'react';
import { CheckCircle2, CircleDot, Inbox, MailCheck, RefreshCw, Send, Trash2, Undo2 } from 'lucide-react';
import { adm } from './adminApi';
import { useAdm, useDebounced } from './adminHooks';
import { useAdminUi } from './adminStore';
import { BTN_LIGHT, BTN_PRIMARY, FOCUS, INPUT, MUTED, TEXT } from './adminStyles';
import { timeAgo } from './format';
import { Card, ConfirmModal, EmptyBox, ErrorBox, Modal, PageTitle, Pager, Pill, SearchBox, SelectBox, Skeleton, StatCard } from './ui';
import type { SupportList, SupportMessage, SupportStats } from './types';
import { $t, LOCALE } from '../i18n/index';

const PER = 10;

function ReplyModal({ msg, onClose, onDone }: { msg: SupportMessage; onClose: () => void; onDone: () => void }) {
  const notify = useAdminUi((s) => s.notify);
  const [text, setText] = useState(msg.reply ?? '');
  const [email, setEmail] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async () => {
    setBusy(true); setError('');
    try {
      const r = await adm<SupportMessage>(`/support/${msg.id}/reply`, { method: 'PUT', body: { reply: text, sendEmail: email } });
      notify(r.emailed ? $t('Balasan dikirim ke email pengguna') : $t('Balasan disimpan (email tidak terkirim)'));
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : $t('Gagal mengirim balasan'));
      setBusy(false);
    }
  };

  return (
    <Modal title={$t('Balas pesan')} onClose={onClose} busy={busy} width="max-w-xl">
      <div className="mb-4 rounded-xl bg-[#f4f6fc] p-3 text-sm">
        <p className={`m-0 mb-1 text-xs ${MUTED}`}>{msg.name} · {msg.email} · {$t(msg.topic)}</p>
        <p className={`m-0 whitespace-pre-wrap wrap-break-words ${TEXT}`}>{msg.message}</p>
      </div>
      <label className={`mb-1 block text-xs font-medium ${MUTED}`} htmlFor="support-reply">{$t('Balasan')}</label>
      <textarea id="support-reply" rows={6} maxLength={3000} value={text} onChange={(e) => setText(e.target.value)} autoFocus
        className={`${INPUT} h-auto w-full resize-y py-2`} placeholder={$t('Tulis balasan untuk pengguna...')} />
      <label className={`mt-3 flex items-center gap-2 text-sm ${TEXT}`}>
        <input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} className="h-4 w-4 accent-[#4f46e5]" />
        {$t('Kirim juga lewat email')}
      </label>
      <p className={`m-0 mt-1 text-xs ${MUTED}`}>{$t('Balasan selalu tampil di Pusat Bantuan pengguna. Email butuh SMTP yang sudah diatur.')}</p>
      {error && <p role="alert" className="m-0 mt-3 text-sm text-red-600">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} disabled={busy} className={`${BTN_LIGHT} border border-[#dfe4f0]`}>{$t('Batal')}</button>
        <button onClick={send} disabled={busy || text.trim().length < 2} className={BTN_PRIMARY}><Send size={15} /> {busy ? $t('Mengirim...') : $t('Kirim balasan')}</button>
      </div>
    </Modal>
  );
}

export default function SupportView() {
  const { search, setSearch, notify } = useAdminUi();
  const [status, setStatus] = useState('open');
  const [page, setPage] = useState(1);
  const [replying, setReplying] = useState<SupportMessage | null>(null);
  const [deleting, setDeleting] = useState<SupportMessage | null>(null);
  const dq = useDebounced(search);

  const stats = useAdm<SupportStats>('/support/stats');
  const list = useAdm<SupportList>(`/support?page=${page}&per=${PER}${dq ? `&q=${encodeURIComponent(dq)}` : ''}${status ? `&status=${status}` : ''}`);
  const items = list.data?.items ?? [];
  const s = stats.data;
  const refresh = () => { list.reload(); stats.reload(); };
  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };

  const setState = async (m: SupportMessage, to: 'open' | 'resolved') => {
    try {
      await adm(`/support/${m.id}/status`, { method: 'PUT', body: { status: to } });
      notify(to === 'resolved' ? $t('Ditandai selesai') : $t('Dibuka kembali'));
      refresh();
    } catch (e) { notify(e instanceof Error ? e.message : $t('Gagal mengubah status')); }
  };
  const remove = async (m: SupportMessage) => {
    try { await adm(`/support/${m.id}`, { method: 'DELETE' }); notify($t('Pesan dihapus')); } catch (e) { notify(e instanceof Error ? e.message : $t('Gagal menghapus')); }
    refresh();
  };

  return (
    <div>
      <PageTitle title={$t('Pesan Bantuan')} desc={$t('Pesan yang dikirim pengguna dari Pusat Bantuan. Balas di sini; pengguna melihatnya di panel bantuan mereka.')} />

      <div className="grid gap-4 sm:grid-cols-3">
        {s ? (
          <>
            <StatCard label={$t('Total Pesan')} value={s.total.toLocaleString(LOCALE)} icon={Inbox} sub={$t('Sejak awal')} />
            <StatCard label={$t('Perlu Dibalas')} value={s.open.toLocaleString(LOCALE)} icon={CircleDot} tone="amber" delay={50} sub={$t('Belum diselesaikan')} />
            <StatCard label={$t('Selesai')} value={s.resolved.toLocaleString(LOCALE)} icon={CheckCircle2} tone="green" delay={100} sub={$t('Sudah dibalas atau ditutup')} />
          </>
        ) : [0, 1, 2].map((i) => <Skeleton key={i} className="h-32" />)}
      </div>

      <Card className="mt-6">
        <div className="flex flex-wrap items-center gap-3 p-4">
          <SearchBox value={search} onChange={reset(setSearch)} placeholder={$t('Cari nama, email, atau isi pesan...')} className="min-w-55 flex-1" />
          <SelectBox label={$t('Filter status')} value={status} onChange={reset(setStatus)}
            options={[{ value: '', label: $t('Semua Status') }, { value: 'open', label: $t('Perlu dibalas') }, { value: 'resolved', label: $t('Selesai') }]} />
          <button onClick={refresh} aria-label={$t('Muat ulang')} className={`flex h-10 w-10 items-center justify-center rounded-lg bg-[#eef1fb] text-[#4f46e5] hover:bg-[#e3e7f8] ${FOCUS}`}><RefreshCw size={16} /></button>
        </div>

        {list.error && <div className="p-4"><ErrorBox message={list.error} onRetry={list.reload} /></div>}
        {list.loading && !list.data && <div className="p-4"><Skeleton className="h-64" /></div>}
        {list.data && items.length === 0 && <EmptyBox icon={Inbox} title={$t('Tidak ada pesan')} desc={$t('Pesan baru dari pengguna akan muncul di sini.')} />}

        <ul className="m-0 list-none divide-y divide-[#eef0f7] p-0">
          {items.map((m) => (
            <li key={m.id} className="px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className={`m-0 text-sm font-bold ${TEXT}`}>{m.name} <span className={`font-normal ${MUTED}`}>· {m.email}</span></p>
                  <p className={`m-0 mt-0.5 text-xs ${MUTED}`}>{$t(m.topic)} · {timeAgo(m.created_at)}</p>
                </div>
                <Pill tone={m.status === 'open' ? 'amber' : 'green'} dot>{m.status === 'open' ? $t('Perlu dibalas') : $t('Selesai')}</Pill>
              </div>
              <p className={`m-0 mt-2 whitespace-pre-wrap wrap-break-words text-sm ${TEXT}`}>{m.message}</p>
              {m.reply && (
                <div className="mt-3 rounded-lg border-l-2 border-[#4f46e5] bg-[#f4f6fc] px-3 py-2 text-sm">
                  <p className={`m-0 mb-0.5 flex items-center gap-1.5 text-xs font-semibold text-[#4f46e5]`}>
                    {$t('Dibalas oleh {0}', m.replied_by ?? 'Admin')}{m.replied_at ? ` · ${timeAgo(m.replied_at)}` : ''}
                    {m.emailed && <MailCheck size={13} aria-label={$t('Terkirim lewat email')} />}
                  </p>
                  <p className={`m-0 whitespace-pre-wrap wrap-break-words ${TEXT}`}>{m.reply}</p>
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => setReplying(m)} className={BTN_PRIMARY}><Send size={14} /> {m.reply ? $t('Ubah balasan') : $t('Balas')}</button>
                {m.status === 'open'
                  ? <button onClick={() => void setState(m, 'resolved')} className={`${BTN_LIGHT} border border-[#dfe4f0]`}><CheckCircle2 size={14} /> {$t('Tandai selesai')}</button>
                  : <button onClick={() => void setState(m, 'open')} className={`${BTN_LIGHT} border border-[#dfe4f0]`}><Undo2 size={14} /> {$t('Buka kembali')}</button>}
                <button onClick={() => setDeleting(m)} aria-label={$t('Hapus pesan dari {0}', m.name)} className={`${BTN_LIGHT} border border-[#dfe4f0] text-red-600`}><Trash2 size={14} /></button>
              </div>
            </li>
          ))}
        </ul>

        {list.data && list.data.total > 0 && <Pager page={page} total={list.data.total} per={PER} noun={$t('pesan')} onChange={setPage} />}
      </Card>

      {replying && <ReplyModal msg={replying} onClose={() => setReplying(null)} onDone={() => { setReplying(null); refresh(); }} />}
      {deleting && (
        <ConfirmModal title={$t('Hapus pesan?')} message={$t('Pesan dari {0} akan dihapus permanen.', deleting.name)} confirmLabel={$t('Hapus')}
          onConfirm={() => remove(deleting)} onClose={() => setDeleting(null)} />
      )}
    </div>
  );
}
