import { useState } from 'react';
import type { DragEvent, FormEvent, ReactNode } from 'react';
import { CircleCheck, FileArchive, Image as ImageIcon, Link2, LoaderCircle, PencilRuler, Puzzle, TriangleAlert, Upload } from 'lucide-react';
import { TEMPLATE_CATEGORIES } from '../editor/templateTypes';
import TemplatePreview from '../editor/TemplatePreview';
import { adm } from './adminApi';
import { BTN_LIGHT, BTN_PRIMARY, FOCUS, INPUT, MUTED, TEXT } from './adminStyles';
import { templateFromUrl } from './importUrl';
import { templateFromZip } from './importZip';
import type { TemplateDraft } from './templateImport';
import type { AdminTemplate } from './types';
import { formatBytes } from './format';
import { Field, Modal } from './ui';
import { $t, LOCALE } from '../i18n/index';

type Tab = 'blank' | 'url' | 'zip';

const TABS: { id: Tab; label: string; icon: typeof Link2 }[] = [
  { id: 'blank', label: $t('Buat sendiri'), icon: PencilRuler },
  { id: 'url', label: $t('Dari link'), icon: Link2 },
  { id: 'zip', label: $t('Dari ZIP'), icon: FileArchive },
];

export default function AddTemplateDialog({
  onClose, onCreated, initialTab = 'blank',
}: { onClose: () => void; onCreated: (t: AdminTemplate) => void; initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('Lainnya');
  const [description, setDescription] = useState('');
  const [credit, setCredit] = useState('');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [draft, setDraft] = useState<TemplateDraft | null>(null);
  const [picked, setPicked] = useState<Record<string, { on: boolean; name: string }>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const switchTab = (t: Tab) => {
    if (busy || t === tab) return;
    setTab(t);
    setDraft(null);
    setError('');
  };

  const process = async () => {
    setBusy(true);
    setError('');
    try {
      const d = tab === 'url' ? await templateFromUrl(url) : await templateFromZip(file as File);
      setDraft(d);
      setPicked(Object.fromEntries(d.components.map((c) => [c.key, { on: true, name: c.name }])));
      setName((n) => (n.trim() ? n : d.suggestedName));
    } catch (e) {
      setError(e instanceof Error ? e.message : $t('Gagal mengimpor.'));
    } finally {
      setBusy(false);
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body: Record<string, unknown> = { name, category, description };
      if (credit.trim()) body.credit = credit.trim();
      if (draft) {
        body.structure = draft.payload;
        body.source_type = draft.sourceType;
        if (draft.sourceUrl) body.source_url = draft.sourceUrl;
        if (draft.assets.length) body.assets = draft.assets.map(({ key, name: n, data, width, height }) => ({ key, name: n, data, width, height }));
        const chosen = draft.components.filter((c) => picked[c.key]?.on && picked[c.key].name.trim());
        if (chosen.length) {
          body.components = chosen.map((c) => ({ name: picked[c.key].name.trim().slice(0, 100), type: c.type, description: c.description, structure: c.structure }));
        }
      }
      onCreated(await adm<AdminTemplate>('/templates', { method: 'POST', body }));
    } catch (err) {
      setError(err instanceof Error ? err.message : $t('Gagal menyimpan'));
      setBusy(false);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) setFile(f);
  };

  const fields: ReactNode = (
    <>
      <Field label={$t('Nama template')}>
        <input autoFocus={tab === 'blank' || !!draft} required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
      </Field>
      <Field label={$t('Kategori')}>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={INPUT}>
          {TEMPLATE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </Field>
      <Field label={$t('Deskripsi (opsional)')}>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} rows={3} className={`${INPUT} h-auto resize-none py-2`} />
      </Field>
      {tab !== 'blank' && (
        <Field label={$t('Sumber atau lisensi (opsional)')} hint={$t('Misalnya pembuat asli dan jenis lisensinya. Template seperti HTML5 UP mewajibkan atribusi. Dicatat juga pada setiap aset.')}>
          <input maxLength={500} value={credit} onChange={(e) => setCredit(e.target.value)} placeholder={$t('Contoh: HTML5 UP, lisensi CC BY 3.0')} className={INPUT} />
        </Field>
      )}
    </>
  );

  const errorBox = error && <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>;

  return (
    <Modal title={$t('Tambah template')} onClose={onClose} busy={busy} width="max-w-2xl">
      <div role="tablist" aria-label={$t('Cara menambah template')} className="mb-5 grid grid-cols-3 gap-1 rounded-xl bg-[#f4f6fc] p-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} role="tab" aria-selected={tab === id} disabled={busy} onClick={() => switchTab(id)}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${FOCUS} ${tab === id ? 'bg-white text-[#4f46e5] shadow-sm' : `${MUTED} hover:text-[#0f1a36]`}`}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {tab === 'blank' && (
        <form onSubmit={save}>
          {fields}
          <p className={`mb-1 text-xs ${MUTED}`}>{$t('Template baru berstatus draf dan langsung dibuka di editor untuk diisi.')}</p>
          {errorBox}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={onClose} disabled={busy} className={`${BTN_LIGHT} border border-[#dfe4f0]`}>{$t('Batal')}</button>
            <button type="submit" disabled={busy || !name.trim()} className={BTN_PRIMARY}>{busy ? $t('Menyimpan...') : $t('Buat & buka editor')}</button>
          </div>
        </form>
      )}

      {tab !== 'blank' && !draft && (
        <div>
          {tab === 'url' ? (
            <Field label={$t('Link halaman')} hint={$t('Halaman HTML yang terbuka untuk umum. Situs yang dirender penuh oleh JavaScript sering menghasilkan import yang kosong atau berantakan.')}>
              <input type="url" autoFocus value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://contoh.com/landing"
                onKeyDown={(e) => { if (e.key === 'Enter' && url.trim() && !busy) { e.preventDefault(); void process(); } }}
                className={INPUT} />
            </Field>
          ) : (
            <div>
              <label onDragOver={(e) => e.preventDefault()} onDrop={onDrop}
                className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#cfd6ea] bg-[#f8f9fe] px-4 py-8 text-center transition hover:border-[#4f46e5] hover:bg-[#f1f2ff] ${FOCUS}`}>
                <Upload size={22} className="text-[#4f46e5]" />
                <span className={`text-sm font-medium ${TEXT}`}>{file ? file.name : $t('Pilih berkas ZIP atau tarik ke sini')}</span>
                <span className={`text-xs ${MUTED}`}>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : $t('Harus memuat index.html. Maksimal 15 MB.')}</span>
                <input type="file" accept=".zip,application/zip" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              </label>
              <p className={`mt-2 text-xs ${MUTED}`}>{$t('File CSS dan gambar (PNG, JPG, GIF, WebP, SVG) di dalam ZIP ikut dibaca.')}</p>
            </div>
          )}

          <p className={`mt-1 text-xs ${MUTED}`}>{$t('Pastikan Anda berhak memakai desain yang diimport. Hasilnya disimpan sebagai draf dan bisa dirapikan di editor sebelum diterbitkan.')}</p>
          {errorBox}
          {busy && (
            <p role="status" className="mt-3 flex items-center gap-2 text-sm text-[#4f46e5]">
              <LoaderCircle size={16} className="animate-spin" /> {$t('Memproses halaman, ini bisa memakan waktu beberapa detik...')}
            </p>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={onClose} disabled={busy} className={`${BTN_LIGHT} border border-[#dfe4f0]`}>{$t('Batal')}</button>
            <button type="button" onClick={() => void process()} disabled={busy || (tab === 'url' ? !url.trim() : !file)} className={BTN_PRIMARY}>
              {busy ? $t('Memproses...') : $t('Proses & pratinjau')}
            </button>
          </div>
        </div>
      )}

      {tab !== 'blank' && draft && (
        <form onSubmit={save}>
          <div className="overflow-hidden rounded-xl ring-1 ring-[#e6eaf3]">
            <TemplatePreview structure={draft.node} ratio={0.5} />
          </div>
          <p className="mt-3 flex items-center gap-2 text-sm font-medium text-emerald-700">
            <CircleCheck size={16} /> {draft.count.toLocaleString(LOCALE)} {$t('elemen berhasil dikonversi')}
          </p>
          {draft.assets.length > 0 && <AssetSummary assets={draft.assets} />}
          {draft.components.length > 0 && <ComponentPicker items={draft.components} picked={picked} onChange={setPicked} disabled={busy} />}
          {draft.warnings.length > 0 && (
            <div className="mt-3 max-h-36 overflow-auto rounded-lg bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900">
              <p className="mb-1 flex items-center gap-1.5 font-semibold"><TriangleAlert size={14} /> {$t('Perlu diperhatikan')}</p>
              <ul className="list-disc space-y-0.5 pl-5">{draft.warnings.map((m) => <li key={m}>{m}</li>)}</ul>
            </div>
          )}
          <div className="mt-4">{fields}</div>
          {errorBox}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => { setDraft(null); setError(''); }} disabled={busy} className={`${BTN_LIGHT} border border-[#dfe4f0]`}>{$t('Ganti sumber')}</button>
            <button type="submit" disabled={busy || !name.trim()} className={BTN_PRIMARY}>{busy ? $t('Menyimpan...') : $t('Simpan sebagai draf & buka editor')}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}

const KIND_LABEL: Record<string, string> = { image: 'gambar', font: 'font', script: 'JavaScript', style: 'CSS' };

function AssetSummary({ assets }: { assets: TemplateDraft['assets'] }) {
  const counts: Record<string, number> = {};
  let bytes = 0;
  for (const a of assets) {
    counts[a.kind] = (counts[a.kind] ?? 0) + 1;
    bytes += a.size;
  }
  return (
    <p className={`mt-2 flex items-start gap-2 text-sm ${TEXT}`}>
      <ImageIcon size={16} className="mt-0.5 shrink-0 text-[#4f46e5]" />
      <span>
        {assets.length} {$t('aset ikut disimpan (')}{formatBytes(bytes)}):{' '}
        {Object.entries(counts).map(([k, n]) => `${n} ${KIND_LABEL[k] ?? k}`).join(', ')}.
        <span className={`block text-xs ${MUTED}`}>{$t('Bisa dilihat dan dikelola di Pustaka Komponen, tab Aset.')}</span>
      </span>
    </p>
  );
}

function ComponentPicker({ items, picked, onChange, disabled }: {
  items: TemplateDraft['components'];
  picked: Record<string, { on: boolean; name: string }>;
  onChange: (p: Record<string, { on: boolean; name: string }>) => void;
  disabled: boolean;
}) {
  const chosen = items.filter((c) => picked[c.key]?.on).length;
  const setAll = (on: boolean) => onChange(Object.fromEntries(items.map((c) => [c.key, { ...picked[c.key], on }])));
  const patch = (key: string, p: Partial<{ on: boolean; name: string }>) => onChange({ ...picked, [key]: { ...picked[key], ...p } });

  return (
    <fieldset disabled={disabled} className="mt-4 rounded-xl border border-[#e6eaf3] p-3">
      <legend className={`flex items-center gap-1.5 px-1 text-sm font-semibold ${TEXT}`}><Puzzle size={15} className="text-[#4f46e5]" /> {$t('Komponen terdeteksi (')}{items.length})</legend>
      <p className={`mb-2 text-xs ${MUTED}`}>
        {$t('Navbar, hero, kartu, footer, dan tombol dari halaman ini. Disimpan sebagai')} <b>draf</b> {$t('di Manajemen Komponen dan baru tampil ke pengguna setelah Anda menayangkannya. Pengenalan otomatis bisa keliru, jadi tinjau dulu.')}
      </p>
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className={MUTED}>{chosen} dari {items.length} dipilih</span>
        <span className="flex gap-3">
          <button type="button" onClick={() => setAll(true)} className="text-[#4f46e5] hover:underline">{$t('Pilih semua')}</button>
          <button type="button" onClick={() => setAll(false)} className="text-[#4f46e5] hover:underline">{$t('Kosongkan')}</button>
        </span>
      </div>
      <ul className="max-h-72 space-y-2 overflow-auto pr-1">
        {items.map((c) => {
          const st = picked[c.key] ?? { on: false, name: c.name };
          return (
            <li key={c.key} className={`flex items-center gap-3 rounded-lg border p-2 ${st.on ? 'border-[#c7c9f5] bg-[#f6f6ff]' : 'border-[#e6eaf3]'}`}>
              <input type="checkbox" checked={st.on} onChange={(e) => patch(c.key, { on: e.target.checked })} aria-label={$t('Simpan {0}', c.name)} className="h-4 w-4 shrink-0 accent-[#4f46e5]" />
              <div className="pointer-events-none w-28 shrink-0 overflow-hidden rounded-md ring-1 ring-[#e6eaf3]">
                <TemplatePreview structure={c.preview ?? c.structure} ratio={0.6} />
              </div>
              <div className="min-w-0 flex-1">
                <input value={st.name} maxLength={100} onChange={(e) => patch(c.key, { name: e.target.value })} aria-label={$t('Nama untuk {0}', c.name)} disabled={!st.on}
                  className="h-8 w-full rounded-md border border-[#dfe4f0] bg-white px-2 text-sm text-[#0f1a36] outline-none focus:border-[#4f46e5] disabled:bg-[#f4f6fc] disabled:text-[#8a93ad]" />
                <p className={`mt-1 text-xs ${MUTED}`}>{c.type} • {c.nodes} elemen</p>
              </div>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
