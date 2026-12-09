import { useEffect, useState } from 'react';
import { Plus, LogOut } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../authStore';
import type { Node } from '../editor/types';
import { $t, LOCALE } from '../i18n/index';

interface ProjectItem {
  id: number;
  project_name: string;
  updated_at: string;
}

const BLANK: Node = {
  id: 'root',
  type: 'container',
  name: 'Halaman',
  styles: { padding: '24px', minHeight: '400px' },
  children: [],
};

export default function ProjectsPage({ onOpen }: { onOpen: (id: number) => void }) {
  const { user, logout } = useAuth();
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api<ProjectItem[]>('/projects')
      .then(setProjects)
      .catch((e: Error) => setError(e.message));
  }, []);

  const create = async () => {
    try {
      const p = await api<{ id: number }>('/projects', {
        method: 'POST',
        body: { project_name: name || $t('Tanpa judul'), component_tree: BLANK },
      });
      onOpen(p.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : $t('Gagal membuat project'));
    }
  };

  const remove = async (id: number) => {
    if (!confirm($t('Hapus project ini?'))) return;
    try {
      await api('/projects/' + id, { method: 'DELETE' });
      setProjects((list) => list.filter((p) => p.id !== id));
    } catch (e) {
      setError(e instanceof Error ? e.message : $t('Gagal menghapus'));
    }
  };

  return (
    <div className="chrome min-h-screen bg-[#0a0d17] text-white">
      <div className="mx-auto max-w-2xl px-5 py-10">
        <div className="mb-8 flex items-center justify-between">
          <h1 className="text-2xl font-semibold">
            {$t('Project')} {user ? `milik ${user.username}` : ''}
          </h1>
          <button
            onClick={logout}
            className="flex h-9 items-center gap-2 rounded-lg border border-white/30 px-3 text-sm hover:bg-white/10"
          >
            <LogOut size={14} /> {$t('Keluar')}
          </button>
        </div>

        <div className="mb-8 flex gap-2">
          <input
            placeholder={$t('Nama project baru')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && create()}
            className="h-11 flex-1 rounded-lg border border-[#2b2f55] bg-[#10132a] px-3 text-sm outline-none placeholder:text-white/40 focus:border-[#7b5cf5]"
          />
          <button
            onClick={create}
            className="flex h-11 items-center gap-2 rounded-lg bg-[#7b5cf5] px-4 text-sm font-medium hover:bg-[#6d4df2]"
          >
            <Plus size={16} /> {$t('Buat project')}
          </button>
        </div>

        {error && <p className="mb-4 text-sm text-red-400">{error}</p>}
        {projects.length === 0 && !error && (
          <p className="text-sm text-white/60">{$t('Belum ada project. Buat yang pertama di atas.')}</p>
        )}

        <ul className="grid gap-3">
          {projects.map((p) => (
            <li
              key={p.id}
              className="flex items-center gap-3 rounded-xl border border-[#2b2f55] bg-[#10132a] p-4"
            >
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{p.project_name}</div>
                <div className="text-xs text-white/50">
                  {$t('Diubah')} {new Date(p.updated_at).toLocaleString(LOCALE)}
                </div>
              </div>
              <button
                onClick={() => onOpen(p.id)}
                className="h-9 rounded-lg bg-[#7b5cf5] px-4 text-sm font-medium hover:bg-[#6d4df2]"
              >
                {$t('Buka')}
              </button>
              <button
                onClick={() => remove(p.id)}
                className="h-9 rounded-lg border border-white/20 px-3 text-sm text-red-400 hover:bg-white/5"
              >
                {$t('Hapus')}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
