import { useSyncExternalStore } from 'react';

export type PublicRoute = 'dokumentasi' | 'roadmap' | 'support';
const KNOWN = new Set<string>(['dokumentasi', 'roadmap', 'support']);

function read(): PublicRoute | null {
  const m = window.location.hash.match(/^#\/([a-z-]+)/);
  return m && KNOWN.has(m[1]) ? (m[1] as PublicRoute) : null;
}

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
}

// Halaman publik yang sedang dibuka (null = halaman utama atau aplikasi)
export function usePublicRoute(): PublicRoute | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

// Keluar dari halaman publik. history.pushState tidak memicu "hashchange", jadi dikirim manual.
export function leavePublicRoute() {
  history.pushState(null, '', window.location.pathname + window.location.search);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
