import { useState } from 'react';
import type { FormEvent } from 'react';
import { ShieldCheck, ChevronLeft, Copy } from 'lucide-react';
import { api, setAdminToken } from '../../api';
import { $t } from '../../i18n/index';
import LanguageSwitch from '../../i18n/LanguageSwitch';

interface Admin { id: number; username: string; email: string }
type LoginResult =
  | { token: string; admin: Admin; twoFactor?: undefined }
  | { twoFactor: 'verify' | 'setup'; challenge: string; token?: undefined };

const field =
  'mb-3 h-11 w-full rounded-lg border border-[#2b2f55] bg-[#0a0d17] px-3 text-sm text-white outline-none placeholder:text-white/40 focus:border-[#7b5cf5]';
const btn = 'h-11 w-full rounded-lg bg-[#7b5cf5] text-sm font-medium hover:bg-[#6d4df2] disabled:opacity-60';
const ghost = 'mt-3 w-full text-center text-xs text-white/60 hover:text-white';

type Step =
  | { kind: 'credentials' }
  | { kind: 'verify'; challenge: string }
  | { kind: 'setup'; challenge: string; secret?: string; uri?: string }
  | { kind: 'recovery'; codes: string[]; pending: { token: string; admin: Admin } };

export default function AdminLogin({ onSuccess }: { onSuccess: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<Step>({ kind: 'credentials' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const finish = (token: string, admin: Admin) => {
    setAdminToken(token);
    localStorage.setItem('admin_user', JSON.stringify(admin));
    onSuccess();
  };

  // Menjalankan satu langkah dengan penanganan loading dan error yang sama
  const run = async (fn: () => Promise<void>) => {
    setError('');
    setLoading(true);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : $t('Terjadi kesalahan'));
    } finally {
      setLoading(false);
    }
  };

  const submitCredentials = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const r = await api<LoginResult>('/admin/login', { method: 'POST', body: { email, password }, admin: true });
      if (r.twoFactor === undefined) {
        finish(r.token, r.admin);
      } else if (r.twoFactor === 'verify') {
        setCode('');
        setStep({ kind: 'verify', challenge: r.challenge });
      } else {
        const s = await api<{ secret: string; uri: string }>('/admin/2fa/setup', { method: 'POST', body: { challenge: r.challenge }, admin: true });
        setCode('');
        setStep({ kind: 'setup', challenge: r.challenge, ...s });
      }
    });
  };

  const submitCode = (e: FormEvent) => {
    e.preventDefault();
    if (step.kind !== 'verify') return;
    void run(async () => {
      const r = await api<{ token: string; admin: Admin }>('/admin/2fa/verify', {
        method: 'POST', body: { challenge: step.challenge, code }, admin: true,
      });
      finish(r.token, r.admin);
    });
  };

  const submitSetup = (e: FormEvent) => {
    e.preventDefault();
    if (step.kind !== 'setup') return;
    void run(async () => {
      const r = await api<{ token: string; admin: Admin; recoveryCodes: string[] }>('/admin/2fa/setup/confirm', {
        method: 'POST', body: { challenge: step.challenge, code }, admin: true,
      });
      setStep({ kind: 'recovery', codes: r.recoveryCodes, pending: { token: r.token, admin: r.admin } });
    });
  };

  const backToStart = () => { setStep({ kind: 'credentials' }); setPassword(''); setCode(''); setError(''); };

  const subtitle =
    step.kind === 'verify' ? 'Verifikasi dua langkah'
    : step.kind === 'setup' ? $t('Siapkan 2FA untuk melanjutkan')
    : step.kind === 'recovery' ? $t('Simpan kode pemulihan')
    : 'Khusus pengelola template';

  return (
    <div className="chrome relative grid min-h-screen place-items-center bg-[#0a0d17] px-4 text-white">
      <LanguageSwitch tone="dark" className="absolute right-4 top-4" />
      <div className="w-full max-w-sm rounded-2xl border border-[#5b3fd1] bg-[#10132a] p-8">
        <button
          type="button"
          onClick={() => {
            if (step.kind === 'credentials') window.location.hash = '';
            else if (step.kind !== 'recovery') backToStart();
          }}
          className={`mb-4 flex items-center gap-1 text-sm text-white/60 hover:text-white ${step.kind === 'recovery' ? 'invisible' : ''}`}
        >
          <ChevronLeft size={16} /> {step.kind === 'credentials' ? $t('Kembali ke Layzen') : $t('Kembali')}
        </button>

        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7b5cf5]">
            <ShieldCheck size={20} />
          </span>
          <div>
            <h1 className="text-xl font-semibold">{$t('Masuk Admin')}</h1>
            <p className="text-xs text-white/60">{subtitle}</p>
          </div>
        </div>

        {step.kind === 'credentials' && (
          <form onSubmit={submitCredentials}>
            <input className={field} type="email" placeholder={$t('Email admin')} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
            <input className={field} type="password" placeholder={$t('Kata sandi')} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
            {error && <p role="alert" className="mb-3 text-sm text-red-400">{error}</p>}
            <button type="submit" disabled={loading} className={btn}>{loading ? $t('Memproses...') : $t('Masuk')}</button>
          </form>
        )}

        {step.kind === 'verify' && (
          <form onSubmit={submitCode}>
            <p className="mb-3 text-sm text-white/70">{$t('Masukkan kode 6 digit dari aplikasi autentikator Anda.')}</p>
            <input className={`${field} text-center font-mono text-lg tracking-[0.3em]`} value={code} onChange={(e) => setCode(e.target.value)}
              inputMode="text" autoComplete="one-time-code" placeholder="123 456" aria-label={$t('Kode 2FA')} autoFocus required />
            {error && <p role="alert" className="mb-3 text-sm text-red-400">{error}</p>}
            <button type="submit" disabled={loading || !code.trim()} className={btn}>{loading ? $t('Memeriksa...') : $t('Verifikasi')}</button>
            <p className="mt-3 text-center text-xs text-white/50">{$t('Perangkat hilang? Masukkan salah satu kode pemulihan sebagai ganti kode 6 digit.')}</p>
          </form>
        )}

        {step.kind === 'setup' && (
          <form onSubmit={submitSetup}>
            <p className="mb-3 text-sm text-white/70">{$t('Administrator mewajibkan 2FA. Tambahkan akun di aplikasi autentikator (Google Authenticator, Authy, dll.) dengan kunci berikut:')}</p>
            <p className="mb-1 select-all break-all rounded-lg bg-[#0a0d17] px-3 py-2.5 font-mono text-sm tracking-wider">{step.secret?.match(/.{1,4}/g)?.join(' ')}</p>
            <p className="mb-3 text-xs text-white/50">{$t('Jenis: berbasis waktu (TOTP).')} {step.uri && <a href={step.uri} className="text-[#a994ff] underline">{$t('Buka di aplikasi autentikator')}</a>}</p>
            <input className={`${field} text-center font-mono text-lg tracking-[0.3em]`} value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))}
              inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="123 456" aria-label={$t('Kode 6 digit')} autoFocus required />
            {error && <p role="alert" className="mb-3 text-sm text-red-400">{error}</p>}
            <button type="submit" disabled={loading || code.replace(/\s/g, '').length !== 6} className={btn}>{loading ? $t('Memeriksa...') : $t('Aktifkan dan masuk')}</button>
          </form>
        )}

        {step.kind === 'recovery' && (
          <div>
            <p className="mb-3 text-sm text-white/70">{$t('2FA aktif. Simpan kode pemulihan ini; tiap kode hanya berlaku sekali dan tidak ditampilkan lagi.')}</p>
            <div className="mb-3 grid grid-cols-2 gap-2 rounded-lg bg-[#0a0d17] p-3 font-mono text-sm">
              {step.codes.map((c) => <span key={c}>{c}</span>)}
            </div>
            <button type="button" onClick={() => void navigator.clipboard?.writeText(step.codes.join('\n'))} className={`${ghost} mt-0 mb-3 flex items-center justify-center gap-1.5`}>
              <Copy size={13} /> {$t('Salin semua kode')}
            </button>
            <button type="button" onClick={() => finish(step.pending.token, step.pending.admin)} className={btn}>{$t('Sudah saya simpan, lanjutkan')}</button>
          </div>
        )}
      </div>
    </div>
  );
}
