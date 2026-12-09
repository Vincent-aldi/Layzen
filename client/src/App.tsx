import { useEffect, useState } from 'react';
import { useAuth } from './authStore';
import { usePrefs } from './prefsStore';
import { usePlatform } from './platformStore';
import { useDash } from './dashboard/dashStore';
import type { View } from './dashboard/dashStore';
import LandingPage from './pages/LandingPage';
import AuthPage from './pages/AuthPage';
import PasswordPage from './pages/PasswordPage';
import DashboardPage from './pages/DashboardPage';
import EditorPage from './pages/EditorPage';
import AdminPage from './pages/AdminPage';
import PublicPages from './pages/public/PublicPages';
import { leavePublicRoute, usePublicRoute } from './pages/public/usePublicRoute';

function readResetToken(): string | null {
  const m = window.location.hash.match(/^#reset=([A-Za-z0-9]+)$/);
  return m ? m[1] : null;
}

// Area admin dibuka lewat alamat /#admin
const isAdminHash = () =>
  window.location.hash === '#admin' || window.location.hash.startsWith('#admin/');

// Alamat halaman publik (#/dokumentasi, #/roadmap, #/support)
const PUBLIC_HASH = /^#\/[a-z-]+/;

function clearHash() {
  history.replaceState(null, '', window.location.pathname + window.location.search);
}

export default function App() {
  const token = useAuth((s) => s.token);
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const [auth, setAuth] = useState<'login' | 'register' | 'forgot' | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(readResetToken);
  const [projectId, setProjectId] = useState<number | null>(null);
  const [admin, setAdmin] = useState(isAdminHash);
  const [homeFor, setHomeFor] = useState<string | null>(() =>
    token && PUBLIC_HASH.test(window.location.hash) ? token : null,
  );
  const home = !!token && homeFor === token;
  const publicRoute = usePublicRoute();
  const loadPlatform = usePlatform((s) => s.load);
  const platformName = usePlatform((s) => s.platform.platformName);
  const loadPrefs = usePrefs((s) => s.load);
  const resetPrefs = usePrefs((s) => s.reset);

  useEffect(() => {
    const onHash = () => {
      setAdmin(isAdminHash());
      if (PUBLIC_HASH.test(window.location.hash)) setHomeFor(useAuth.getState().token);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Pengaturan platform dari admin (nama, simpan otomatis, minifikasi CSS, dll). Terbuka untuk semua pengunjung.
  useEffect(() => {
    void loadPlatform();
  }, [loadPlatform]);

  useEffect(() => {
    document.title = platformName;
  }, [platformName]);

  useEffect(() => {
  if (token) void loadPrefs();
  else resetPrefs();
  }, [token, loadPrefs, resetPrefs]);

  if (admin) return <AdminPage />;

  const accountUser = token && user ? user : null;

  const openDashboard = (view?: View) => {
    if (view) useDash.getState().setView(view);
    setProjectId(null);
    setHomeFor(null);
    if (publicRoute) leavePublicRoute();
    else clearHash();
    window.scrollTo({ top: 0 });
  };

  const openHome = () => {
    clearHash();
    setHomeFor(token);
    window.scrollTo({ top: 0 });
  };

  // Dokumentasi, Roadmap, dan Support bisa dibuka siapa saja, login ataupun belum
  if (publicRoute) {
    return (
      <PublicPages
        route={publicRoute}
        user={accountUser}
        onLogin={() => {
          leavePublicRoute();
          setAuth('login');
        }}
        onRegister={() => {
          leavePublicRoute();
          setAuth('register');
        }}
        onDashboard={() => openDashboard()}
        onSettings={() => openDashboard('settings')}
        onLogout={logout}
      />
    );
  }

  if (resetToken) {
    return (
      <PasswordPage
        mode="reset"
        token={resetToken}
        onBack={() => {
          clearHash();
          setResetToken(null);
          setAuth('login');
        }}
      />
    );
  }

  if (!token) {
    if (auth === 'forgot') {
      return <PasswordPage mode="forgot" onBack={() => setAuth('login')} />;
    }
    if (auth) {
      return (
        <AuthPage
          initialMode={auth}
          onBack={() => setAuth(null)}
          onForgot={() => setAuth('forgot')}
        />
      );
    }
    return (
      <LandingPage
        onLogin={() => setAuth('login')}
        onRegister={() => setAuth('register')}
      />
    );
  }

  if (home && projectId === null) {
    return (
      <LandingPage
        onLogin={() => openDashboard()}
        onRegister={() => openDashboard()}
        user={accountUser}
        onDashboard={() => openDashboard()}
        onSettings={() => openDashboard('settings')}
        onLogout={logout}
      />
    );
  }

  if (projectId === null) return <DashboardPage onOpen={setProjectId} onHome={openHome} />;

  return (
    <EditorPage
      key={projectId}
      projectId={projectId}
      onBack={() => setProjectId(null)}
    />
  );
}