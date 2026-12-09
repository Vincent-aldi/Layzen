import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LayoutDashboard, LogOut, Settings } from 'lucide-react';
import { FOCUS } from './styles';
import { $t } from '../../i18n/index';

export interface AccountUser {
  username: string;
  email: string;
  avatarUrl?: string | null;
}

interface Props {
  user: AccountUser;
  onDashboard: () => void;
  onSettings: () => void;
  onLogout: () => void;
}

function Avatar({ user, size }: { user: AccountUser; size: number }) {
  const box = { width: size, height: size };
  if (user.avatarUrl) {
    return (
      <img
        src={user.avatarUrl}
        alt=""
        referrerPolicy="no-referrer"
        style={box}
        className="shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span
      style={box}
      className="flex shrink-0 items-center justify-center rounded-full bg-[#7b5cf5]/40 text-sm font-semibold uppercase text-[#d8ceff]"
    >
      {user.username.slice(0, 1) || '?'}
    </span>
  );
}

// Menu profil di navbar halaman utama untuk pengguna yang sudah login.
export default function AccountMenu({ user, onDashboard, onSettings, onLogout }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  const item =
    'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-white/5 ' + FOCUS;

  return (
    <div ref={root} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={$t('Menu akun')}
        className={`flex h-11 items-center gap-2.5 rounded-full border border-white/25 bg-white/5 py-1 pl-1 pr-3 text-sm font-semibold hover:bg-white/10 ${FOCUS}`}
      >
        <Avatar user={user} size={34} />
        <span className="hidden max-w-36 truncate sm:inline">{user.username}</span>
        <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-white/15 bg-[#141b33] p-2 shadow-2xl shadow-black/50"
        >
          <div className="flex items-center gap-3 px-3 py-3">
            <Avatar user={user} size={44} />
            <div className="min-w-0 leading-tight">
              <p className="m-0 truncate text-[15px] font-semibold">{user.username}</p>
              <p className="m-0 mt-1 truncate text-xs text-white/60">{user.email}</p>
            </div>
          </div>
          <div className="my-1 border-t border-white/10" />
          <button role="menuitem" onClick={pick(onDashboard)} className={item}>
            <LayoutDashboard size={18} className="shrink-0 text-[#a591ff]" />
            <span>
              <span className="block font-semibold">{$t('Dashboard')}</span>
              <span className="block text-xs text-white/55">{$t('Proyek, template, aset')}</span>
            </span>
          </button>
          <button role="menuitem" onClick={pick(onSettings)} className={item}>
            <Settings size={18} className="shrink-0 text-[#a591ff]" />
            <span>
              <span className="block font-semibold">{$t('Akun saya')}</span>
              <span className="block text-xs text-white/55">{$t('Profil, kata sandi, preferensi')}</span>
            </span>
          </button>
          <div className="my-1 border-t border-white/10" />
          <button role="menuitem" onClick={pick(onLogout)} className={item}>
            <LogOut size={18} className="shrink-0 text-red-300" />
            <span className="font-semibold">{$t('Keluar')}</span>
          </button>
        </div>
      )}
    </div>
  );
}
