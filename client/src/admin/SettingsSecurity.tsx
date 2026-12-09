import { useState } from 'react';
import type { FormEvent } from 'react';
import { Copy, Download, KeyRound, Lock, ShieldCheck, ShieldOff, Timer, UserRound } from 'lucide-react';
import { adm } from './adminApi';
import { useAdm } from './adminHooks';
import { useAdminUi } from './adminStore';
import { BTN_DANGER, BTN_LIGHT, BTN_PRIMARY, INPUT, MUTED, TEXT } from './adminStyles';
import { formatDateTime } from './format';
import { Card, ErrorBox, Modal, Pill, Skeleton } from './ui';
import { ControlRow, NumberInput, Row, SectionHead } from './settingsParts';
import type { TabProps } from './settingsParts';
import type { TwoFactorStatus } from './types';
import { $t } from '../i18n/index';

const SESSION_OPTIONS = [1, 2, 4, 8, 12, 24, 72];
const errMsg = (e: unknown, fb: string) => (e instanceof Error ? e.message : fb);

/* ---------- Kode pemulihan ---------- */

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const notify = useAdminUi((s) => s.notify);
  const text = codes.join('\n');
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); notify($t('Kode pemulihan disalin')); } catch { notify($t('Gagal menyalin')); }
  };
  const save = () => {
    const url = URL.createObjectURL(new Blob([$t('Kode pemulihan 2FA Layzen Admin\nSetiap kode hanya bisa dipakai sekali.\n\n{0}\n', text)], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'kode-pemulihan-layzen.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <>
      <p className={`text-sm ${MUTED}`}>{$t('Simpan kode ini di tempat aman. Jika perangkat autentikator hilang, setiap kode bisa dipakai')} <b>{$t('satu kali')}</b> {$t('untuk masuk. Kode tidak akan ditampilkan lagi.')}</p>
      <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-[#f4f6fc] p-4 font-mono text-sm">
        {codes.map((c) => <span key={c} className={TEXT}>{c}</span>)}
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button onClick={copy} className={`${BTN_LIGHT} border border-[#dfe4f0]`}><Copy size={15} /> {$t('Salin')}</button>
        <button onClick={save} className={`${BTN_LIGHT} border border-[#dfe4f0]`}><Download size={15} /> {$t('Unduh')}</button>
        <button onClick={onDone} className={BTN_PRIMARY}>{$t('Sudah saya simpan')}</button>
      </div>
    </>
  );
}

/* ---------- Aktifkan 2FA ---------- */

function EnrollModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [info, setInfo] = useState<{ secret: string; uri: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setBusy(true); setError('');
    try { setInfo(await adm('/2fa/enroll', { method: 'POST', body: {} })); } catch (e) { setError(errMsg(e, $t('Gagal memulai'))); } finally { setBusy(false); }
  };
  const confirm = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const r = await adm<{ recoveryCodes: string[] }>('/2fa/enroll/confirm', { method: 'POST', body: { code } });
      setCodes(r.recoveryCodes);
    } catch (err) { setError(errMsg(err, $t('Kode salah'))); } finally { setBusy(false); }
  };

  if (codes) {
    return <Modal title={$t('Kode pemulihan')} onClose={onDone}><RecoveryCodes codes={codes} onDone={onDone} /></Modal>;
  }
  return (
    <Modal title={$t('Aktifkan autentikasi dua faktor')} onClose={onClose} busy={busy}>
      {!info ? (
        <>
          <p className={`text-sm leading-relaxed ${MUTED}`}>{$t('Anda butuh aplikasi autentikator (Google Authenticator, Microsoft Authenticator, Authy, 1Password, dll.). Setelah aktif, setiap login admin meminta kode 6 digit.')}</p>
          {error && <div className="mt-4"><ErrorBox message={error} /></div>}
          <div className="mt-6 flex justify-end gap-2">
            <button onClick={onClose} className={`${BTN_LIGHT} border border-[#dfe4f0]`}>{$t('Batal')}</button>
            <button onClick={start} disabled={busy} className={BTN_PRIMARY}>{busy ? $t('Menyiapkan...') : $t('Mulai')}</button>
          </div>
        </>
      ) : (
        <form onSubmit={confirm}>
          <p className={`text-sm ${MUTED}`}>{$t('1. Di aplikasi autentikator, pilih')} <b>{$t('tambah akun')}</b> lalu <b>{$t('masukkan kunci setelan')}</b> {$t('berikut (jenis: berbasis waktu).')}</p>
          <p className="mt-3 select-all break-all rounded-xl bg-[#f4f6fc] px-4 py-3 font-mono text-sm tracking-wider">{info.secret.match(/.{1,4}/g)?.join(' ')}</p>
          <p className={`mt-2 text-xs ${MUTED}`}>{$t('Di ponsel yang sama?')} <a href={info.uri} className="font-medium text-[#4f46e5] underline">{$t('Buka langsung di aplikasi autentikator')}</a>.</p>
          <p className={`mt-4 text-sm ${MUTED}`}>{$t('2. Masukkan kode 6 digit yang muncul untuk memastikan sudah benar.')}</p>
          <input value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))} inputMode="numeric" autoComplete="one-time-code" autoFocus
            maxLength={7} placeholder="123 456" aria-label={$t('Kode 6 digit')} className={`${INPUT} mt-2 text-center font-mono text-lg tracking-[0.3em]`} />
          {error && <div className="mt-3"><ErrorBox message={error} /></div>}
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={onClose} className={`${BTN_LIGHT} border border-[#dfe4f0]`}>{$t('Batal')}</button>
            <button type="submit" disabled={busy || code.replace(/\s/g, '').length !== 6} className={BTN_PRIMARY}>{busy ? $t('Memeriksa...') : $t('Aktifkan')}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}

/* ---------- Tindakan yang butuh kata sandi (+ kode) ---------- */

function ReauthModal({ title, desc, needCode, confirmLabel, danger, path, onClose, onSuccess }: {
  title: string; desc: string; needCode: boolean; confirmLabel: string; danger?: boolean;
  path: string; onClose: () => void; onSuccess: (r: { recoveryCodes?: string[] }) => void;
}) {
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      onSuccess(await adm<{ recoveryCodes?: string[] }>(path, { method: 'POST', body: needCode ? { password, code } : { password } }));
    } catch (err) { setError(errMsg(err, 'Gagal')); setBusy(false); }
  };
  return (
    <Modal title={title} onClose={onClose} busy={busy}>
      <form onSubmit={submit}>
        <p className={`text-sm leading-relaxed ${MUTED}`}>{desc}</p>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={$t('Kata sandi Anda')} autoComplete="current-password" autoFocus
          aria-label={$t('Kata sandi')} className={`${INPUT} mt-4`} />
        {needCode && (
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder={$t('Kode 6 digit atau kode pemulihan')} autoComplete="one-time-code"
            aria-label={$t('Kode 2FA')} className={`${INPUT} mt-3`} />
        )}
        {error && <div className="mt-3"><ErrorBox message={error} /></div>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={`${BTN_LIGHT} border border-[#dfe4f0]`}>{$t('Batal')}</button>
          <button type="submit" disabled={busy || !password || (needCode && !code.trim())} className={danger ? BTN_DANGER : BTN_PRIMARY}>{busy ? $t('Memproses...') : confirmLabel}</button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- Tab ---------- */

type Dialog = null | 'enroll' | 'disable' | 'recovery' | { reset: number; name: string } | { codes: string[] };

export default function SettingsSecurity({ draft, set }: TabProps) {
  const notify = useAdminUi((s) => s.notify);
  const { data, error, reload } = useAdm<TwoFactorStatus>('/2fa');
  const [dialog, setDialog] = useState<Dialog>(null);

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Skeleton className="h-96" />;
  const close = () => setDialog(null);
  const done = (msg: string) => { close(); reload(); notify(msg); };

  return (
    <div className="grid gap-6">
      <Card className="p-6">
        <SectionHead icon={ShieldCheck} title={$t('Autentikasi Dua Faktor (2FA)')} desc={$t('Lapisan keamanan kedua untuk login admin memakai aplikasi autentikator (TOTP).')} />

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f4f6fc] px-4 py-3.5">
          <div>
            <p className={`flex items-center gap-2 text-sm font-semibold ${TEXT}`}>{$t('Akun Anda')}
              <Pill tone={data.enabled ? 'green' : 'amber'} dot>{data.enabled ? $t('Aktif') : $t('Belum aktif')}</Pill></p>
            <p className={`mt-0.5 text-[13px] ${MUTED}`}>
              {data.enabled
                ? $t('Aktif sejak {0}. Sisa kode pemulihan: {1}.', formatDateTime(data.enabledAt!), data.recoveryLeft)
                : $t('Admin yang sudah mengaktifkan 2FA selalu diminta kode saat login.')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {data.enabled ? (
              <>
                <button onClick={() => setDialog('recovery')} className={`${BTN_LIGHT} border border-[#dfe4f0]`}><KeyRound size={15} /> {$t('Kode pemulihan baru')}</button>
                <button onClick={() => setDialog('disable')} className={`${BTN_LIGHT} border border-[#dfe4f0] text-red-600`}><ShieldOff size={15} /> {$t('Nonaktifkan')}</button>
              </>
            ) : (
              <button onClick={() => setDialog('enroll')} className={BTN_PRIMARY}><ShieldCheck size={16} /> {$t('Aktifkan 2FA')}</button>
            )}
          </div>
        </div>

        <Row title={$t('Wajibkan 2FA untuk semua admin')} desc={$t('Admin yang belum mendaftar diminta menyiapkan 2FA saat login berikutnya sebelum bisa masuk. Aktifkan 2FA untuk akun Anda dulu.')}
          checked={draft.require2fa} onChange={(v) => set('require2fa', v)} disabled={!data.enabled && !draft.require2fa}
          badge={<Pill tone="green">{$t('Disarankan')}</Pill>} />

        <p className={`mb-2 mt-6 text-xs font-semibold uppercase tracking-wide text-[#3b4660]`}>{$t('Status 2FA per admin')}</p>
        <ul className="divide-y divide-[#edf0f8] rounded-xl border border-[#edf0f8]">
          {data.admins.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e4e6fb] text-[#4f46e5]"><UserRound size={15} /></span>
                <div className="min-w-0">
                  <p className={`truncate text-sm font-medium ${TEXT}`}>{a.username}{a.id === data.me && <span className={`ml-2 text-xs font-normal ${MUTED}`}>{$t('(Anda)')}</span>}</p>
                  <p className={`truncate text-xs ${MUTED}`}>{a.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Pill tone={a.enabled ? 'green' : 'gray'}>{a.enabled ? $t('2FA aktif') : $t('Tanpa 2FA')}</Pill>
                {a.id !== data.me && a.enabled && (
                  <button onClick={() => setDialog({ reset: a.id, name: a.username })} className="text-xs font-medium text-red-600 underline">{$t('Reset')}</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="p-6">
        <SectionHead icon={Timer} title={$t('Sesi & Kata Sandi')} desc={$t('Seberapa lama admin tetap masuk dan seberapa kuat kata sandi pengguna.')} />
        <ControlRow title={$t('Durasi sesi admin')} desc={$t('Setelah waktu ini admin harus login ulang. Berlaku untuk login berikutnya.')}>
          <select value={draft.adminSessionHours} onChange={(e) => set('adminSessionHours', Number(e.target.value))} aria-label={$t('Durasi sesi admin')} className={INPUT}>
            {SESSION_OPTIONS.map((h) => <option key={h} value={h}>{h >= 24 ? `${h / 24} hari` : `${h} jam`}</option>)}
            {!SESSION_OPTIONS.includes(draft.adminSessionHours) && <option value={draft.adminSessionHours}>{draft.adminSessionHours} jam</option>}
          </select>
        </ControlRow>
        <ControlRow title={$t('Panjang minimal kata sandi')} desc={$t('Berlaku untuk pendaftaran, atur ulang, dan ganti kata sandi pengguna (8–32 karakter, tetap wajib huruf dan angka).')}>
          <NumberInput value={draft.passwordMinLength} min={8} max={32} label={$t('Panjang minimal kata sandi')} onChange={(v) => set('passwordMinLength', v)} />
        </ControlRow>
      </Card>

      <Card className="p-6">
        <SectionHead icon={Lock} title={$t('Pendaftaran Pengguna')} desc={$t('Kebijakan penambahan anggota baru.')} />
        <Row title={$t('Pendaftaran Terbuka')} desc={$t('Izinkan pengguna baru mendaftar. Jika dimatikan, pendaftaran akun baru (email maupun Google) ditolak.')}
          checked={draft.openRegistration} onChange={(v) => set('openRegistration', v)} />
      </Card>

      {dialog === 'enroll' && <EnrollModal onClose={close} onDone={() => done('2FA aktif')} />}
      {dialog === 'disable' && (
        <ReauthModal title={$t('Nonaktifkan 2FA')} danger needCode confirmLabel={$t('Nonaktifkan')} path="/2fa/disable" onClose={close} onSuccess={() => done('2FA dinonaktifkan')}
          desc={$t('Masukkan kata sandi dan kode 2FA (atau kode pemulihan) untuk memastikan ini benar Anda.')} />
      )}
      {dialog === 'recovery' && (
        <ReauthModal title={$t('Buat ulang kode pemulihan')} needCode confirmLabel={$t('Buat kode')} path="/2fa/recovery" onClose={close}
          onSuccess={(r) => { reload(); setDialog({ codes: r.recoveryCodes ?? [] }); }}
          desc={$t('Kode pemulihan lama tidak berlaku lagi setelah ini.')} />
      )}
      {typeof dialog === 'object' && dialog && 'codes' in dialog && (
        <Modal title={$t('Kode pemulihan baru')} onClose={close}><RecoveryCodes codes={dialog.codes} onDone={close} /></Modal>
      )}
      {typeof dialog === 'object' && dialog && 'reset' in dialog && (
        <ReauthModal title={$t('Reset 2FA {0}', dialog.name)} danger needCode={false} confirmLabel={$t('Reset 2FA')} path={`/2fa/reset/${dialog.reset}`} onClose={close}
          onSuccess={() => done('2FA admin direset')}
          desc={$t('Pakai ini bila admin tersebut kehilangan perangkat autentikator dan kode pemulihannya. Ia perlu mendaftar ulang di login berikutnya jika 2FA diwajibkan.')} />
      )}
    </div>
  );
}
