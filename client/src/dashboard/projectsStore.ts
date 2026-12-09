import { create } from 'zustand';
import { api } from '../api';
import type { Node } from '../editor/types';
import { BLANK } from './blank';
import { $t } from '../i18n/index';

export interface ProjectItem {
  id: number;
  project_name: string;
  version_number: number;
  created_at: string;
  updated_at: string;
  category: string | null;
  size_bytes: number;
}

interface CreateOpts { name?: string; tree?: Node; templateId?: number }

interface ProjectsState {
  items: ProjectItem[];
  loaded: boolean;
  error: string;
  load: () => Promise<void>;
  create: (opts?: CreateOpts) => Promise<number>;
  rename: (id: number, name: string) => Promise<void>;
  trash: (id: number) => Promise<void>;
}

export const useProjects = create<ProjectsState>((set) => ({
  items: [],
  loaded: false,
  error: '',

  load: async () => {
    try {
      const items = await api<ProjectItem[]>('/projects');
      set({ items, loaded: true, error: '' });
    } catch (e) {
      set({ loaded: true, error: e instanceof Error ? e.message : $t('Gagal memuat proyek') });
    }
  },

  create: async ({ name, tree, templateId } = {}) => {
    const body: Record<string, unknown> = { project_name: name?.trim() || $t('Tanpa judul') };
    if (templateId) body.website_template_id = templateId;
    else body.component_tree = tree ?? BLANK;
    const p = await api<{ id: number }>('/projects', { method: 'POST', body });
    return p.id;
  },

  rename: async (id, name) => {
    await api('/projects/' + id, { method: 'PUT', body: { project_name: name } });
    set((s) => ({
      items: s.items.map((p) => (p.id === id ? { ...p, project_name: name, updated_at: new Date().toISOString() } : p)),
    }));
  },

  trash: async (id) => {
    await api('/projects/' + id, { method: 'DELETE' });
    set((s) => ({ items: s.items.filter((p) => p.id !== id) }));
  },
}));
