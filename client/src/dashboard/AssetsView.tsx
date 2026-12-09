import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check, CloudUpload, Copy, Download, FileUp, Folder, FolderOpen, FolderPlus, Info, SearchX, Trash2,
} from 'lucide-react';
import { api } from '../api';
import { useDash } from './dashStore';
import { formatBytes, timeAgo } from './format';
import { ConfirmDialog, EmptyState, PageHeader, PromptDialog, SearchField, SelectBox, Skeleton, ViewToggle } from './ui';
import { FOCUS, GHOST_BTN, PRIMARY_BTN } from './dashStyles';
import { $t } from '../i18n/index';

type Kind = 'foto' | 'vektor' | 'ilustrasi';
type Format = 'JPG' | 'PNG' | 'WEBP' | 'SVG' | 'GIF';

interface Asset {
  id: string;
  name: string;
  folder: string;
  kind: Kind;
  format: Format;
  size: number;
  width: number | null;
  height: number | null;
  created_at: string;
}

const TYPE_TABS: { id: 'all' | Kind; label: string }[] = [
  { id: 'all', label: $t('Semua') },
  { id: 'foto', label: $t('Foto & Gambar') },
  { id: 'vektor', label: $t('Ikon & Vektor') },
  { id: 'ilustrasi', label: $t('Ilustrasi') },
];
const SORTS = ['Terbaru', 'Terlama', 'Nama A–Z', 'Ukuran terbesar'];
const DEFAULT_FOLDERS = ['Hero & Banner', 'Ikon Brand', 'Tipografi & Font', 'Ilustrasi & Grafis', 'Mockup UI'];
const MAX_FILE = 2 * 1024 * 1024

const EXT: Record<string, Format> = { jpg: 'JPG', jpeg: 'JPG', png: 'PNG', webp: 'WEBP', svg: 'SVG', gif: 'GIF' };
const extOf = (name: string) => name.split('.').pop()?.toLowerCase() ?? '';

const fileUrl = (id: string) => `/api/my-assets/${id}/file`;

const toBase64 = (f: File) =>
  new Promise<string>((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] ?? '');
    r.onerror = () => fail(new Error($t('Gagal membaca berkas')));
    r.readAsDataURL(f);
  });

function Thumb({ a, className = '' }: { a: Asset; className?: string }) {
  return <img src={fileUrl(a.id)} alt={a.name} loading="lazy" className={`h-full w-full object-cover ${className}`} />;
}

export default function AssetsView() {
  const notify = useDash((s) => s.notify);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [extraFolders, setExtraFolders] = useState<string[]>([]);
  const [used, setUsed] = useState(0);
  const [quota, setQuota] = useState(1);
  const [loaded, setLoaded] = useState(false);

  const [folder, setFolder] = useState('Semua Folder');
  const [type, setType] = useState<'all' | Kind>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState(SORTS[0]);
  const [mode, setMode] = useState<'grid' | 'list'>('grid');
  const [activeId, setActiveId] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [dragging, setDragging] = useState(false);
  const [dialog, setDialog] = useState<null | 'folder' | 'delete'>(null);
  const [toDelete, setToDelete] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

const [tick, setTick] = useState(0);
const reload = () => setTick((n) => n + 1);

useEffect(() => {
  let alive = true;
  api<{ items: Asset[]; folders: string[]; used: number; quota: number }>('/my-assets')
    .then((r) => {
      if (!alive) return;
      setAssets(r.items);
      setExtraFolders(r.folders);
      setUsed(r.used);
      setQuota(r.quota);
      setActiveId((id) => (r.items.some((a) => a.id === id) ? id : r.items[0]?.id ?? ''));
    })
    .catch((e: Error) => alive && notify(e.message || $t('Gagal memuat aset')))
    .finally(() => alive && setLoaded(true));
  return () => { alive = false; };
}, [tick, notify]);

  const folders = useMemo(
    () => [...new Set([...DEFAULT_FOLDERS, ...extraFolders, ...assets.map((a) => a.folder)])],
    [extraFolders, assets],
  );
  const pct = Math.min(100, (used / quota) * 100);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const l = assets.filter(
      (a) => (folder === 'Semua Folder' || a.folder === folder) && (type === 'all' || a.kind === type) &&
        (!q || a.name.toLowerCase().includes(q)),
    );
    const by: Record<string, (a: Asset, b: Asset) => number> = {
      Terbaru: (a, b) => +new Date(b.created_at) - +new Date(a.created_at),
      Terlama: (a, b) => +new Date(a.created_at) - +new Date(b.created_at),
      'Nama A–Z': (a, b) => a.name.localeCompare(b.name, 'id'),
      'Ukuran terbesar': (a, b) => b.size - a.size,
    };
    return [...l].sort(by[sort]);
  }, [assets, folder, type, query, sort]);

  const active = assets.find((a) => a.id === activeId) ?? null;
  const count = (f: (a: Asset) => boolean) => assets.filter(f).length;

  const addFiles = async (files: FileList | File[]) => {
    let ok = 0;
    for (const f of Array.from(files)) {
      if (!EXT[extOf(f.name)]) { notify($t('{0}: format tidak didukung', f.name)); continue; }
      if (f.size > MAX_FILE) { notify($t('{0}: melebihi {1} MB', f.name, MAX_FILE / 1024 / 1024)); continue; }
      try {
        const bmp = await createImageBitmap(f).catch(() => null);
        const body = {
          name: f.name,
          folder: folder === 'Semua Folder' ? DEFAULT_FOLDERS[0] : folder,
          data: await toBase64(f),
          width: bmp?.width,
          height: bmp?.height,
        };
        bmp?.close();
        await api('/my-assets', { method: 'POST', body });
        ok++;
      } catch (e) {
        notify(`${f.name}: ${e instanceof Error ? e.message : $t('gagal diunggah')}`);
      }
    }
    if (ok) { notify($t('{0} berkas ditambahkan', ok)); reload(); }
  };

  const askDelete = (ids: string[]) => { setToDelete(ids); setDialog('delete'); };
  const doDelete = async () => {
    try {
      await api('/my-assets/delete', { method: 'POST', body: { ids: toDelete } });
      setPicked(new Set());
      notify($t('{0} aset dihapus', toDelete.length));
      reload();
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal menghapus'));
    }
  };

  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const cdn = active ? `${window.location.origin}${fileUrl(active.id)}` : '';
  const copy = async () => {
    try { await navigator.clipboard.writeText(cdn); setCopied(true); setTimeout(() => setCopied(false), 1600); }
    catch { notify($t('Tidak bisa menyalin ke clipboard')); }
  };

  return (
    <div>
      <PageHeader
        title={$t('Manajemen Asset')}
        desc={$t('Pusat repositori gambar, vektor SVG, ikon, ilustrasi, dan materi visual untuk seluruh proyek web Layzen.')}
        right={
          <div className="w-full max-w-sm rounded-2xl border border-edge bg-panel p-5 shadow-[0_1px_3px_rgba(16,24,40,0.07)]">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2.5"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/20 text-accent"><CloudUpload size={16} /></span> {$t('Kapasitas Penyimpanan')}</span>
              <span className="rounded-md bg-accent/20 px-2 py-0.5 font-mono text-xs text-accent">{pct.toFixed(1)}%</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-raised" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={$t('Kapasitas terpakai')}>
              <div className="h-full rounded-full bg-linear-to-r from-accent to-[#818cf8] transition-[width] duration-500" style={{ width: `${Math.max(pct, 1)}%` }} />
            </div>
            <p className="mt-2.5 text-xs text-muted"><span className="text-ink">{formatBytes(used)}</span> dari {formatBytes(quota)} terpakai</p>
          </div>
        }
      />

      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
        className={`mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed p-4 transition ${dragging ? 'border-accent bg-accent/10' : 'border-edge bg-panel'}`}
      >
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-raised"><CloudUpload size={22} /></span>
          <div>
            <p className="text-[15px] font-semibold">{$t('Tarik & lepas berkas ke sini')}</p>
            <p className="text-xs text-muted">{$t('Mendukung PNG, JPG, WEBP, SVG, GIF hingga')} {MAX_FILE / 1024 / 1024} {$t('MB per berkas')}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setDialog('folder')} className={GHOST_BTN}><FolderPlus size={15} /> {$t('Folder Baru')}</button>
          <button onClick={() => fileRef.current?.click()} className={PRIMARY_BTN}><FileUp size={15} /> {$t('Unggah Berkas')}</button>
          <input ref={fileRef} type="file" multiple accept=".png,.jpg,.jpeg,.webp,.svg,.gif,image/*" className="hidden"
            onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-2.5">
        {['Semua Folder', ...folders].map((f) => {
          const on = folder === f;
          const n = f === 'Semua Folder' ? assets.length : count((a) => a.folder === f);
          const Icon = on ? FolderOpen : Folder;
          return (
            <button key={f} onClick={() => setFolder(f)} aria-pressed={on}
              className={`inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm transition ${FOCUS} ${on ? 'border-accent/40 bg-accent/10 text-accent' : 'border-edge bg-panel text-ink/85 hover:border-accent/40'}`}>
              <Icon size={15} /> {$t(f)} ({n})
            </button>
          );
        })}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-edge bg-panel p-3">
        <div className="flex flex-wrap gap-1" role="tablist">
          {TYPE_TABS.map((t) => {
            const n = t.id === 'all' ? assets.length : count((a) => a.kind === t.id);
            return (
              <button key={t.id} role="tab" aria-selected={type === t.id} onClick={() => setType(t.id)}
                className={`h-9 rounded-lg px-4 text-[13px] transition ${FOCUS} ${type === t.id ? 'bg-accent text-white' : 'text-ink/80 hover:bg-raised'}`}>
                {t.label} ({n})
              </button>
            );
          })}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <SearchField value={query} onChange={setQuery} placeholder={$t('Cari nama aset...')} className="w-52" />
          <SelectBox prefix={$t('Urutan:')} value={sort} onChange={setSort} options={SORTS} />
          <ViewToggle mode={mode} onChange={setMode} />
        </div>
      </div>

      {picked.size > 0 && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-accent/40 bg-accent/10 px-4 py-2.5 text-sm">
          <span>{picked.size} {$t('aset dipilih')}</span>
          <div className="flex gap-2">
            <button onClick={() => setPicked(new Set())} className="text-xs text-ink/80 hover:text-ink">{$t('Batalkan pilihan')}</button>
            <button onClick={() => askDelete([...picked])} className="inline-flex items-center gap-1.5 text-xs text-red-600 hover:text-red-700"><Trash2 size={13} /> {$t('Hapus')}</button>
          </div>
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_320px]">
        <div>
          {!loaded ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
              {[0, 1, 2].map((i) => <Skeleton key={i} className="h-48" />)}
            </div>
          ) : list.length === 0 ? (
            <EmptyState icon={SearchX} title={$t('Tidak ada aset')} desc={$t('Unggah berkas baru atau ubah filter folder, tipe, dan pencarian.')} />
          ) : mode === 'grid' ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
              {list.map((a, i) => (
                <article key={a.id}
                  className={`dash-in group relative overflow-hidden rounded-xl border bg-panel transition duration-300 hover:-translate-y-1 ${activeId === a.id ? 'border-accent shadow-[0_0_0_1px_#4f46e5]' : 'border-edge hover:border-accent/50'}`}
                  style={{ ['--d' as string]: `${Math.min(i, 8) * 40}ms` }}>
                  <button onClick={() => setActiveId(a.id)} aria-label={$t('Lihat detail {0}', a.name)} className={`block h-28 w-full overflow-hidden bg-raised ${FOCUS}`}>
                    <Thumb a={a} className="transition-transform duration-500 group-hover:scale-105" />
                  </button>
                  <span className="absolute left-2 top-2 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[10px] text-white">{a.format}</span>
                  <input type="checkbox" checked={picked.has(a.id)} onChange={() => toggle(a.id)} aria-label={$t('Pilih {0}', a.name)}
                    className="absolute right-2 top-2 h-4 w-4 accent-accent" />
                  <div className="p-3.5">
                    <p className="truncate text-sm font-semibold" title={a.name}>{a.name}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">{a.folder}</p>
                    <div className="mt-3 flex items-center justify-between border-t border-edge pt-2.5 font-mono text-[11px] text-muted">
                      <span>{formatBytes(a.size)}</span><span>{timeAgo(a.created_at)}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="grid gap-2">
              {list.map((a) => (
                <article key={a.id} className={`flex items-center gap-4 rounded-xl border bg-panel p-2.5 transition ${activeId === a.id ? 'border-accent' : 'border-edge hover:border-accent/50'}`}>
                  <input type="checkbox" checked={picked.has(a.id)} onChange={() => toggle(a.id)} aria-label={$t('Pilih {0}', a.name)} className="ml-1 h-4 w-4 accent-accent" />
                  <button onClick={() => setActiveId(a.id)} aria-label={$t('Lihat detail {0}', a.name)} className="h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-raised"><Thumb a={a} /></button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{a.name}</p>
                    <p className="truncate text-xs text-muted">{a.folder}</p>
                  </div>
                  <span className="font-mono text-[10px] text-muted">{a.format}</span>
                  <span className="hidden w-16 text-right font-mono text-[11px] text-muted sm:block">{formatBytes(a.size)}</span>
                  <span className="hidden w-24 text-right font-mono text-[11px] text-muted md:block">{timeAgo(a.created_at)}</span>
                </article>
              ))}
            </div>
          )}
        </div>

        <aside className="rounded-2xl border border-edge bg-panel p-5 xl:sticky xl:top-24" aria-label={$t('Detail aset')}>
          <h2 className="flex items-center gap-2 border-b border-edge pb-3 text-sm font-medium"><Info size={15} /> {$t('Detail & Metadata Aset')}</h2>
          {!active ? (
            <p className="py-10 text-center text-sm text-muted">{$t('Pilih aset untuk melihat detailnya.')}</p>
          ) : (
            <>
              <div className="mt-4 h-40 overflow-hidden rounded-xl bg-raised"><Thumb a={active} className="object-contain" /></div>
              <p className="mt-5 text-[11px] tracking-wider text-muted">{$t('NAMA BERKAS')}</p>
              <p className="mt-1 break-all text-base font-semibold">{active.name}</p>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-raised p-3.5 text-xs">
                {[
                  ['Format', active.format],
                  ['Ukuran', formatBytes(active.size)],
                  ['Dimensi', active.width && active.height ? `${active.width} × ${active.height}` : '—'],
                  ['Folder', active.folder],
                ].map(([k, v]) => (
                  <div key={k}><dt className="text-muted">{k}</dt><dd className="mt-0.5 wrap-break-words font-mono text-ink">{v}</dd></div>
                ))}
              </dl>
              <p className="mt-5 text-[11px] tracking-wider text-muted">{$t('TAUTAN GAMBAR')}</p>
              <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-edge bg-raised p-1.5 pl-3">
                <input readOnly value={cdn} aria-label={$t('Tautan gambar')} onFocus={(e) => e.currentTarget.select()}
                  className="min-w-0 flex-1 border-0 bg-transparent p-0 font-mono text-[11px] text-ink/80 outline-none" />
                <button onClick={copy} className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-accent px-2.5 text-xs font-medium text-white hover:bg-[#4338ca]">
                  {copied ? <><Check size={12} /> {$t('Tersalin')}</> : <><Copy size={12} /> {$t('Salin')}</>}
                </button>
              </div>
              <div className="mt-4 flex gap-2">
                <a href={fileUrl(active.id)} download={active.name} className={`${GHOST_BTN} flex-1`}><Download size={15} /> {$t('Unduh')}</a>
                <button onClick={() => askDelete([active.id])} aria-label={$t('Hapus aset')}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-edge bg-raised text-red-600 transition hover:bg-red-50">
                  <Trash2 size={16} />
                </button>
              </div>
            </>
          )}
        </aside>
      </div>

      {dialog === 'folder' && (
        <PromptDialog title={$t('Folder baru')} label={$t('Nama folder')} placeholder={$t('Contoh: Foto Produk')} confirmLabel={$t('Buat folder')}
          onSubmit={async (v) => {
            await api('/my-assets/folders', { method: 'POST', body: { name: v } });
            setExtraFolders((l) => [...l, v]);
            setFolder(v);
          }}
          onClose={() => setDialog(null)} />
      )}
      {dialog === 'delete' && (
        <ConfirmDialog title={$t('Hapus aset?')} message={$t('{0} aset akan dihapus dari pustaka ini.', toDelete.length)} confirmLabel={$t('Hapus')} danger
          onConfirm={doDelete} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}