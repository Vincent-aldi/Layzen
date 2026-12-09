import { useEffect } from 'react';
import type { ReactNode } from 'react';
import Navbar from '../../components/landing/Navbar';
import Footer from '../../components/landing/Footer';
import type { AccountUser } from '../../components/landing/AccountMenu';
import '../../components/landing/landing.css';

interface Props {
  title: string; // judul tab browser
  user?: AccountUser | null;
  onLogin: () => void;
  onRegister: () => void;
  onDashboard: () => void;
  onSettings?: () => void;
  onLogout?: () => void;
  children: ReactNode;
}

// Kerangka halaman publik: navbar dan footer yang sama dengan halaman utama.
export default function PublicLayout({ title, user, onLogin, onRegister, onDashboard, onSettings, onLogout, children }: Props) {
  useEffect(() => {
    const prev = document.title;
    document.title = `${title} | Layzen`;
    window.scrollTo(0, 0);
    return () => {
      document.title = prev;
    };
  }, [title]);

  return (
    <div className="chrome landing min-h-screen bg-[#0a0d17] text-white">
      <Navbar
        simple
        onLogin={onLogin}
        onRegister={onRegister}
        user={user}
        onDashboard={onDashboard}
        onSettings={onSettings}
        onLogout={onLogout}
      />
      <main>{children}</main>
      <Footer />
    </div>
  );
}

export function PageHeader({ eyebrow, title, desc }: { eyebrow: string; title: string; desc: string }) {
  return (
    <header className="lz-rise mx-auto max-w-7xl px-5 pb-10 pt-12 sm:px-8">
      <p className="mb-2 text-base font-medium text-[#8e73ff]">{eyebrow}</p>
      <h1 className="m-0 max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">{title}</h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/75">{desc}</p>
    </header>
  );
}