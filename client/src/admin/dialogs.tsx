import { useState } from 'react';
import type { FormEvent } from 'react';
import { importHtml } from '../editor/htmlImport';
import { TEMPLATE_CATEGORIES } from '../editor/templateTypes';
import TemplatePreview from '../editor/TemplatePreview';
import type { Node } from '../editor/types';
import { adm } from './adminApi';
import { BTN_DANGER, BTN_LIGHT, BTN_PRIMARY, COMPONENT_STATUS, COMPONENT_TYPES, INPUT, MUTED } from './adminStyles';
import { Field, Modal } from './ui';
import type { AdminComponent, AdminTemplate } from './types';
import { $t } from '../i18n/index';

export function PreviewModal({ title, structure, onClose }: { title: string; structure: Node; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose} width="max-w-3xl">
      <div className="relative h-[60vh] overflow-hidden rounded-xl ring-1 ring-[#e6eaf3]">
        <TemplatePreview structure={structure} fit="content" />
      </div>
    </Modal>
  );
}

/* Komponen tambah / ubah */
export function ComponentDialog({
  initial, startWithImport = false, onClose, onSaved, onDeleted,
}: {
  initial?: AdminComponent; startWithImport?: boolean; onClose: () => void;
  onSaved: (c: AdminComponent, created: boolean) => void; onDeleted?: (c: AdminComponent) => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [type, setType] = useState(initial?.type ?? 'Lainnya');
  const [status, setStatus] = useState<string>(initial?.status === 'live' ? 'live' : 'draft');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [html, setHtml] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      let structure: Node | undefined;
      if (html.trim()) {
        const r = await importHtml(html);
        structure = { id: 'root', type: 'container', name: 'Komponen', styles: {}, children: [r.node] };
      }
      const body = { name, type, status, description, ...(structure ? { structure } : {}) };
      if (initial) {
        const row = await adm<AdminComponent>('/components/' + initial.id, { method: 'PUT', body });
        onSaved(row, false);
      } else {
        const row = await adm<AdminComponent>('/components', { method: 'POST', body });
        onSaved(row, true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : $t('Gagal menyimpan'));
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!initial) return;
    setBusy(true);
    try {
      await adm('/components/' + initial.id, { method: 'DELETE' });
      onDeleted?.(initial);
    } catch (err) {
      setError(err instanceof Error ? err.message : $t('Gagal menghapus'));
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  return (
    <Modal title={initial ? $t('Ubah komponen') : startWithImport ? $t('Impor komponen') : $t('Tambah komponen')} onClose={onClose} width="max-w-lg" busy={busy}>
      <form onSubmit={submit}>
        <Field label={$t('Nama komponen')}>
          <input autoFocus required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className={INPUT} placeholder={$t('Contoh: Hero Split Screen')} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={$t('Kategori')}>
            <select value={type} onChange={(e) => setType(e.target.value)} className={INPUT}>
              {COMPONENT_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label={$t('Status')}>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={INPUT}>
              {Object.entries(COMPONENT_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
        </div>
        <Field label={$t('Deskripsi (opsional)')}>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} rows={2}
            className={`${INPUT} h-auto resize-none py-2`} placeholder={$t('Satu atau dua kalimat tentang komponen ini')} />
        </Field>
        <Field label={initial ? $t('Ganti isi dengan HTML (opsional)') : $t('Isi komponen: tempel HTML (opsional)')}
          hint={$t('Mendukung HTML dengan class Tailwind, misalnya dari HyperUI. Kosong = komponen kosong (atau isi lama dipertahankan).')}>
          <textarea value={html} onChange={(e) => setHtml(e.target.value)} rows={startWithImport ? 7 : 4} spellCheck={false}
            className={`${INPUT} h-auto resize-y py-2 font-mono text-xs`} placeholder={$t('<section class="...">...</section>')} />
        </Field>
        {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
        <div className="mt-5 flex items-center justify-between gap-2">
          {initial ? (
            confirmDelete ? (
              <span className="flex items-center gap-2 text-sm">
                <span className={MUTED}>{$t('Pindahkan ke Sampah?')}</span>
                <button type="button" onClick={remove} disabled={busy} className={`${BTN_DANGER} h-9`}>{$t('Ya, pindahkan')}</button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} disabled={busy} className="text-sm font-medium text-red-600 hover:underline">{$t('Pindahkan ke Sampah')}</button>
            )
          ) : <span />}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} disabled={busy} className={`${BTN_LIGHT} border border-[#dfe4f0]`}>{$t('Batal')}</button>
            <button type="submit" disabled={busy || !name.trim()} className={BTN_PRIMARY}>{busy ? $t('Menyimpan...') : $t('Simpan')}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

/* Template: info */
export function TemplateDialog({
  initial, onClose, onSaved,
}: { initial?: AdminTemplate; onClose: () => void; onSaved: (t: AdminTemplate, created: boolean) => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState(initial?.category ?? 'Lainnya');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [credit, setCredit] = useState(initial?.credit ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const body = { name, category, description, credit };
    try {
      if (initial) {
        const meta = await adm<Partial<AdminTemplate>>('/templates/' + initial.id, { method: 'PUT', body });
        onSaved({ ...initial, ...meta }, false);
      } else {
        onSaved(await adm<AdminTemplate>('/templates', { method: 'POST', body }), true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : $t('Gagal menyimpan'));
      setBusy(false);
    }
  };

  return (
    <Modal title={initial ? $t('Info template') : $t('Template baru')} onClose={onClose} busy={busy}>
      <form onSubmit={submit}>
        <Field label={$t('Nama template')}>
          <input autoFocus required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
        </Field>
        <Field label={$t('Kategori')}>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={INPUT}>
            {TEMPLATE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label={$t('Deskripsi (opsional)')}>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} rows={3}
            className={`${INPUT} h-auto resize-none py-2`} />
        </Field>
        <Field label={$t('Sumber atau lisensi (opsional)')} hint={$t('Pembuat asli dan jenis lisensinya, misalnya HTML5 UP, CC BY 3.0. Tampil ke pengguna saat mereka membuka template, dan ikut dicatat pada aset template ini.')}>
          <input maxLength={500} value={credit} onChange={(e) => setCredit(e.target.value)} placeholder={$t('Contoh: HTML5 UP, lisensi CC BY 3.0')} className={INPUT} />
        </Field>
        {!initial && <p className={`mb-1 text-xs ${MUTED}`}>{$t('Template baru berstatus draf dan langsung dibuka di editor untuk diisi.')}</p>}
        {error && <p role="alert" className="mb-2 text-sm text-red-600">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className={`${BTN_LIGHT} border border-[#dfe4f0]`}>{$t('Batal')}</button>
          <button type="submit" disabled={busy || !name.trim()} className={BTN_PRIMARY}>{busy ? $t('Menyimpan...') : initial ? $t('Simpan') : $t('Buat & buka editor')}</button>
        </div>
      </form>
    </Modal>
  );
}
