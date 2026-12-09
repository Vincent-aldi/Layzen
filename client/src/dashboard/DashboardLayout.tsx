import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { CircleHelp, Ellipsis, Globe, House, Image as ImageIcon, LayoutGrid, LayoutTemplate, LogOut, Menu, Search, Trash2, X, Settings } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAuth } from "../authStore";
import { useDash } from "./dashStore";
import type { View } from "./dashStore";
import { FOCUS } from "./dashStyles";
import { $t } from '../i18n/index';
import HelpCenter from '../help/HelpCenter';
import { useHelp } from '../help/helpStore';

const NAV: { view: View; label: string; icon: LucideIcon }[] = [
  { view: "home", label: $t('Beranda'), icon: House },
  { view: "projects", label: $t('Semua proyek'), icon: LayoutGrid },
  { view: "templates", label: $t('Template'), icon: LayoutTemplate },
  { view: "assets", label: $t('Asset'), icon: ImageIcon },
  { view: "trash", label: $t('Sampah'), icon: Trash2 },
  { view: "settings", label: $t('Pengaturan'), icon: Settings },
];

function Avatar({ name, url }: { name: string; url?: string | null }) {
  if (url)
    return (
      <img
        src={url}
        alt=""
        referrerPolicy="no-referrer"
        className="h-9 w-9 rounded-full object-cover"
      />
    );
  return (
    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/30 text-sm font-semibold uppercase text-[#cbbdff]">
      {name.slice(0, 1) || "?"}
    </span>
  );
}

export default function DashboardLayout({ children, onHome }: { children: ReactNode; onHome: () => void }) {
  const { user, logout } = useAuth();
  const { view, setView, search, setSearch, toast } = useDash();
  const [drawer, setDrawer] = useState(false);
  const { openHelp, loadUnread, unread } = useHelp();
  useEffect(() => { void loadUnread(); }, [loadUnread]);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) =>
      !menuRef.current?.contains(e.target as HTMLElement) && setMenu(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  const go = (v: View) => {
    setView(v);
    setDrawer(false);
    window.scrollTo({ top: 0 });
  };

  const sidebar = (
    <aside className="flex h-full w-60 flex-col border-r border-edge bg-panel">
      <button
        onClick={onHome}
        title={$t('Ke halaman utama')}
        aria-label={$t('Layzen, ke halaman utama')}
        className={`flex h-16 w-full items-center gap-3 px-5 text-left ${FOCUS}`}
      >
        <img src="/logo_layzen.png" alt="" width={32} height={32} />
        <div className="leading-tight">
          <p className="text-[15px] font-semibold">{$t('Layzen')}</p>
        </div>
      </button>

      <div className="px-3 pb-3 pt-3">
        <label className="flex h-10 items-center gap-2 rounded-lg border border-edge bg-app px-3 text-sm focus-within:border-accent">
          <Search size={14} className="shrink-0 text-muted" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (view !== "projects") setView("projects");
            }}
            placeholder={$t('Cari proyek...')}
            aria-label={$t('Cari proyek')}
            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-ink outline-none placeholder:text-muted"
          />
        </label>
      </div>

      <p className="px-5 pb-2 pt-3 text-[11px] font-semibold tracking-wider text-muted">
        {$t('RUANG KERJA')}
      </p>
      <nav className="flex flex-col gap-1 px-3" aria-label={$t('Navigasi dasbor')}>
        {NAV.map((n) => {
          const active = view === n.view;
          return (
            <button
              key={n.view}
              onClick={() => go(n.view)}
              aria-current={active ? "page" : undefined}
              className={`flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition ${FOCUS} ${
                active
                  ? "bg-[#2a2150] text-white"
                  : "text-ink/75 hover:bg-white/5 hover:text-white"
              }`}
            >
              <n.icon size={17} className={active ? "text-[#b7a4ff]" : ""} />{" "}
              {n.label}
            </button>
          );
        })}
      </nav>
    </aside>
  );

  return (
    <div className="chrome min-h-screen bg-app text-ink">
      <div className="fixed inset-y-0 left-0 z-30 hidden lg:block">
        {sidebar}
      </div>

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setDrawer(false)}
          />
          <div className="relative h-full w-60">{sidebar}</div>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-edge bg-app/85 px-4 backdrop-blur-md sm:px-6">
          <button
            onClick={() => setDrawer(!drawer)}
            aria-label={$t('Menu')}
            className={`text-ink lg:hidden ${FOCUS}`}
          >
            {drawer ? <X size={22} /> : <Menu size={22} />}
          </button>
          <div className="flex-1" />

          <div className="flex items-center gap-3">
            <Avatar name={user?.username ?? ""} url={user?.avatarUrl} />
            <div className="hidden leading-tight sm:block">
              <p className="text-sm font-medium">{user?.username}</p>
              <p className="font-mono text-[11px] text-muted">{user?.email}</p>
            </div>
          </div>

          <div ref={menuRef} className="relative">
            <button
              onClick={() => setMenu(!menu)}
              aria-label={$t('Menu akun')}
              aria-haspopup="menu"
              aria-expanded={menu}
              className={`flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-white/5 hover:text-ink ${FOCUS}`}
            >
              <Ellipsis size={18} />
            </button>
            {menu && (
              <div
                role="menu"
                className="dash-pop absolute right-0 mt-1.5 w-44 rounded-lg border border-edge bg-raised p-1 shadow-xl"
              >
                <button
                  role="menuitem"
                  onClick={() => { setMenu(false); onHome(); }}
                  className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink hover:bg-white/5"
                >
                  <Globe size={15} /> {$t('Halaman utama')}
                </button>
                <button
                  role="menuitem"
                  onClick={() => { go("settings"); setMenu(false); }}
                  className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink hover:bg-white/5"
                >
                  <Settings size={15} /> {$t('Pengaturan')}
                </button>
                
                <button
                  role="menuitem"
                  onClick={logout}
                  className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-red-400 hover:bg-white/5"
                >
                  <LogOut size={15} /> {$t('Keluar')}
                </button>
              </div>
            )}
          </div>

          <button
            onClick={openHelp}
            aria-label={unread ? $t('Bantuan ({0} balasan baru)', unread) : $t('Bantuan')}
            aria-haspopup="dialog"
            className={`relative flex h-9 w-9 items-center justify-center rounded-lg border border-edge bg-raised text-muted hover:text-ink ${FOCUS}`}
          >
            <CircleHelp size={17} />
            {unread > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white">{unread}</span>}
          </button>
        </header>

        <main className="dash-light min-h-[calc(100vh-4rem)] bg-app text-ink">
          <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 sm:py-10">
            {children}
          </div>
        </main>
      </div>

      <HelpCenter variant="user" />

      {toast && (
        <div
          role="status"
          className="dash-pop fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-edge bg-raised px-4 py-2.5 text-sm shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}