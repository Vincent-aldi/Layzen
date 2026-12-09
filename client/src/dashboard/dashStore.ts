import { create } from 'zustand';

export type View = 'home' | 'projects' | 'templates' | 'assets' | 'trash' | 'settings';

interface DashState {
  view: View;
  search: string;
  toast: string | null;
  setView: (v: View) => void;
  setSearch: (s: string) => void;
  notify: (msg: string) => void;
}

let timer: ReturnType<typeof setTimeout> | undefined;

export const useDash = create<DashState>((set) => ({
  view: 'home',
  search: '',
  toast: null,
  setView: (view) => set({ view }),
  setSearch: (search) => set({ search }),
  notify: (toast) => {
    set({ toast });
    clearTimeout(timer);
    timer = setTimeout(() => set({ toast: null }), 3200);
  },
}));
