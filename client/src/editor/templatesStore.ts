import { create } from 'zustand';
import { api } from '../api';
import type { TemplateItem } from './templateTypes';
import { $t } from '../i18n/index';

interface TemplatesState {
  items: TemplateItem[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string;
  load: (force?: boolean) => Promise<void>;
}

export const useTemplates = create<TemplatesState>((set, get) => ({
  items: [],
  status: 'idle',
  error: '',

  load: async (force = false) => {
    const { status } = get();
    if (!force && (status === 'loading' || status === 'ready')) return;
    set({ status: 'loading', error: '' });
    try {
      const items = await api<TemplateItem[]>('/templates');
      set({ items, status: 'ready' });
    } catch (e) {
      set({ status: 'error', error: e instanceof Error ? e.message : $t('Gagal memuat template') });
    }
  },
}));
