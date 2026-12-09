import { useEffect, useState } from 'react';
import { Download, FileCode, FileText, Image as ImageIcon, Link2, Paintbrush, Search, Type } from 'lucide-react';
import { useDraggable } from '@dnd-kit/core';
import { api } from '../api';
import { useEditor, findNode } from './store';
import { addFree } from './freeLayout';
import { useUi } from './uiStore';
import { assetNode, assetUrl, rememberAssets } from './assetsStore';
import type { LibraryAsset, LibraryPage } from './assetsStore';
import { $t } from '../i18n/index';

type Group = '' | 'image' | 'font' | 'file';
const GROUPS: { key: Group; label: string }[] = [
  { key: '', label: $t('Semua') },
  { key: 'image', label: $t('Gambar') },
  { key: 'font', label: $t('Font') },
  { key: 'file', label: $t('Berkas') },
];
const PER = 36;

const fmtSize = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
function placeImage(a: LibraryAsset) {
  const { design, selectedId, updateProps } = useEditor.getState();
  const sel = selectedId ? findNode(design, selectedId) : null;
  if (sel?.type === 'image') updateProps(sel.id, 'src', assetUrl(a.id));
  else addFree(assetNode(a));
}

function setBackground(a: LibraryAsset): string | null {
  const ed = useEditor.getState();
  const sel = ed.selectedId ? findNode(ed.design, ed.selectedId) : null;
  if (!sel || (sel.type !== 'container' && sel.type !== 'navbar')) return $t('Pilih container atau section di canvas dulu, lalu klik Latar.');
  ed.checkpoint();
  ed.updateStylesLive(sel.id, {
    backgroundImage: `url("${assetUrl(a.id)}")`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
  });
  return null;
}

function ImageCard({ a, onHint }: { a: LibraryAsset; onHint: (m: string) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: 'asset-' + a.id, data: { kind: 'asset', id: a.id } });
  const dims = a.width && a.height ? `${a.width}×${a.height}` : fmtSize(a.size);

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => placeImage(a)}
      title={a.credit ? $t('{0}\nSumber: {1}', a.name, a.credit) : a.name}
      className={`cursor-grab rounded-lg border border-edge bg-raised p-2 text-left hover:border-accent active:cursor-grabbing ${isDragging ? 'opacity-40' : ''}`}
    >
      <div className="pointer-events-none mb-2 flex aspect-4/3 items-center justify-center overflow-hidden rounded-md bg-[#f4f6fc] bg-size-[12px_12px] bg-conic-gradient(#dfe4f0_25%,transparent_25%_50%,#dfe4f0_50%_75%,transparent_75%)]">
        <img src={assetUrl(a.id)} alt={a.name} loading="lazy" draggable={false} className="max-h-full max-w-full object-contain" />
      </div>
      <div className="truncate text-[12px] font-medium text-ink">{a.name}</div>
      <div className="flex items-center justify-between gap-1">
        <span className="truncate text-[11px] text-muted">{dims}</span>
        <button
          title={$t('Jadikan gambar latar elemen yang dipilih')}
          aria-label={$t('Jadikan {0} gambar latar', a.name)}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            const msg = setBackground(a);
            if (msg) onHint(msg);
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-accent hover:bg-accent/10"
        >
          <Paintbrush size={11} /> {$t('Latar')}
        </button>
      </div>
    </div>
  );
}

function FileCard({ a, onHint }: { a: LibraryAsset; onHint: (m: string) => void }) {
  const Icon = a.kind === 'font' ? Type : a.kind === 'script' ? FileCode : FileText;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.origin + assetUrl(a.id));
      onHint('Alamat aset disalin.');
    } catch {
      onHint($t('Tidak bisa menyalin. Izinkan akses papan klip di browser.'));
    }
  };
  return (
    <div className="rounded-lg border border-edge bg-raised p-2.5" title={a.credit ? $t('{0}\nSumber: {1}', a.name, a.credit) : a.name}>
      <Icon size={20} className="mb-2 text-accent" />
      <div className="truncate text-[12px] font-medium text-ink">{a.name}</div>
      <div className="mb-2 text-[11px] text-muted">{fmtSize(a.size)}</div>
      <div className="flex gap-1">
        <a href={assetUrl(a.id)} target="_blank" rel="noopener noreferrer" aria-label={$t('Unduh {0}', a.name)}
          className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-edge py-1 text-[11px] text-ink hover:border-accent">
          <Download size={11} /> {$t('Unduh')}
        </a>
        <button onClick={() => void copy()} aria-label={$t('Salin alamat {0}', a.name)} title={$t('Salin alamat')}
          className="inline-flex w-8 items-center justify-center rounded border border-edge text-ink hover:border-accent">
          <Link2 size={11} />
        </button>
      </div>
    </div>
  );
}

// Pustaka aset: gambar, font, dan berkas dari template. Admin mengatur mana yang tampil ke pengguna.
export default function AssetsTab() {
  const adminMode = useUi((s) => s.adminMode);
  const [group, setGroup] = useState<Group>('');
  const [query, setQuery] = useState('');
  const [dq, setDq] = useState('');
  const [hint, setHint] = useState('');
  const [res, setRes] = useState<{ key: string; items: LibraryAsset[]; total: number; counts: LibraryPage['counts']; error: string } | null>(null);
  const [more, setMore] = useState<{ key: string; items: LibraryAsset[] }>({ key: '', items: [] });
  const [tick, setTick] = useState(0);
  const [moreBusy, setMoreBusy] = useState(false);

  const key = `${adminMode ? 'a' : 'u'}|${group}|${dq}`;
  const path = (page: number) => {
    const qs = new URLSearchParams({ page: String(page), per: String(PER) });
    if (group) qs.set('kind', group);
    if (dq) qs.set('q', dq);
    return (adminMode ? '/admin/assets/library?' : '/assets?') + qs.toString();
  };

  useEffect(() => {
    const t = setTimeout(() => setDq(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!hint) return;
    const t = setTimeout(() => setHint(''), 3500);
    return () => clearTimeout(t);
  }, [hint]);

  useEffect(() => {
    let alive = true;
    const qs = new URLSearchParams({ page: '1', per: String(PER) });
    if (group) qs.set('kind', group);
    if (dq) qs.set('q', dq);
    api<LibraryPage>((adminMode ? '/admin/assets/library?' : '/assets?') + qs.toString(), { admin: adminMode })
      .then((r) => {
        if (!alive) return;
        rememberAssets(r.items);
        setRes({ key, items: r.items, total: r.total, counts: r.counts, error: '' });
      })
      .catch((e: Error) => alive && setRes({ key, items: [], total: 0, counts: { all: 0, image: 0, font: 0, file: 0 }, error: e.message || $t('Gagal memuat aset') }));
    return () => { alive = false; };
  }, [key, tick, group, dq, adminMode]);

  const loading = !res || res.key !== key;
  const first = res?.items ?? [];
  const extra = more.key === res?.key ? more.items : [];
  const items = [...first, ...extra.filter((n) => !first.some((c) => c.id === n.id))];
  const total = res?.total ?? 0;
  const counts = res?.counts;
  const error = !loading ? (res?.error ?? '') : '';

  const loadMore = async () => {
    setMoreBusy(true);
    try {
      const r = await api<LibraryPage>(path(Math.floor(items.length / PER) + 1), { admin: adminMode });
      rememberAssets(r.items);
      setMore((m) => ({ key, items: [...(m.key === key ? m.items : []), ...r.items] }));
    } catch (e) {
      setHint(e instanceof Error ? e.message : $t('Gagal memuat aset'));
    } finally {
      setMoreBusy(false);
    }
  };

  const hasCredit = items.some((a) => a.credit);

  return (
    <div className="p-3">
      <div className="relative mb-3">
        <Search size={14} className="absolute left-2.5 top-2.5 text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={$t('Cari aset')}
          aria-label={$t('Cari aset')}
          className="h-9 w-full rounded-md border border-edge bg-app pl-8 pr-2 text-[13px] text-ink outline-none focus:border-accent"
        />
      </div>

      <div role="group" aria-label={$t('Jenis aset')} className="mb-3 flex flex-wrap gap-1.5">
        {GROUPS.map((g) => {
          const n = counts ? (g.key === '' ? counts.all : counts[g.key]) : null;
          return (
            <button
              key={g.key}
              onClick={() => setGroup(g.key)}
              aria-pressed={group === g.key}
              className={`rounded-full px-2.5 py-0.5 text-[11px] ${group === g.key ? 'bg-accent text-white' : 'bg-raised text-muted hover:text-ink'}`}
            >
              {g.label}{n !== null && <span className="ml-1 opacity-70">{n}</span>}
            </button>
          );
        })}
      </div>

      {/* <p className="mb-3 text-[11px] leading-4 text-muted">
        Klik gambar untuk menambahkannya, atau untuk mengganti gambar yang sedang dipilih. Seret ke canvas, atau klik Latar untuk
        dipakai sebagai gambar latar container.
      </p> */}

      <div aria-live="polite" className={hint ? 'mb-3 rounded-md bg-accent/10 px-2.5 py-2 text-[11px] leading-4 text-ink' : 'sr-only'}>{hint}</div>

      {loading && items.length === 0 && <p className="text-[11px] text-muted">{$t('Memuat aset...')}</p>}

      {error && (
        <div className="rounded-md border border-edge p-3 text-[11px] leading-4 text-muted">
          {error}{' '}
          <button onClick={() => setTick((n) => n + 1)} className="text-accent hover:underline">{$t('Coba lagi')}</button>
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="rounded-md border border-edge p-3 text-center text-[11px] leading-4 text-muted">
          <ImageIcon size={20} className="mx-auto mb-2 text-accent" />
          {dq || group ? $t('Tidak ada aset yang cocok.') : $t('Belum ada aset. Aset muncul di sini setelah admin menayangkannya.')}
        </div>
      )}

      {items.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {items.map((a) => (a.kind === 'image' ? <ImageCard key={a.id} a={a} onHint={setHint} /> : <FileCard key={a.id} a={a} onHint={setHint} />))}
        </div>
      )}

      {!loading && items.length < total && (
        <button onClick={() => void loadMore()} disabled={moreBusy} className="mt-3 h-8 w-full rounded-md border border-edge text-[12px] text-ink hover:border-accent disabled:opacity-50">
          {moreBusy ? $t('Memuat...') : $t('Muat lebih banyak ({0})', total - items.length)}
        </button>
      )}

      {hasCredit && (
        <p className="mt-4 text-[10px] leading-4 text-muted">
          {$t('Sebagian aset berasal dari karya pihak lain dan bisa mewajibkan atribusi. Arahkan kursor ke aset untuk melihat sumber atau lisensinya.')}
        </p>
      )}
    </div>
  );
}
