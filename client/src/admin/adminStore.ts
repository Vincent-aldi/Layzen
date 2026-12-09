import { create } from 'zustand';

export type AView = 'home' | 'users' | 'components' | 'templates' | 'trash' | 'activity' | 'support' | 'settings';

interface State {
  view: AView;
  search: string;
  toast: string | null;
  setView: (v: AView) => void;
  setSearch: (s: string) => void;
  notify: (m: string) => void;
}

let timer: ReturnType<typeof setTimeout> | undefined;

export const useAdminUi = create<State>((set) => ({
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