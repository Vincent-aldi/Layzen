import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Download, Eye, EyeOff, FileCode, FileText, Image as ImageIcon, Link2, Pencil, Trash2, Type, Upload } from 'lucide-react';
import { adm } from './adminApi';
import { useAdm, useDebounced } from './adminHooks';
import { useAdminUi } from './adminStore';
import { BTN_DANGER, BTN_LIGHT, BTN_PRIMARY, FOCUS, INPUT, MUTED, TEXT } from './adminStyles';
import { formatBytes } from './format';
import { readBase64 } from './templateImport';
import { Card, ConfirmModal, EmptyBox, ErrorBox, Field, Modal, PageTitle, Pager, Pill, RowMenu, SearchBox, SelectBox, Skeleton } from './ui';
import type { AdminAsset, AssetCategory, AssetList, BulkTrashResult } from './types';
import { $t } from '../i18n/index';

const PER = 24;
const TABS = [
  { key: '', label: $t('Semua') },
  { key: 'foto', label: $t('Foto & Gambar') },
  { key: 'vektor', label: $t('Ikon & Vektor') },
  { key: 'ilustrasi', label: $t('Ilustrasi') },
  { key: 'font', label: $t('Font') },
] as const;

const CATEGORY_OPTIONS = [
  { value: 'foto', label: $t('Foto & Gambar') },
  { value: 'vektor', label: $t('Ikon & Vektor') },
  { value: 'ilustrasi', label: $t('Ilustrasi') },
];

const applyTab = (p: URLSearchParams, tab: string) => {
  if (!tab) return;
  p.set(tab === 'font' ? 'kind' : 'category', tab);
};

const assetUrl = (id: string) => `/api/assets/${id}`;

async function dimensions(f: File): Promise<{ width?: number; height?: number }> {
  if (!/\.(png|jpe?g|gif|webp)$/i.test(f.name)) return {};
  try {
    const bmp = await createImageBitmap(f);
    const d = { width: bmp.width, height: bmp.height };
    bmp.close();
    return d;
  } catch {
    return {};
  }
}
const UPLOAD_MAX = 2 * 1024 * 1024;
export default function AssetsAdmin() {
  const { notify } = useAdminUi();
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const [tpl, setTpl] = useState('');
  const [uploadCat, setUploadCat] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [showUploads, setShowUploads] = useState(true);
  const [edit, setEdit] = useState<AdminAsset | null>(null);
  const [del, setDel] = useState<AdminAsset | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [result, setResult] = useState<BulkTrashResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const dq = useDebounced(q.trim());
  const qs = new URLSearchParams({ per: String(PER), page: String(page) });
  applyTab(qs, kind);
  if (dq) qs.set('q', dq);
  if (tpl) qs.set('template', tpl);
  const { data, error, loading, reload } = useAdm<AssetList>('/assets?' + qs.toString());

  const items = data?.items ?? [];
  const counts = data?.counts;
  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); setPicked(new Set()); };

  const total = data?.total ?? 0;
  const pageAll = items.length > 0 && items.every((a) => picked.has(a.id));
  const BULK_MAX = 500;
  const matchingCount = Math.min(total, BULK_MAX);
  const allMatching = total > items.length && picked.size >= matchingCount;
  const togglePick = (a: AdminAsset) => setPicked((s) => { const n = new Set(s); if (n.has(a.id)) n.delete(a.id); else n.add(a.id); return n; });
  const togglePage = () => setPicked((s) => { const n = new Set(s); items.forEach((a) => (pageAll ? n.delete(a.id) : n.add(a.id))); return n; });
  const selectMatching = async () => {
    setSelecting(true);
    try {
      const f = new URLSearchParams();
      applyTab(f, kind);
      if (dq) f.set('q', dq);
      if (tpl) f.set('template', tpl);
      const r = await adm<{ ids: string[]; total: number; limit: number; truncated: boolean }>('/assets/ids?' + f.toString());
      setPicked(new Set(r.ids));
      if (r.truncated) notify($t('Dipilih {0} aset pertama. Batas {1} aset sekali pindah', r.ids.length, r.limit));
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal memilih aset'));
    } finally {
      setSelecting(false);
    }
  };

  const bulkTrash = async () => {
    try {
      const r = await adm<BulkTrashResult>('/assets/bulk-trash', { method: 'POST', body: { ids: [...picked] } });
      setPicked(new Set());
      if (page > 1 && r.moved >= items.length) setPage(page - 1);
      if (r.blocked.length) setResult(r);
      else notify(r.moved ? $t('{0} aset dipindahkan ke Sampah', r.moved) : $t('Tidak ada aset yang dipindahkan'));
      reload();
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal memindahkan aset'));
    }
  };

  const upload = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const chosen = Array.from(list);
    const tooBig = chosen.filter((f) => f.size > UPLOAD_MAX);
    const ok = chosen.filter((f) => f.size <= UPLOAD_MAX);
    if (tooBig.length) notify($t('{0} berkas dilewati (maksimal 2 MB per berkas)', tooBig.length));
    if (ok.length === 0) return;

    setBusy(true);
    try {
      let sent = 0;
      let batch: { name: string; data: string; width?: number; height?: number }[] = [];
      let size = 0;
      const flush = async () => {
        if (batch.length === 0) return;
        await adm('/assets', { method: 'POST', body: { files: batch, is_public: showUploads, ...(uploadCat ? { category: uploadCat } : {}) } });
        sent += batch.length;
        batch = [];
        size = 0;
      };
      for (const f of ok) {
        if (size + f.size > 2.2 * 1024 * 1024 || batch.length >= 20) await flush();
        batch.push({ name: f.name, data: await readBase64(f), ...(await dimensions(f)) });
        size += f.size;
      }
      await flush();
      notify($t('{0} aset diunggah', sent));
      setPage(1);
      reload();
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal mengunggah'));
      reload();
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const copy = async (a: AdminAsset) => {
    try {
      await navigator.clipboard.writeText(location.origin + assetUrl(a.id));
      notify($t('Alamat aset disalin'));
    } catch {
      notify($t('Tidak bisa menyalin. Izinkan akses papan klip di browser'));
    }
  };

  const toggleVisible = async (a: AdminAsset) => {
    try {
      await adm('/assets/' + a.id, { method: 'PATCH', body: { is_public: !a.visible } });
      notify(a.visible ? $t('Aset disembunyikan dari pengguna') : $t('Aset ditampilkan ke pengguna'));
      reload();
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal mengubah'));
    }
  };

  const remove = async (a: AdminAsset) => {
    try {
      await adm('/assets/' + a.id, { method: 'DELETE' });
      notify($t('Aset dipindahkan ke Sampah'));
      reload();
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal menghapus'));
    }
  };

  return (
    <div>
      <PageTitle title={$t('Aset Template')} desc={$t('Gambar dan font yang dibawa template hasil impor, serta unggahan admin.')}>
        <input ref={fileRef} type="file" multiple className="sr-only" aria-label={$t('Pilih berkas aset')}
          accept=".png,.jpg,.jpeg,.gif,.webp,.svg,.woff,.woff2,.ttf,.otf" onChange={(e) => void upload(e.target.files)} />
        <SelectBox label={$t('Kategori unggahan')} value={uploadCat} onChange={setUploadCat}
          options={[{ value: '', label: $t('Kategori: otomatis') }, ...CATEGORY_OPTIONS]} />
        <label className={`inline-flex items-center gap-2 text-sm ${MUTED}`}>
          <input type="checkbox" checked={showUploads} onChange={(e) => setShowUploads(e.target.checked)} className="h-4 w-4 accent-[#4f46e5]" />
          {$t('Langsung tampil ke pengguna')}
        </label>
        <button onClick={() => fileRef.current?.click()} disabled={busy} className={BTN_PRIMARY}>
          <Upload size={16} /> {busy ? $t('Mengunggah...') : $t('Unggah aset')}
        </button>
      </PageTitle>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label={$t('Jenis aset')} className="flex flex-wrap gap-1.5">
            {TABS.map((k) => {
              const n = k.key === '' ? counts?.all : counts?.[k.key];
              const on = kind === k.key;
              return (
                <button key={k.key} onClick={() => reset(setKind)(k.key)} aria-pressed={on}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition ${FOCUS} ${on ? 'bg-[#4f46e5] text-white' : 'bg-[#eef1fb] text-[#3b4660] hover:bg-[#e3e8f8]'}`}>
                  {k.label}
                  <span className={`text-xs ${on ? 'text-white/80' : 'text-[#6b7590]'}`}>{n ?? 0}</span>
                </button>
              );
            })}
          </div>
          <SearchBox value={q} onChange={reset(setQ)} placeholder={$t('Cari nama aset...')} className="min-w-50 flex-1" />
          <SelectBox label={$t('Template')} value={tpl} onChange={reset(setTpl)}
            options={[
              { value: '', label: $t('Semua template') },
              { value: 'none', label: $t('Tanpa template') },
              ...(data?.templates ?? []).map((t) => ({ value: String(t.id), label: `${t.name} (${t.n})` })),
            ]} />
        </div>
        {counts && counts.all > 0 && <p className={`mt-3 text-xs ${MUTED}`}>{counts.all} {$t('aset, total')} {formatBytes(counts.bytes)}</p>}
        {items.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#eef0f7] pt-3 text-sm">
            <label className={`inline-flex items-center gap-2 ${MUTED}`}>
              <input type="checkbox" checked={pageAll} onChange={togglePage} className="h-4 w-4 accent-[#4f46e5]" />
              {$t('Pilih semua di halaman ini')}
            </label>
            {pageAll && total > items.length && !allMatching && (
              <button onClick={() => void selectMatching()} disabled={selecting} className="text-[#4f46e5] hover:underline disabled:opacity-60">
                {selecting ? $t('Memilih...') : $t('Pilih semua {0} aset yang cocok', matchingCount)}
              </button>
            )}
            {allMatching && <span className={`text-xs ${MUTED}`}>{$t('Semua')} {picked.size} {$t('aset yang cocok dipilih')}{total > BULK_MAX ? $t(' (batas {0})', BULK_MAX) : ''}.</span>}
            {picked.size > 0 && (
              <span className="ml-auto flex flex-wrap items-center gap-2">
                <span className={`text-sm font-medium ${TEXT}`}>{picked.size} dipilih</span>
                <button onClick={() => setPicked(new Set())} className={`${BTN_LIGHT} border border-[#dfe4f0]`}>{$t('Batal pilih')}</button>
                <button onClick={() => setConfirmBulk(true)} className={BTN_DANGER}><Trash2 size={14} /> {$t('Pindahkan ke Sampah')}</button>
              </span>
            )}
          </div>
        )}
      </Card>

      {error && <div className="mt-5"><ErrorBox message={error} onRetry={reload} /></div>}

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {loading && !data && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-60" />)}
        {items.map((a) => <AssetCard key={a.id} a={a} picked={picked.has(a.id)} onPick={() => togglePick(a)} onCopy={() => void copy(a)} onEdit={() => setEdit(a)} onDelete={() => setDel(a)} onToggle={() => void toggleVisible(a)} />)}
      </div>

      {data && items.length === 0 && (
        <div className="mt-5">
          <EmptyBox icon={ImageIcon}
            title={kind || dq || tpl ? $t('Tidak ada aset yang cocok') : $t('Belum ada aset')}
            desc={kind || dq || tpl ? $t('Ubah penyaring atau kata kunci pencarian.') : $t('Aset muncul di sini saat Anda mengimpor template dari ZIP, atau unggah langsung dengan tombol di atas.')} />
        </div>
      )}

      {data && data.total > PER && (
        <div className="mt-5"><Pager page={page} total={data.total} per={PER} noun="aset" onChange={setPage} /></div>
      )}

      {confirmBulk && (
        <ConfirmModal title={$t('Pindahkan {0} aset ke Sampah?', picked.size)} confirmLabel={$t('Pindahkan ke Sampah')}
          message={$t('Aset akan bisa dipulihkan dari Sampah selama 30 hari. Aset yang masih dipakai template, komponen, atau project pengguna akan dilewati, dan Anda akan diberi tahu mana saja.')}
          onConfirm={bulkTrash} onClose={() => setConfirmBulk(false)} />
      )}
      {result && (
        <Modal title={$t('Sebagian aset dilewati')} onClose={() => setResult(null)} width="max-w-lg">
          <p className={`mb-3 text-sm ${TEXT}`}>
            {result.moved} {$t('aset dipindahkan ke Sampah.')} {result.blocked.length} {$t('aset tidak bisa dipindahkan karena masih dipakai:')}
          </p>
          <ul className="max-h-72 space-y-2 overflow-auto pr-1">
            {result.blocked.slice(0, 50).map((b) => (
              <li key={b.id} className="rounded-lg bg-[#f4f6fc] px-3 py-2">
                <p className={`truncate text-sm font-semibold ${TEXT}`}>{b.name}</p>
                <p className={`text-xs ${MUTED}`}>{b.message}</p>
              </li>
            ))}
          </ul>
          {result.blocked.length > 50 && <p className={`mt-2 text-xs ${MUTED}`}>{$t('…dan')} {result.blocked.length - 50} {$t('aset lainnya.')}</p>}
          <div className="mt-5 flex justify-end"><button onClick={() => setResult(null)} className={BTN_PRIMARY}>{$t('Mengerti')}</button></div>
        </Modal>
      )}
      {edit && <EditDialog asset={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); notify($t('Aset diperbarui')); reload(); }} />}
      {del && (
        <ConfirmModal title={$t('Pindahkan ke Sampah?')} confirmLabel={$t('Pindahkan ke Sampah')} message={$t('"{0}" akan dipindahkan ke Sampah dan bisa dipulihkan selama 30 hari. Aset yang masih dipakai template, komponen, atau project pengguna tidak bisa dipindahkan.', del.name)}
          onConfirm={() => remove(del)} onClose={() => setDel(null)} />
      )}
    </div>
  );
}

function Thumb({ a }: { a: AdminAsset }) {
  const [failed, setFailed] = useState(false);
  if (a.kind === 'image' && !failed) {
    return (
      <div className="flex h-36 items-center justify-center overflow-hidden rounded-t-2xl bg-size-[16px_16px] bg-[#f4f6fc] bg-[conic-gradient(#e9edf7_25%,transparent_25%_50%,#e9edf7_50%_75%,transparent_75%)]">
        <img src={assetUrl(a.id)} alt={a.name} loading="lazy" onError={() => setFailed(true)} className="max-h-full max-w-full object-contain" />
      </div>
    );
  }
  const Icon = a.kind === 'font' ? Type : a.kind === 'script' ? FileCode : FileText;
  return (
    <div className="flex h-36 flex-col items-center justify-center gap-2 rounded-t-2xl bg-[#f4f6fc] text-[#6b7590]">
      <Icon size={30} />
      <span className="text-xs font-semibold uppercase tracking-wide">{a.name.split('.').pop()}</span>
    </div>
  );
}

// Status tampil di tab Aset pengguna, lengkap dengan alasannya
function visibility(a: AdminAsset): { label: string; tone: 'green' | 'blue' | 'gray' } {
  if (a.is_public === true) return { label: $t('Ditampilkan'), tone: 'green' };
  if (a.is_public === false) return { label: $t('Disembunyikan'), tone: 'gray' };
  if (a.visible) return { label: $t('Tampil (template terbit)'), tone: 'green' };
  return { label: a.template_name ? $t('Tersembunyi (template draf)') : $t('Tersembunyi'), tone: 'gray' };
}

type CardProps = { a: AdminAsset; picked: boolean; onPick: () => void; onCopy: () => void; onEdit: () => void; onDelete: () => void; onToggle: () => void };

function AssetCard({ a, picked, onPick, onCopy, onEdit, onDelete, onToggle }: CardProps) {
  const vis = visibility(a);
  return (
    <Card className={`relative ${picked ? 'ring-2 ring-[#4f46e5]' : ''}`}>
      <label className="absolute left-2.5 top-2.5 z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-white/95 shadow ring-1 ring-[#dfe4f0]">
        <input type="checkbox" checked={picked} onChange={onPick} aria-label={$t('Pilih {0}', a.name)} className="h-4 w-4 accent-[#4f46e5]" />
      </label>
      <Thumb a={a} />
      <div className="p-3.5">
        <div className="flex items-start justify-between gap-2">
          <p title={a.name} className={`min-w-0 flex-1 truncate pt-1 text-sm font-semibold ${TEXT}`}>{a.name}</p>
          <div className="flex shrink-0 items-center">
            <button onClick={onDelete} aria-label={$t('Pindahkan {0} ke Sampah', a.name)} title={$t('Pindahkan ke Sampah')}
              className={`flex h-8 w-8 items-center justify-center rounded-lg text-[#5d6882] hover:bg-red-50 hover:text-red-600 ${FOCUS}`}>
              <Trash2 size={16} />
            </button>
            <RowMenu label={$t('Opsi {0}', a.name)} items={[
              { label: $t('Salin alamat'), icon: Link2, onClick: onCopy },
              { label: $t('Unduh'), icon: Download, onClick: () => window.open(assetUrl(a.id), '_blank', 'noopener') },
              { label: a.visible ? $t('Sembunyikan dari pengguna') : $t('Tampilkan ke pengguna'), icon: a.visible ? EyeOff : Eye, onClick: onToggle },
              { label: $t('Ubah nama, kategori & sumber'), icon: Pencil, onClick: onEdit },
              { label: $t('Pindahkan ke Sampah'), icon: Trash2, danger: true, onClick: onDelete },
            ]} />
          </div>
        </div>
        <p className={`mt-0.5 text-xs ${MUTED}`}>
          {formatBytes(a.size)}{a.width && a.height ? ` • ${a.width}×${a.height}` : ''}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Pill tone={a.template_name ? 'blue' : 'gray'}>{a.template_name ?? $t('Tanpa template')}</Pill>
          <Pill tone={vis.tone}>{vis.label}</Pill>
        </div>
        {a.credit && <p title={a.credit} className={`mt-2 truncate text-[11px] ${MUTED}`}>{a.credit}</p>}
      </div>
    </Card>
  );
}

function EditDialog({ asset, onClose, onSaved }: { asset: AdminAsset; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(asset.name);
  const [credit, setCredit] = useState(asset.credit ?? '');
  const [category, setCategory] = useState<AssetCategory>(asset.category ?? 'foto');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await adm('/assets/' + asset.id, { method: 'PATCH', body: { name, credit, ...(asset.kind === 'image' ? { category } : {}) } });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : $t('Gagal menyimpan'));
      setBusy(false);
    }
  };

  return (
    <Modal title={$t('Ubah aset')} onClose={onClose} busy={busy}>
      <form onSubmit={save}>
        <Field label={$t('Nama berkas')}><input autoFocus required maxLength={150} value={name} onChange={(e) => setName(e.target.value)} className={INPUT} /></Field>
        {asset.kind === 'image' && (
          <Field label={$t('Kategori')}>
            <SelectBox label={$t('Kategori')} value={category} onChange={(v) => setCategory(v as AssetCategory)} options={CATEGORY_OPTIONS} />
          </Field>
        )}
        <Field label={$t('Sumber atau lisensi (opsional)')}><input maxLength={500} value={credit} onChange={(e) => setCredit(e.target.value)} className={INPUT} /></Field>
        {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className={`${BTN_LIGHT} border border-[#dfe4f0]`}>{$t('Batal')}</button>
          <button type="submit" disabled={busy || !name.trim()} className={BTN_PRIMARY}>{busy ? $t('Menyimpan...') : $t('Simpan')}</button>
        </div>
      </form>
    </Modal>
  );
}