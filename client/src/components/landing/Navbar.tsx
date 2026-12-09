import { useRef } from 'react';
import { Logo } from './shared';
import { ACCENT, FOCUS } from './styles';
import { useActiveSection, useScrollFx } from './useLandingFx';
import AccountMenu from './AccountMenu';
import type { AccountUser } from './AccountMenu';
import { $t } from '../../i18n/index';
import LanguageSwitch from '../../i18n/LanguageSwitch';

interface Props {
  onLogin: () => void;
  onRegister: () => void;
  simple?: boolean;
  user?: AccountUser | null;
  onDashboard?: () => void;
  onSettings?: () => void;
  onLogout?: () => void;
}

const LINKS = [
  { id: 'beranda', label: $t('Beranda') },
  { id: 'fitur', label: $t('Fitur') },
  { id: 'templates', label: $t('Templates') },
  { id: 'faq', label: $t('FAQ') },
  { id: 'tentang', label: $t('Tentang') },
];

export default function Navbar({ onLogin, onRegister, simple, user, onDashboard, onSettings, onLogout }: Props) {
  const bar = useRef<HTMLDivElement>(null);
  useScrollFx(bar);
  const spy = useActiveSection(LINKS.map((l) => l.id));
  const active = simple ? '' : spy;

  return (
    <div ref={bar} className="lz-nav lz-drop sticky top-0 z-50">
      <header className="mx-auto flex max-w-7xl items-center gap-4 px-5 py-4 sm:px-8">
        <a href="#beranda" className="lz-logo flex items-center gap-3 text-2xl font-semibold">
          <Logo /> {$t('Layzen')}
        </a>
        <nav className="ml-8 hidden gap-7 text-base md:flex" aria-label={$t('Menu utama')}>
          {LINKS.map((l) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              aria-current={active === l.id ? 'location' : undefined}
              className="lz-link pb-1 hover:text-[#a591ff]"
            >
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex-1" />
        <LanguageSwitch tone="dark" />
        {user ? (
          <AccountMenu
            user={user}
            onDashboard={() => onDashboard?.()}
            onSettings={() => (onSettings ?? onDashboard)?.()}
            onLogout={() => onLogout?.()}
          />
        ) : (
          <>
            <button
              onClick={onLogin}
              className={`lz-lift h-11 rounded-lg border border-white/80 px-6 text-sm font-medium hover:bg-white/10 ${FOCUS}`}
            >
              {$t('Masuk')}
            </button>
            <button
              onClick={onRegister}
              className={`lz-btn h-11 rounded-lg px-6 text-sm font-medium ${ACCENT} ${FOCUS}`}
            >
              {$t('Register')}
            </button>
          </>
        )}
      </header>
      <div aria-hidden className="lz-progress" />
    </div>
  );
}