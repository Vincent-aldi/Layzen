import { useEffect, useState } from 'react';
import { Plus, LogOut, ChevronLeft, Pencil, Trash2, Eye, EyeOff, Settings2 } from 'lucide-react';
import { api } from '../../api';
import TemplatePreview from '../../editor/TemplatePreview';
import type { TemplateItem } from '../../editor/templateTypes';
import TemplateInfoDialog from './TemplateInfoDialog';
import { $t, LOCALE } from '../../i18n/index';

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; items: TemplateItem[] };

interface Props {
  onEdit: (id: number) => void;
  onLogout: () => void;
}

function adminName(): string {
  try {
    return JSON.parse(localStorage.getItem('admin_user') ?? 'null')?.username ?? 'Admin';
  } catch {
    return 'Admin';
  }
}

const btn = 'flex h-8 items-center justify-center gap-1.5 rounded-md border border-white/15 px-2.5 text-xs hover:bg-white/5';

export default function AdminDashboard({ onEdit, onLogout }: Props) {
  const [state, setState] = useState<Load>({ status: 'loading' });
  const [dialog, setDialog] = useState<null | 'new' | TemplateItem>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let alive = true;
    api<TemplateItem[]>('/admin/templates', { admin: true })
      .then((items) => {
        if (alive) setState({ status: 'ready', items });
      })
      .catch((e: Error) => {
        if (alive) setState({ status: 'error', message: e.message });
      });
    return () => {
      alive = false;
    };
  }, []);

  const items = state.status === 'ready' ? state.items : [];
  const patchItems = (fn: (list: TemplateItem[]) => TemplateItem[]) =>
    setState((s) => (s.status === 'ready' ? { ...s, items: fn(s.items) } : s));

  const togglePublish = async (t: TemplateItem) => {
    setNotice('');
    try {
      const meta = await api<Partial<TemplateItem>>('/admin/templates/' + t.id, {
        method: 'PUT',
        body: { is_published: !t.is_published },
        admin: true,
      });
      patchItems((list) => list.map((x) => (x.id === t.id ? { ...x, ...meta } : x)));
    } catch (e) {
      setNotice(e instanceof Error ? e.message : $t('Gagal mengubah status'));
    }
  };

  const remove = async (t: TemplateItem) => {
    const warn = t.is_published ? $t(' Template ini sedang terbit dan akan hilang dari galeri pengguna.') : '';
    if (!confirm($t('Hapus template "{0}"?{1}', t.name, warn))) return;
    setNotice('');
    try {
      await api('/admin/templates/' + t.id, { method: 'DELETE', admin: true });
      patchItems((list) => list.filter((x) => x.id !== t.id));
    } catch (e) {
      setNotice(e instanceof Error ? e.message : $t('Gagal menghapus'));
    }
  };

  return (
    <div className="chrome min-h-screen bg-[#0a0d17] text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-4">
          <h1 className="text-lg font-semibold">{$t('Admin · Template')}</h1>
          <div className="flex-1" />
          <span className="hidden text-sm text-white/60 sm:inline">{adminName()}</span>
          <button
            onClick={() => {
              window.location.hash = '';
            }}
            className={btn}
          >
            <ChevronLeft size={14} /> {$t('Ke situs')}
          </button>
          <button onClick={onLogout} className={btn}>
            <LogOut size={14} /> {$t('Keluar')}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <p className="max-w-xl flex-1 text-sm leading-6 text-white/60">
            {$t('Template berstatus')} <b className="text-white">{$t('Terbit')}</b> {$t('muncul di galeri semua pengguna. Perubahan pada template yang sudah terbit langsung terlihat oleh pengguna.')}
          </p>
          <button
            onClick={() => setDialog('new')}
            className="flex h-10 items-center gap-2 rounded-lg bg-[#7b5cf5] px-4 text-sm font-medium hover:bg-[#6d4df2]"
          >
            <Plus size={16} /> {$t('Template baru')}
          </button>
        </div>

        {notice && (
          <p role="alert" className="mb-4 rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-400">
            {notice}
          </p>
        )}

        {state.status === 'loading' && <p className="text-sm text-white/60">{$t('Memuat...')}</p>}
        {state.status === 'error' && (
          <p role="alert" className="text-sm text-red-400">{state.message}</p>
        )}
        {state.status === 'ready' && items.length === 0 && (
          <p className="text-sm text-white/60">
            {$t('Belum ada template. Buat yang pertama, atau jalankan')} <code>{$t('node scripts/seedTemplates.js')}</code> {$t('di folder server untuk memuat template bawaan.')}
          </p>
        )}

        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((t) => (
            <li key={t.id} className="rounded-xl border border-[#2b2f55] bg-[#10132a] p-3">
              <TemplatePreview structure={t.structure} />
              <div className="mt-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-medium">{t.name}</div>
                  <div className="truncate text-xs text-white/50">
                    {t.category ?? $t('Lainnya')} {$t('· diubah')} {new Date(t.updated_at).toLocaleDateString(LOCALE)}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    t.is_published ? 'bg-emerald-500/15 text-emerald-400' : 'bg-white/10 text-white/60'
                  }`}
                >
                  {t.is_published ? $t('Terbit') : $t('Draf')}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => onEdit(t.id)} className={btn}>
                  <Pencil size={13} /> {$t('Edit isi')}
                </button>
                <button onClick={() => setDialog(t)} className={btn}>
                  <Settings2 size={13} /> {$t('Info')}
                </button>
                <button onClick={() => void togglePublish(t)} className={btn}>
                  {t.is_published ? <EyeOff size={13} /> : <Eye size={13} />}
                  {t.is_published ? $t('Tarik') : $t('Terbitkan')}
                </button>
                <button onClick={() => void remove(t)} className={`${btn} text-red-400`} aria-label={$t('Hapus {0}', t.name)}>
                  <Trash2 size={13} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </main>

      {dialog && (
        <TemplateInfoDialog
          initial={dialog === 'new' ? undefined : dialog}
          onClose={() => setDialog(null)}
          onSaved={(saved, created) => {
            setDialog(null);
            if (created) {
              onEdit(saved.id); // langsung buka editor untuk mengisi template baru
            } else {
              patchItems((list) => list.map((x) => (x.id === saved.id ? { ...x, ...saved } : x)));
            }
          }}
        />
      )}
    </div>
  );
}
