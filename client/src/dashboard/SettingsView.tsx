import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Check, HardDrive, KeyRound, Lock, Mail, Pencil, ShieldCheck, SlidersHorizontal, Trash2, Upload, UserRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../authStore';
import { usePrefs } from '../prefsStore';
import { usePlatform } from '../platformStore';
import type { Prefs } from '../prefsStore';
import { useDash } from './dashStore';
import { formatBytes } from './format';
import { Dialog, PageHeader } from './ui';
import { FOCUS, GHOST_BTN, PRIMARY_BTN } from './dashStyles';
import { $t } from '../i18n/index';
import LanguageSwitch from '../i18n/LanguageSwitch';

interface Account {
  id: number;
  username: string;
  email: string;
  avatarUrl: string | null;
  hasPassword: boolean;
  hasGoogle: boolean;
  createdAt: string;
}

type Tab = 'profile' | 'security' | 'editor' | 'storage';

const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: 'profile', label: $t('Profil & Akun'), icon: UserRound },
  { id: 'security', label: $t('Keamanan'), icon: ShieldCheck },
  { id: 'editor', label: $t('Preferensi Editor'), icon: SlidersHorizontal },
  { id: 'storage', label: $t('Penyimpanan & Data'), icon: HardDrive },
];

const INPUT =
  'h-11 w-full rounded-xl border border-transparent bg-raised/60 px-3.5 text-sm text-ink outline-none transition placeholder:text-muted focus:border-accent focus:bg-panel';
const LABEL = 'text-sm font-semibold';
const HINT = 'text-xs text-ink/65';

const errMsg = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

/* Foto profil */

const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const AVATAR_RAW_MAX = 10 * 1024 * 1024;
const AVATAR_SIDE = 512;

async function toAvatarBlob(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(() => {
    throw new Error($t('Gambar tidak bisa dibaca. Coba berkas lain.'));
  });
  try {
    const side = Math.min(bmp.width, bmp.height);
    const size = Math.min(AVATAR_SIDE, side);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error($t('Browser tidak mendukung pemrosesan gambar.'));
    ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.9));
    if (!blob) throw new Error($t('Gagal memproses gambar.'));
    return blob;
  } finally {
    bmp.close();
  }
}

const blobToBase64 = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(new Error($t('Gagal membaca berkas.')));
    r.readAsDataURL(b);
  });

function Card({ children }: { children: ReactNode }) {
  return (
    <section className="mb-6 rounded-2xl border border-edge bg-panel p-6 shadow-[0_1px_2px_rgba(15,26,54,0.05)] sm:p-8">
      {children}
    </section>
  );
}

function Heading({ title, desc }: { title: string; desc?: string }) {
  return (
    <div>
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {desc && <p className="mt-1 text-sm text-ink/70">{desc}</p>}
    </div>
  );
}

function Pill({ tone, dot, children }: { tone: 'green' | 'gray'; dot?: boolean; children: ReactNode }) {
  const cls = tone === 'green' ? 'bg-emerald-100 text-emerald-800' : 'bg-raised text-ink/70';
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />}
      {children}
    </span>
  );
}

function Row({ title, desc, children }: { title: string; desc: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-edge py-5 first:border-t-0 first:pt-0 last:pb-0">
      <div className="min-w-0 max-w-md">
        <p className="text-sm font-semibold">{title}</p>
        <p className={`mt-1 ${HINT}`}>{desc}</p>
      </div>
      {children}
    </div>
  );
}

function Switch({ checked, onChange, label, disabled = false }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS} ${checked ? 'bg-accent' : 'bg-ink/20'}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-5.5' : 'left-0.5'}`} />
    </button>
  );
}

function Avatar({ name, url }: { name: string; url: string | null }) {
  if (url) {
    return <img src={url} alt="" referrerPolicy="no-referrer" className="h-20 w-20 shrink-0 rounded-full object-cover ring-4 ring-panel" />;
  }
  return (
    <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-accent/15 text-3xl font-semibold uppercase text-accent ring-4 ring-panel">
      {name.slice(0, 1) || '?'}
    </span>
  );
}

function MethodCard({
  icon, title, status, sub, action,
}: {
  icon: ReactNode;
  title: string;
  status: { label: string; tone: 'green' | 'gray' };
  sub: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-raised/50 p-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-panel shadow-sm">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold">{title}</p>
          <Pill tone={status.tone}>{status.label}</Pill>
        </div>
        <p className="mt-0.5 truncate text-xs text-ink/70">{sub}</p>
      </div>
      {action}
    </div>
  );
}

/* Tab: Profil & Akun */

function ProfileTab({
  acc, username, setUsername, onSubmit, goSecurity, avatarBusy, onPickAvatar, onRemoveAvatar,
}: {
  acc: Account;
  username: string;
  setUsername: (v: string) => void;
  onSubmit: () => void;
  goSecurity: () => void;
  avatarBusy: boolean;
  onPickAvatar: (f: File) => void;
  onRemoveAvatar: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Heading title={$t('Identitas Profil Pengguna')} desc={$t('Informasi akun Anda yang tampil di header dan ruang kerja.')} />
        <Pill tone="green" dot>{acc.hasGoogle ? $t('Masuk dengan Google') : $t('Masuk dengan Email')}</Pill>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-5 rounded-2xl bg-raised/50 p-5">
        <div className="relative shrink-0">
          <Avatar name={acc.username} url={acc.avatarUrl} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={avatarBusy}
            aria-label={$t('Ganti foto profil')}
            className={`absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white ring-2 ring-panel transition hover:bg-[#4338ca] disabled:opacity-50 ${FOCUS}`}
          >
            <Pencil size={13} />
          </button>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} disabled={avatarBusy} className={PRIMARY_BTN}>
              <Upload size={16} /> {avatarBusy ? $t('Memproses...') : acc.avatarUrl ? $t('Ganti Foto') : $t('Unggah Foto Baru')}
            </button>
            {acc.avatarUrl && (
              <button type="button" onClick={onRemoveAvatar} disabled={avatarBusy} className={GHOST_BTN}>
                <Trash2 size={15} /> {$t('Hapus Foto')}
              </button>
            )}
          </div>
          <p className={`mt-3 ${HINT}`}>
            {$t('Format didukung: JPG, PNG, atau WebP (maks 10 MB). Foto dipangkas persegi dan diperkecil otomatis.')}
          </p>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-label={$t('Pilih foto profil')}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) onPickAvatar(f);
          }}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="mt-6 grid gap-6">
        <div className="grid gap-2">
          <label htmlFor="set-username" className={LABEL}>{$t('Nama Pengguna (Username)')}</label>
          <input
            id="set-username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            maxLength={50}
            required
            className={INPUT}
          />
          <p className={HINT}>{$t('Maksimal 50 karakter: huruf, angka, spasi, dan . _ \' - saja.')}</p>
        </div>

        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="set-email" className={LABEL}>{$t('Alamat Email Utama')}</label>
            <Pill tone="gray"><Lock size={12} /> Read-only</Pill>
          </div>
          <div className="relative">
            <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              id="set-email"
              value={acc.email}
              readOnly
              className={`${INPUT} cursor-default pl-10 ${acc.hasGoogle ? 'pr-32' : ''}`}
            />
            {acc.hasGoogle && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2">
                <Pill tone="green">{$t('Terverifikasi')}</Pill>
              </span>
            )}
          </div>
          <p className={HINT}>{$t('Mengubah alamat email memerlukan verifikasi dan belum tersedia saat ini.')}</p>
        </div>
      </form>

      <div className="mt-8">
        <h3 className="text-sm font-semibold">{$t('Metode Autentikasi Terhubung')}</h3>
        <p className={`mt-1 ${HINT}`}>{$t('Cara Anda masuk ke Layzen.')}</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <MethodCard
            icon={<span className="text-base font-bold text-accent">G</span>}
            title={$t('Google SSO')}
            status={acc.hasGoogle ? { label: $t('Terhubung'), tone: 'green' } : { label: $t('Belum Terhubung'), tone: 'gray' }}
            sub={acc.hasGoogle ? acc.email : $t('Akun ini masuk dengan email dan kata sandi.')}
          />
          <MethodCard
            icon={<KeyRound size={18} className="text-accent" />}
            title={$t('Kata Sandi Standar')}
            status={acc.hasPassword ? { label: $t('Aktif'), tone: 'green' } : { label: $t('Belum Diatur'), tone: 'gray' }}
            sub={acc.hasPassword ? $t('Masuk dengan email dan kata sandi.') : $t('Hanya bisa masuk lewat Google.')}
            action={
              <button
                type="button"
                onClick={goSecurity}
                className={`shrink-0 rounded-lg bg-raised px-3 py-1.5 text-sm font-medium text-accent transition hover:bg-accent hover:text-white ${FOCUS}`}
              >
                {acc.hasPassword ? $t('Ganti Sandi') : $t('Atur Sandi')}
              </button>
            }
          />
        </div>
      </div>
    </Card>
  );
}

/* Tab: Keamanan */

function PasswordForm({ hasPassword, onDone }: { hasPassword: boolean; onDone: () => void }) {
  const notify = useDash((s) => s.notify);
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    if (next !== again) return setErr($t('Konfirmasi kata sandi tidak cocok.'));
    setBusy(true);
    try {
      await api('/account/password', { method: 'POST', body: { currentPassword: cur, newPassword: next } });
      setCur(''); setNext(''); setAgain('');
      notify(hasPassword ? $t('Kata sandi diubah') : $t('Kata sandi dibuat'));
      onDone();
    } catch (e2) {
      setErr(errMsg(e2, $t('Gagal menyimpan kata sandi')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <Heading
        title={hasPassword ? $t('Ganti Kata Sandi') : $t('Buat Kata Sandi')}
        desc={
          hasPassword
            ? $t('Gunakan kata sandi yang kuat dan belum dipakai di tempat lain.')
            : $t('Akun ini masuk lewat Google. Buat kata sandi agar Anda juga bisa masuk dengan email.')
        }
      />
      <form onSubmit={submit} className="mt-6 grid gap-5 sm:max-w-md">
        {hasPassword && (
          <div className="grid gap-2">
            <label htmlFor="pw-cur" className={LABEL}>{$t('Kata sandi saat ini')}</label>
            <input id="pw-cur" type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" required className={INPUT} />
          </div>
        )}
        <div className="grid gap-2">
          <label htmlFor="pw-new" className={LABEL}>{$t('Kata sandi baru')}</label>
          <input id="pw-new" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" required className={INPUT} />
          <p className={HINT}>{$t('Minimal 8 karakter, dengan huruf dan angka.')}</p>
        </div>
        <div className="grid gap-2">
          <label htmlFor="pw-again" className={LABEL}>{$t('Ulangi kata sandi baru')}</label>
          <input id="pw-again" type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required className={INPUT} />
        </div>
        {err && <p role="alert" className="rounded-xl bg-red-100 px-3.5 py-2.5 text-sm text-red-700">{err}</p>}
        <div>
          <button type="submit" disabled={busy || !next || !again || (hasPassword && !cur)} className={PRIMARY_BTN}>
            {busy ? $t('Menyimpan...') : hasPassword ? $t('Ganti Kata Sandi') : $t('Buat Kata Sandi')}
          </button>
        </div>
      </form>
    </Card>
  );
}

function DeleteDialog({ acc, onClose }: { acc: Account; onClose: () => void }) {
  const logout = useAuth((s) => s.logout);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ready = email.trim().toLowerCase() === acc.email.toLowerCase() && (!acc.hasPassword || password.length > 0);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await api('/account', { method: 'DELETE', body: { confirmEmail: email, password } });
      logout();
    } catch (e2) {
      setErr(errMsg(e2, $t('Gagal menghapus akun')));
      setBusy(false);
    }
  };

  return (
    <Dialog title={$t('Hapus akun permanen?')} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <p className="text-sm text-ink/80">
          {$t('Semua proyek, aset, dan font Anda akan dihapus permanen dan')} <strong>{$t('tidak bisa dipulihkan')}</strong>.
        </p>
        <div className="grid gap-2">
          <label htmlFor="del-email" className={LABEL}>{$t('Ketik email Anda (')}{acc.email}{$t(') untuk konfirmasi')}</label>
          <input id="del-email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" className={INPUT} />
        </div>
        {acc.hasPassword && (
          <div className="grid gap-2">
            <label htmlFor="del-pw" className={LABEL}>{$t('Kata sandi')}</label>
            <input id="del-pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className={INPUT} />
          </div>
        )}
        {err && <p role="alert" className="rounded-xl bg-red-100 px-3.5 py-2.5 text-sm text-red-700">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className={GHOST_BTN}>{$t('Batal')}</button>
          <button
            type="submit"
            disabled={!ready || busy}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-red-600 px-4 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? $t('Menghapus...') : $t('Hapus akun saya')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function SecurityTab({ acc, onChanged }: { acc: Account; onChanged: () => void }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <>
      <PasswordForm hasPassword={acc.hasPassword} onDone={onChanged} />
      <section className="mb-6 rounded-2xl border border-red-300 bg-panel p-6 sm:p-8">
        <h2 className="text-xl font-semibold tracking-tight text-red-600">{$t('Hapus Akun')}</h2>
        <p className="mt-1 text-sm text-ink/70">{$t('Menghapus akun beserta seluruh proyek, aset, dan font Anda secara permanen.')}</p>
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className={`mt-5 ${GHOST_BTN} border-red-300 text-red-600 hover:border-red-400 hover:bg-red-50 ${FOCUS}`}
        >
          {$t('Hapus akun saya')}
        </button>
      </section>
      {confirmDelete && <DeleteDialog acc={acc} onClose={() => setConfirmDelete(false)} />}
    </>
  );
}

/* Tab: Preferensi Editor */

function EditorTab() {
  const notify = useDash((s) => s.notify);
  const { prefs, save } = usePrefs();
  const platformAutoSave = usePlatform((s) => s.platform.autoSave);

  const set = async (patch: Partial<Prefs>) => {
    try {
      await save(patch);
      notify($t('Preferensi disimpan'));
    } catch (err) {
      notify(errMsg(err, $t('Gagal menyimpan preferensi')));
    }
  };

  return (
    <Card>
      <Heading title={$t('Preferensi Editor')} desc={$t('Berlaku setiap kali Anda membuka proyek. Perubahan tersimpan otomatis.')} />
      <div className="mt-6">
        <Row
          title={$t('Simpan otomatis')}
          desc={platformAutoSave
            ? $t('Simpan perubahan satu detik setelah Anda berhenti mengedit. Jika dimatikan, simpan dengan tombol Simpan atau Ctrl+S.')
            : $t('Dimatikan oleh administrator untuk semua pengguna. Simpan perubahan dengan tombol Simpan atau Ctrl+S.')}
        >
          <Switch checked={prefs.autoSave && platformAutoSave} disabled={!platformAutoSave} onChange={(v) => void set({ autoSave: v })} label={$t('Simpan otomatis')} />
        </Row>
        <Row title={$t('Perangkat awal')} desc={$t('Ukuran kanvas saat proyek dibuka.')}>
          <select
            value={prefs.defaultDevice}
            onChange={(e) => void set({ defaultDevice: e.target.value as Prefs['defaultDevice'] })}
            aria-label={$t('Perangkat awal')}
            className={`${INPUT} w-44`}
          >
            <option value="desktop">{$t('Desktop')}</option>
            <option value="tablet">{$t('Tablet')}</option>
            <option value="mobile">{$t('Mobile')}</option>
          </select>
        </Row>
        <Row title={$t('Zoom awal')} desc={$t('Skala tampilan kanvas saat proyek dibuka.')}>
          <select
            value={prefs.defaultZoom}
            onChange={(e) => void set({ defaultZoom: Number(e.target.value) })}
            aria-label={$t('Zoom awal')}
            className={`${INPUT} w-44`}
          >
            {[50, 70, 100, 120].map((z) => <option key={z} value={z}>{z}%</option>)}
          </select>
        </Row>
        <Row title={$t('Snap dan garis bantu')} desc={$t('Elemen menempel ke elemen lain saat digeser bebas di kanvas.')}>
          <Switch checked={prefs.snap} onChange={(v) => void set({ snap: v })} label={$t('Snap dan garis bantu')} />
        </Row>
        <Row title={$t('Bahasa')} desc={$t('Bahasa tampilan Layzen di browser ini. Halaman dimuat ulang saat bahasa diganti.')}>
          <LanguageSwitch />
        </Row>
        <Row title={$t('Tampilan daftar proyek')} desc={$t('Cara proyek ditampilkan di halaman Semua proyek.')}>
          <select
            value={prefs.projectView}
            onChange={(e) => void set({ projectView: e.target.value as Prefs['projectView'] })}
            aria-label={$t('Tampilan daftar proyek')}
            className={`${INPUT} w-44`}
          >
            <option value="grid">{$t('Kartu')}</option>
            <option value="list">{$t('Daftar')}</option>
          </select>
        </Row>
      </div>
    </Card>
  );
}

/* Tab: Penyimpanan & Data */

function StorageTab() {
  const [s, setS] = useState<{ used: number; quota: number } | null>(null);

  useEffect(() => {
    let alive = true;
    api<{ used: number; quota: number }>('/my-assets')
      .then((r) => alive && setS({ used: r.used, quota: r.quota }))
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const pct = s ? Math.min(100, Math.round((s.used / s.quota) * 100)) : 0;

  return (
    <Card>
      <Heading title={$t('Penyimpanan & Data')} desc={$t('Kapasitas untuk aset yang Anda unggah.')} />
      <div className="mt-6 rounded-2xl bg-raised/50 p-5">
        {s ? (
          <>
            <div className="mb-2.5 flex items-baseline justify-between gap-3 text-sm">
              <span className="font-semibold">{formatBytes(s.used)} <span className="font-normal text-ink/70">dari {formatBytes(s.quota)} terpakai</span></span>
              <span className="text-ink/70">{pct}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-panel" role="progressbar" aria-label={$t('Pemakaian penyimpanan')} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className={`h-full rounded-full ${pct >= 90 ? 'bg-red-500' : 'bg-accent'}`} style={{ width: `${pct}%` }} />
            </div>
          </>
        ) : (
          <p className="text-sm text-ink/70">{$t('Memuat...')}</p>
        )}
      </div>
      <p className={`mt-4 ${HINT}`}>{$t('Proyek di Sampah dihapus permanen setelah 30 hari.')}</p>
    </Card>
  );
}

/* Halaman */

export default function SettingsView() {
  const notify = useDash((s) => s.notify);
  const updateUser = useAuth((s) => s.updateUser);
  const [tab, setTab] = useState<Tab>('profile');
  const [acc, setAcc] = useState<Account | null>(null);
  const [error, setError] = useState('');
  const [username, setUsername] = useState('');
  const [saving, setSaving] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);

  const load = useCallback(
    () =>
      api<Account>('/account')
        .then((a) => {
          setAcc(a);
          setUsername((u) => u || a.username);
          setError('');
        })
        .catch((e: Error) => setError(e.message)),
    [],
  );
  useEffect(() => { void load(); }, [load]);

  const dirty = !!acc && username.trim() !== acc.username;

  const saveProfile = async () => {
    if (!acc || !dirty || !username.trim()) return;
    setSaving(true);
    try {
      const a = await api<Account>('/account/profile', { method: 'PATCH', body: { username } });
      setAcc(a);
      setUsername(a.username);
      updateUser({ username: a.username });
      notify($t('Profil diperbarui'));
    } catch (err) {
      notify(errMsg(err, $t('Gagal menyimpan profil')));
    } finally {
      setSaving(false);
    }
  };

  const pickAvatar = async (file: File) => {
    if (!AVATAR_TYPES.includes(file.type)) return notify($t('Format foto harus JPG, PNG, atau WebP.'));
    if (file.size > AVATAR_RAW_MAX) return notify($t('Ukuran foto maksimal 10 MB.'));
    setAvatarBusy(true);
    try {
      const blob = await toAvatarBlob(file);
      const a = await api<Account>('/account/avatar', {
        method: 'PUT',
        body: { data: await blobToBase64(blob) },
      });
      setAcc(a);
      updateUser({ avatarUrl: a.avatarUrl });
      notify($t('Foto profil diperbarui'));
    } catch (err) {
      notify(errMsg(err, $t('Gagal mengunggah foto')));
    } finally {
      setAvatarBusy(false);
    }
  };

  const removeAvatar = async () => {
    setAvatarBusy(true);
    try {
      const a = await api<Account>('/account/avatar', { method: 'DELETE' });
      setAcc(a);
      updateUser({ avatarUrl: a.avatarUrl });
      notify($t('Foto profil dihapus'));
    } catch (err) {
      notify(errMsg(err, $t('Gagal menghapus foto')));
    } finally {
      setAvatarBusy(false);
    }
  };

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={$t('Pengaturan Akun & Preferensi')}
        desc={$t('Kelola profil, keamanan, preferensi editor, dan penyimpanan akun Anda.')}
        right={
          tab === 'profile' && acc ? (
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setUsername(acc.username)} disabled={!dirty || saving} className={GHOST_BTN}>
                {$t('Batal')}
              </button>
              <button type="button" onClick={() => void saveProfile()} disabled={!dirty || saving || !username.trim()} className={PRIMARY_BTN}>
                <Check size={16} /> {saving ? $t('Menyimpan...') : $t('Simpan Perubahan')}
              </button>
            </div>
          ) : undefined
        }
      />

      <div role="tablist" aria-label={$t('Bagian pengaturan')} className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => {
          const on = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={on}
              aria-controls={`panel-${t.id}`}
              onClick={() => setTab(t.id)}
              className={`inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium transition ${FOCUS} ${
                on ? 'bg-accent text-white shadow-sm' : 'bg-panel text-ink/80 shadow-sm hover:bg-raised'
              }`}
            >
              <t.icon size={16} /> {t.label}
            </button>
          );
        })}
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl bg-red-100 px-3.5 py-2.5 text-sm text-red-700">{error}</p>}
      {!acc && !error && <p className="text-sm text-ink/70">{$t('Memuat...')}</p>}

      {acc && (
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === 'profile' && (
            <ProfileTab
              acc={acc}
              username={username}
              setUsername={setUsername}
              onSubmit={() => void saveProfile()}
              goSecurity={() => setTab('security')}
              avatarBusy={avatarBusy}
              onPickAvatar={(f) => void pickAvatar(f)}
              onRemoveAvatar={() => void removeAvatar()}
            />
          )}
          {tab === 'security' && <SecurityTab acc={acc} onChanged={() => void load()} />}
          {tab === 'editor' && <EditorTab />}
          {tab === 'storage' && <StorageTab />}
        </div>
      )}
    </div>
  );
}