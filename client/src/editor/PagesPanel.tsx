import { useState } from 'react';
import { ChevronDown, ChevronRight, ChevronUp, CopyPlus, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEditor } from './store';
import { useUi } from './uiStore';
import { MAX_PAGES } from './pages';
import { $t } from '../i18n/index';

const iconBtn = 'flex h-6 w-6 items-center justify-center rounded text-muted hover:bg-raised hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent';

export default function PagesPanel() {
  const pages = useEditor((s) => s.pages);
  const activeId = useEditor((s) => s.activePageId);
  const switchPage = useEditor((s) => s.switchPage);
  const addPage = useEditor((s) => s.addPage);
  const duplicatePage = useEditor((s) => s.duplicatePage);
  const renamePage = useEditor((s) => s.renamePage);
  const deletePage = useEditor((s) => s.deletePage);
  const movePage = useEditor((s) => s.movePage);
  const adminMode = useUi((s) => s.adminMode);

  const [open, setOpen] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');

  if (adminMode) return null;

  const full = pages.length >= MAX_PAGES;
  const notify = useUi.getState().notify;

  const startEdit = (id: string) => {
    const p = pages.find((x) => x.id === id);
    if (!p) return;
    setEditing(id);
    setName(p.name);
    setSlug(p.slug);
  };
  const commit = () => {
    if (!editing) return;
    const r = renamePage(editing, name, slug);
    if (!r.ok) {
      if (r.message) notify(r.message);
      return;
    }
    setEditing(null);
  };

  return (
    <section className="shrink-0 border-t border-edge">
      <div className="flex items-center px-3 py-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex flex-1 items-center gap-1 text-left text-[11px] font-semibold tracking-wider text-muted hover:text-ink"
        >
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />} {$t('HALAMAN (')}{pages.length})
        </button>
        <button
          type="button"
          title={full ? $t('Maksimal {0} halaman', MAX_PAGES) : $t('Tambah halaman')}
          disabled={full}
          onClick={() => {
            const id = addPage();
            if (id) startEdit(id);
          }}
          className={iconBtn}
        >
          <Plus size={15} />
        </button>
      </div>

      {open && (
        <div className="max-h-44 overflow-auto px-2 pb-2">
          {pages.map((p, i) => {
            const active = p.id === activeId;
            if (editing === p.id) {
              return (
                <div key={p.id} className="space-y-1 rounded-md border border-accent bg-raised p-2">
                  <input
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commit();
                      if (e.key === 'Escape') setEditing(null);
                    }}
                    placeholder={$t('Nama halaman')}
                    className="h-7 w-full rounded border border-edge bg-app px-2 text-[13px] text-ink outline-none focus:border-accent"
                  />
                  <div className="flex items-center gap-1 text-[12px] text-muted">
                    <input
                      value={slug}
                      disabled={i === 0}
                      onChange={(e) => setSlug(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commit();
                        if (e.key === 'Escape') setEditing(null);
                      }}
                      title={i === 0 ? $t('Halaman pertama selalu index.html') : $t('Nama berkas saat diekspor')}
                      className="h-7 min-w-0 flex-1 rounded border border-edge bg-app px-2 text-[12px] text-ink outline-none focus:border-accent disabled:opacity-50"
                    />
                    <span>.html</span>
                  </div>
                  <div className="flex justify-end gap-1 pt-1">
                    <button type="button" onClick={() => setEditing(null)} className="h-6 rounded px-2 text-[12px] text-muted hover:text-ink">{$t('Batal')}</button>
                    <button type="button" onClick={commit} className="h-6 rounded bg-accent px-2 text-[12px] font-medium text-white">{$t('Simpan')}</button>
                  </div>
                </div>
              );
            }
            return (
              <div
                key={p.id}
                className={`group flex items-center gap-1 rounded-md pr-1 ${active ? 'bg-accent/20' : 'hover:bg-raised'}`}
              >
                <button
                  type="button"
                  onClick={() => switchPage(p.id)}
                  onDoubleClick={() => startEdit(p.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left"
                  title={$t('{0} ({1}.html). Klik dua kali untuk mengganti nama.', p.name, p.slug)}
                >
                  <FileText size={14} className={active ? 'shrink-0 text-accent' : 'shrink-0 text-muted'} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-[13px] ${active ? 'font-medium text-ink' : 'text-ink'}`}>{p.name}</span>
                    <span className="block truncate text-[11px] text-muted">{p.slug}.html</span>
                  </span>
                </button>
                <div className="hidden items-center group-hover:flex">
                  <button type="button" title={$t('Naikkan')} disabled={i === 0} onClick={() => movePage(p.id, -1)} className={iconBtn}><ChevronUp size={13} /></button>
                  <button type="button" title={$t('Turunkan')} disabled={i === pages.length - 1} onClick={() => movePage(p.id, 1)} className={iconBtn}><ChevronDown size={13} /></button>
                  <button type="button" title={$t('Ganti nama')} onClick={() => startEdit(p.id)} className={iconBtn}><Pencil size={12} /></button>
                  <button type="button" title={$t('Duplikat halaman')} disabled={full} onClick={() => duplicatePage(p.id)} className={iconBtn}><CopyPlus size={13} /></button>
                  <button
                    type="button"
                    title={$t('Hapus halaman')}
                    disabled={pages.length <= 1}
                    onClick={() => {
                      if (window.confirm($t('Hapus halaman "{0}"? Seluruh isinya ikut terhapus dan tidak bisa dibatalkan.', p.name))) deletePage(p.id);
                    }}
                    className={iconBtn}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
