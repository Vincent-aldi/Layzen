import { create } from 'zustand';
import { api } from '../api';
import type { Node } from './types';
import { $t } from '../i18n/index';

export interface LibraryComponent {
  id: number;
  name: string;
  type: string | null;
  description: string | null;
  structure: Node;
  status?: string;
}

interface State {
  items: LibraryComponent[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string;
  load: (admin: boolean) => Promise<void>;
}

export const useComponentLibrary = create<State>((set, get) => ({
  items: [],
  status: 'idle',
  error: '',

  load: async (admin) => {
    if (get().items.length === 0) set({ status: 'loading', error: '' });
    try {
      const res = await api<LibraryComponent[]>(admin ? '/admin/components' : '/components', { admin });
      const rows = Array.isArray(res) ? res : [];
      const items = admin ? rows.filter((c) => c.status === 'live') : rows;
      set({ items, status: 'ready', error: '' });
    } catch (e) {
      set({ status: 'error', error: e instanceof Error ? e.message : $t('Gagal memuat pustaka') });
    }
  },
}));

export function componentNode(c: LibraryComponent): Node {
  const s = c.structure;
  const bare = s.type === 'container' && !s.props && Object.keys(s.styles ?? {}).length === 0;
  if (bare && s.children?.length === 1) return s.children[0];
  return { ...s, name: c.name };
}
