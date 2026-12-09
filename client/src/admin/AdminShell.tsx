import { useEffect, useRef, useState } from 'react';
import {
  Bell, CircleHelp, Clock3, Inbox, Ellipsis, ExternalLink, House, LayoutGrid, LayoutTemplate, LogOut, Menu, Search, Settings, UserRound, X, Trash2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAdminUi } from './adminStore';
import type { AView } from './adminStore';
import { adminInfo } from './adminApi';
import { FOCUS } from './adminStyles';
import { Avatar } from './ui';
import HomeView from './HomeView';
import UsersView from './UsersView';
import ComponentsView from './ComponentsView';
import TrashView from './TrashView';
import TemplatesView from './TemplatesView';
import ActivityView from './ActivityView';
import SettingsView from './SettingsView';
import SupportView from './SupportView';
import HelpCenter from '../help/HelpCenter';
import { useHelp } from '../help/helpStore';
import './admin.css';
import { $t } from '../i18n/index';
import LanguageSwitch from '../i18n/LanguageSwitch';

const NAV: { view: AView; label: string; icon: LucideIcon }[] = [
  { view: 'home', label: $t('Beranda'), icon: House },
  { view: 'users', label: $t('Manajemen Akun'), icon: UserRound },
  { view: 'components', label: $t('Manajemen Komponen'), icon: LayoutGrid },
  { view: 'templates', label: $t('Manajemen Template'), icon: LayoutTemplate },
  { view: 'trash', label: $t('Sampah'), icon: Trash2 },
  { view: 'activity', label: $t('Aktivitas Admin'), icon: Clock3 },
  { view: 'support', label: $t('Pesan Bantuan'), icon: Inbox },
  { view: 'settings', label: $t('Pengaturan'), icon: Settings },
];

const SEARCHABLE: AView[] = ['users', 'components', 'templates', 'activity', 'support'];

export default function AdminShell({ onEdit, onLogout }: { onEdit: (id: number) => void; onLogout: () => void }) {
  const { view, setView, search, setSearch, toast } = useAdminUi();
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const me = adminInfo();

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as HTMLElement) && setMenu(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menu]);

  const go = (v: AView) => { setView(v); setDrawer(false); window.scrollTo({ top: 0 }); };

  const sidebar = (
    <aside className="flex h-full w-60 flex-col border-r border-edge bg-panel text-ink">
      <div className="flex h-16 items-center gap-3 px-5">
        <img src="/logo_layzen.png" alt="" width={32} height={32} />
        <div className="leading-tight">
          <p className="text-[15px] font-semibold">{$t('Layzen')}</p>
        </div>
      </div>
      <div className="px-3 pb-3 pt-3">
        <label className="flex h-10 items-center gap-2 rounded-lg border border-edge bg-app px-3 text-sm focus-within:border-[#6366f1]">
          <Search size={14} className="shrink-0 text-muted" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); if (!SEARCHABLE.includes(view)) setView('users'); }}
            placeholder={$t('Cari akun, template...')}
            aria-label={$t('Cari')}
            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-ink outline-none placeholder:text-muted"
          />
        </label>
      </div>
      <p className="px-5 pb-2 pt-3 text-[11px] font-semibold tracking-wider text-muted">{$t('RUANG KERJA')}</p>
      <nav className="flex flex-col gap-1 px-3" aria-label={$t('Navigasi admin')}>
        {NAV.map((n) => {
          const active = view === n.view;
          return (
            <button key={n.view} onClick={() => go(n.view)} aria-current={active ? 'page' : undefined}
              className={`flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition ${FOCUS} ${active ? 'bg-[#2a2150] text-white' : 'text-ink/75 hover:bg-white/5 hover:text-white'}`}>
              <n.icon size={17} className={active ? 'text-[#b7a4ff]' : ''} /> {n.label}
            </button>
          );
        })}
      </nav>
    </aside>
  );

  return (
    <div className="chrome min-h-screen bg-[#f6f8fd] text-[#0f1a36]">
      <div className="fixed inset-y-0 left-0 z-30 hidden lg:block">{sidebar}</div>
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDrawer(false)} />
          <div className="relative h-full w-60">{sidebar}</div>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-edge bg-[#0d1017] px-4 text-ink sm:px-6">
          <button onClick={() => setDrawer(!drawer)} aria-label={$t('Menu')} className={`lg:hidden ${FOCUS}`}>{drawer ? <X size={22} /> : <Menu size={22} />}</button>
          <div className="flex-1" />
          <LanguageSwitch tone="dark" className="hidden sm:inline-flex" />
          <div className="flex items-center gap-3">
            <Avatar name={me.username} size={36} />
            <div className="hidden leading-tight sm:block">
              <p className="text-sm font-medium">{me.username}</p>
              <p className="font-mono text-[11px] text-muted">{me.email}</p>
            </div>
          </div>
          <div ref={menuRef} className="relative">
            <button onClick={() => setMenu(!menu)} aria-label={$t('Menu akun')} aria-haspopup="menu" aria-expanded={menu}
              className={`flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-white/5 hover:text-ink ${FOCUS}`}><Ellipsis size={18} /></button>
            {menu && (
              <div role="menu" className="dash-pop absolute right-0 mt-1.5 w-48 rounded-lg border border-edge bg-raised p-1 shadow-xl">
                <button role="menuitem" onClick={() => { window.location.hash = ''; }} className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm hover:bg-white/5">
                  <ExternalLink size={15} /> {$t('Ke situs')}
                </button>
                <button role="menuitem" onClick={onLogout} className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-red-400 hover:bg-white/5">
                  <LogOut size={15} /> {$t('Keluar')}
                </button>
              </div>
            )}
          </div>
          <button onClick={() => go('activity')} aria-label={$t('Lihat aktivitas terbaru')} title={$t('Aktivitas terbaru')}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border border-edge bg-raised text-muted hover:text-ink ${FOCUS}`}><Bell size={16} /></button>
          <button onClick={() => useHelp.getState().openHelp()} aria-haspopup="dialog" aria-label={$t('Bantuan')}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border border-edge bg-raised text-muted hover:text-ink ${FOCUS}`}><CircleHelp size={16} /></button>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 sm:py-10">
          {view === 'home' && <HomeView onEdit={onEdit} />}
          {view === 'users' && <UsersView />}
          {view === 'components' && <ComponentsView />}
          {view === 'trash' && <TrashView />}
          {view === 'templates' && <TemplatesView onEdit={onEdit} />}
          {view === 'activity' && <ActivityView />}
          {view === 'support' && <SupportView />}
          {view === 'settings' && <SettingsView />}
        </main>
      </div>

      <HelpCenter variant="admin" onOpenInbox={() => setView('support')} />

      {toast && (
        <div role="status" className="dash-pop fixed bottom-6 left-1/2 z-60 -translate-x-1/2 rounded-lg bg-[#0f1a36] px-4 py-2.5 text-sm text-white shadow-2xl">{toast}</div>
      )}
    </div>
  );
}