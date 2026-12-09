import { create } from 'zustand';
import { api } from './api';

export interface Prefs {
  autoSave: boolean;
  defaultDevice: 'desktop' | 'tablet' | 'mobile';
  defaultZoom: number;
  snap: boolean;
  projectView: 'grid' | 'list';
}

export const DEFAULT_PREFS: Prefs = {
  autoSave: true,
  defaultDevice: 'desktop',
  defaultZoom: 70,
  snap: true,
  projectView: 'grid',
};

interface PrefsState {
  prefs: Prefs;
  load: () => Promise<void>;
  save: (patch: Partial<Prefs>) => Promise<void>;
  reset: () => void;
}

export const usePrefs = create<PrefsState>((set, get) => ({
  prefs: DEFAULT_PREFS,

  load: async () => {
    try {
      const a = await api<{ preferences: Prefs }>('/account');
      set({ prefs: { ...DEFAULT_PREFS, ...a.preferences } });
    } catch {
      /* tetap memakai nilai bawaan */
    }
  },

  // Optimistis: tampilan langsung berubah, dikembalikan bila server menolak
  save: async (patch) => {
    const before = get().prefs;
    set({ prefs: { ...before, ...patch } });
    try {
      const r = await api<{ preferences: Prefs }>('/account/preferences', { method: 'PUT', body: patch });
      set({ prefs: { ...DEFAULT_PREFS, ...r.preferences } });
    } catch (e) {
      set({ prefs: before });
      throw e;
    }
  },

  reset: () => set({ prefs: DEFAULT_PREFS }),
}));