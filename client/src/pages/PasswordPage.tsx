import { useState } from 'react';
import type { SyntheticEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { api } from '../api';
import { Logo } from '../components/landing/shared';
import { $t } from '../i18n/index';

interface Props {
  mode: 'forgot' | 'reset';
  token?: string;
  onBack: () => void;
}

const COPY = {
  forgot: {
    headline: [$t('Lupa kata sandi?'), 'Tenang, kami bantu.'],
    desc: $t('Masukkan email akunmu. Kami akan mengirim tautan untuk membuat kata sandi baru.'),
    title: $t('Atur ulang kata sandi.'),
    sub: $t('Tautan reset berlaku 30 menit dan hanya bisa dipakai sekali.'),
  },
  reset: {
    headline: ['Hampir selesai.', $t('Buat kata sandi baru.')],
    desc: $t('Pilih kata sandi yang kuat dan belum pernah kamu pakai di tempat lain.'),
    title: $t('Kata sandi baru.'),
    sub: $t('Minimal 8 karakter, dengan huruf dan angka.'),
  },
} as const;

const inputCls =
  'h-12 w-full rounded-lg border border-[#dfe2ea] bg-white px-4 text-sm text-[#1a1d26] outline-none placeholder:text-[#8a90a2] focus:border-[#7357ff] focus:ring-2 focus:ring-[#7357ff]/20';
const labelCls = 'mb-2 block text-xs font-semibold text-[#1a1d26]';
const primaryCls =
  'h-12 w-full rounded-lg bg-[#7357ff] text-sm font-semibold uppercase tracking-wide text-white hover:bg-[#6446f0] disabled:opacity-60';

export default function PasswordPage({ mode, token, onBack }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const c = COPY[mode];

  const submit = async (e: SyntheticEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'reset' && (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))) {
      setError($t('Kata sandi minimal 8 karakter, dengan huruf dan angka.'));
      return;
    }

    setLoading(true);
    try {
      if (mode === 'forgot') {
        await api('/auth/forgot-password', { method: 'POST', body: { email } });
      } else {
        await api('/auth/reset-password', { method: 'POST', body: { token, password } });
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : $t('Terjadi kesalahan'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chrome flex min-h-screen font-sans">
      <aside className="hidden w-[46%] shrink-0 flex-col bg-[#151821] px-12 py-12 text-white md:flex">
        <button type="button" onClick={onBack} className="flex w-fit items-center gap-3 text-xl font-semibold">
          <Logo size={36} /> {$t('Layzen')}
        </button>
        <div className="my-auto">
          <h1 className="text-4xl font-semibold leading-tight">
            {c.headline[0]}
            <br />
            {c.headline[1]}
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/60">{c.desc}</p>
        </div>
        <div className="border-t border-white/10 pt-6 text-xs text-white/50">{$t('© 2026 Layzen')}</div>
      </aside>

      <main className="flex flex-1 items-center justify-center bg-[#f3f4f8] px-6 py-12">
        <div className="w-full max-w-105">
          {done ? (
            <>
              <h2 className="text-3xl font-semibold text-[#1a1d26]">
                {mode === 'forgot' ? $t('Cek emailmu.') : $t('Kata sandi diperbarui.')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#6b7186]">
                {mode === 'forgot'
                  ? $t('Jika email itu terdaftar, tautan reset sudah dikirim. Periksa juga folder spam. Tautan berlaku 30 menit.')
                  : $t('Kata sandimu berhasil diubah. Silakan masuk dengan kata sandi baru.')}
              </p>
              <button type="button" onClick={onBack} className={`${primaryCls} mt-8`}>
                {mode === 'forgot' ? $t('Kembali ke login') : $t('Masuk')}
              </button>
            </>
          ) : (
            <form onSubmit={submit}>
              <h2 className="text-3xl font-semibold text-[#1a1d26]">{c.title}</h2>
              <p className="mt-3 text-sm leading-relaxed text-[#6b7186]">{c.sub}</p>

              <div className="mt-8">
                {mode === 'forgot' ? (
                  <>
                    <label htmlFor="email" className={labelCls}>{$t('Email')}</label>
                    <input
                      id="email"
                      type="email"
                      className={inputCls}
                      placeholder="nama@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      required
                    />
                  </>
                ) : (
                  <>
                    <label htmlFor="password" className={labelCls}>{$t('Kata sandi baru')}</label>
                    <div className="relative">
                      <input
                        id="password"
                        type={showPw ? 'text' : 'password'}
                        className={`${inputCls} pr-12`}
                        placeholder={$t('Buat kata sandi baru')}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="new-password"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        aria-label={showPw ? $t('Sembunyikan kata sandi') : $t('Tampilkan kata sandi')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7186] hover:text-[#1a1d26]"
                      >
                        {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </>
                )}
              </div>

              {error && (
                <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
                  {error}
                </p>
              )}

              <button type="submit" disabled={loading} className={`${primaryCls} mt-5`}>
                {loading ? $t('Memproses...') : mode === 'forgot' ? $t('Kirim tautan reset') : $t('Simpan kata sandi')}
              </button>

              <p className="mt-6 text-center text-sm text-[#1a1d26]">
                <button type="button" onClick={onBack} className="font-medium text-[#5b3fe0] hover:underline">
                  {$t('Kembali ke login')}
                </button>
              </p>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
