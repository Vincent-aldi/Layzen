import { useState } from 'react';
import type { SyntheticEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useGoogleLogin } from '@react-oauth/google';
import { useAuth } from '../authStore';
import { Logo } from '../components/landing/shared';
import { $t } from '../i18n/index';
import LanguageSwitch from '../i18n/LanguageSwitch';

interface Props {
  initialMode?: 'login' | 'register';
  onBack?: () => void;
  onForgot?: () => void;
}

type Mode = 'login' | 'register';

const COPY: Record<
  Mode,
  { headline: [string, string]; desc: string; title: string; sub: string }
> = {
  login: {
    headline: [$t('Kembali ke kanvas.'), 'Lanjutkan ide besarmu.'],
    desc: $t('Bangun website impianmu dengan cepat dan mudah. Dari layer hingga HTML/CSS, setiap detail tetap dalam kendalimu.'),
    title: $t('Masuk ke Layzen.'),
    sub: $t('Proyek dan ide terakhirmu sudah menunggu. Mari lanjutkan dari tempatmu berhenti.'),
  },
  register: {
    headline: ['Ide pertamamu.', 'Website berikutnya.'],
    desc: $t('Dari deskripsi singkat ke website nyata. Mulai dengan AI, atur setiap detail secara visual, dan miliki HTML/CSS-nya.'),
    title: $t('Mulai berkarya.'),
    sub: $t('Buat akun Layzen dan wujudkan website pertamamu. Mulai gratis, tanpa kartu kredit.'),
  },
};

const inputCls =
  'h-12 w-full rounded-lg border border-[#dfe2ea] bg-white px-4 text-sm text-[#1a1d26] outline-none placeholder:text-[#8a90a2] focus:border-[#7357ff] focus:ring-2 focus:ring-[#7357ff]/20';
const labelCls = 'mb-2 block text-xs font-semibold text-[#1a1d26]';
const linkCls = 'font-medium text-[#5b3fe0] hover:underline';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  );
}

export default function AuthPage({ initialMode = 'login', onBack, onForgot }: Props) {
  const { login, register, loginWithGoogle } = useAuth();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(false);
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const c = COPY[mode];
  const isLogin = mode === 'login';

  const switchMode = () => {
    setMode(isLogin ? 'register' : 'login');
    setError('');
    setShowPw(false);
  };

  const googleLogin = useGoogleLogin({
    flow: 'auth-code',
    onSuccess: async ({ code }) => {
      try {
        await loginWithGoogle(code);
      } catch (err) {
        setError(err instanceof Error ? err.message : $t('Login Google gagal. Coba lagi.'));
        setLoading(false);
      }
    },
    onError: () => {
      setError($t('Login Google gagal. Coba lagi.'));
      setLoading(false);
    },
    onNonOAuthError: () => setLoading(false),
  });

  const onGoogle = () => {
    setError('');
    setLoading(true);
    googleLogin();
  };

  const submit = async (e: SyntheticEvent) => {
    e.preventDefault();
    setError('');

    if (!isLogin) {
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        setError($t('Kata sandi minimal 8 karakter, dengan huruf dan angka.'));
        return;
      }
      if (!agree) {
        setError($t('Setujui Syarat & Ketentuan untuk melanjutkan.'));
        return;
      }
    }

    setLoading(true);
    try {
      if (isLogin) await login(email, password);
      else await register(name.trim(), email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : $t('Terjadi kesalahan'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chrome relative flex min-h-screen font-sans">
      {/* Panel kiri */}
      <aside className="hidden w-[46%] shrink-0 flex-col bg-[#151821] px-12 py-12 text-white md:flex">
        <button
          type="button"
          onClick={onBack}
          disabled={!onBack}
          className="flex w-fit items-center gap-3 text-xl font-semibold"
        >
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

        <div className="border-t border-white/10 pt-6 text-xs text-white/50">
          {$t('© 2026 Layzen')}
        </div>
        <LanguageSwitch tone="dark" className="mt-4 w-fit" />
      </aside>

      {/* Panel kanan */}
      <main className="flex flex-1 items-center justify-center bg-[#f3f4f8] px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-105">
          <button
            type="button"
            onClick={onBack}
            disabled={!onBack}
            className="mb-8 flex items-center gap-2 text-lg font-semibold text-[#1a1d26] md:hidden"
          >
            <Logo size={30} /> {$t('Layzen')}
          </button>

          <h2 className="text-3xl font-semibold text-[#1a1d26]">{c.title}</h2>
          <p className="mt-3 text-sm leading-relaxed text-[#6b7186]">{c.sub}</p>

          <div className="mt-8 space-y-5">
            {!isLogin && (
              <div>
                <label htmlFor="name" className={labelCls}>{$t('Nama lengkap')}</label>
                <input
                  id="name"
                  className={inputCls}
                  placeholder={$t('Namamu')}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  maxLength={50}
                  required
                />
              </div>
            )}

            <div>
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
            </div>

            <div>
              <label htmlFor="password" className={labelCls}>{$t('Kata sandi')}</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPw ? 'text' : 'password'}
                  className={`${inputCls} pr-12`}
                  placeholder={isLogin ? $t('Masukkan kata sandi') : $t('Buat kata sandi')}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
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
              {!isLogin && (
                <p className="mt-2 text-xs text-[#6b7186]">
                  {$t('Minimal 8 karakter, dengan huruf dan angka.')}
                </p>
              )}
            </div>
          </div>

          {isLogin ? (
            <div className="mt-4 flex items-center justify-between text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-[#6b7186]">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 accent-[#7357ff]"
                />
                {$t('Ingat saya')}
              </label>
              <button type="button" onClick={onForgot} className={linkCls}>
                {$t('Lupa kata sandi?')}
              </button>
            </div>
          ) : (
            <label className="mt-4 flex cursor-pointer items-start gap-2 text-xs text-[#6b7186]">
              <input
                type="checkbox"
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#7357ff]"
              />
              <span>
                {$t('Saya menyetujui')} <span className={linkCls}>{$t('Syarat & Ketentuan')}</span> serta{' '}
                <span className={linkCls}>{$t('Kebijakan Privasi Layzen')}</span>.
              </span>
            </label>
          )}

          {error && (
            <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-5 h-12 w-full rounded-lg bg-[#7357ff] text-sm font-semibold uppercase tracking-wide text-white hover:bg-[#6446f0] disabled:opacity-60"
          >
            {loading ? $t('Memproses...') : isLogin ? $t('Login') : $t('Daftar')}
          </button>

          <div className="my-5 flex items-center gap-3 text-xs text-[#8a90a2]">
            <span className="h-px flex-1 bg-[#dfe2ea]" />
            {$t('atau lanjutkan dengan')}
            <span className="h-px flex-1 bg-[#dfe2ea]" />
          </div>

          <button
            type="button"
            onClick={onGoogle}
            disabled={loading}
            className="flex h-12 w-full items-center justify-center gap-3 rounded-lg border border-[#dfe2ea] bg-white text-sm font-medium text-[#1a1d26] hover:bg-[#f8f9fc] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <GoogleIcon /> {$t('Lanjutkan dengan Google')}
          </button>

          <p className="mt-6 text-center text-sm text-[#1a1d26]">
            {isLogin ? $t('Belum punya akun? ') : $t('Sudah punya akun? ')}
            <button type="button" onClick={switchMode} className={linkCls}>
              {isLogin ? $t('Daftar sekarang') : $t('Masuk di sini')}
            </button>
          </p>

          {/* Pada layar kecil panel kiri disembunyikan, jadi menu bahasa ditaruh di bawah form */}
          <div className="mt-10 flex justify-center md:hidden">
            <LanguageSwitch />
          </div>
        </form>
      </main>
    </div>
  );
}