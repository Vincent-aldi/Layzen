import { useState } from 'react';
import type { FormEvent } from 'react';
import { X } from 'lucide-react';
import { api } from '../../api';
import { TEMPLATE_CATEGORIES } from '../../editor/templateTypes';
import type { TemplateItem } from '../../editor/templateTypes';
import { $t } from '../../i18n/index';

interface Props {
  initial?: TemplateItem; // kosong = membuat template baru
  onClose: () => void;
  onSaved: (t: TemplateItem, created: boolean) => void;
}

const field =
  'w-full rounded-lg border border-[#2b2f55] bg-[#0a0d17] px-3 text-sm text-white outline-none placeholder:text-white/40 focus:border-[#7b5cf5]';

export default function TemplateInfoDialog({ initial, onClose, onSaved }: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState(initial?.category ?? 'Lainnya');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const body = { name, category, description };
    try {
      if (initial) {
        const meta = await api<Partial<TemplateItem>>('/admin/templates/' + initial.id, {
          method: 'PUT',
          body,
          admin: true,
        });
        onSaved({ ...initial, ...meta }, false);
      } else {
        const row = await api<TemplateItem>('/admin/templates', { method: 'POST', body, admin: true });
        onSaved(row, true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : $t('Gagal menyimpan'));
      setBusy(false);
    }
  };

  return (
    <div
      className="chrome fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={() => !busy && onClose()}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !busy) onClose();
      }}
    >
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-label={initial ? $t('Info template') : $t('Template baru')}
        className="w-full max-w-md rounded-xl border border-[#2b2f55] bg-[#10132a] p-6 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-base font-semibold">{initial ? $t('Info template') : $t('Template baru')}</h2>
          <button type="button" onClick={onClose} disabled={busy} aria-label={$t('Tutup')} className="text-white/60 hover:text-white">
            <X size={18} />
          </button>
        </div>

        <label className="mb-1 block text-xs text-white/70" htmlFor="tpl-name">{$t('Nama')}</label>
        <input
          id="tpl-name"
          autoFocus
          className={`${field} mb-4 h-10`}
          value={name}
          maxLength={100}
          onChange={(e) => setName(e.target.value)}
          placeholder={$t('mis. Landing Page Restoran')}
          required
        />

        <label className="mb-1 block text-xs text-white/70" htmlFor="tpl-cat">{$t('Kategori')}</label>
        <select
          id="tpl-cat"
          className={`${field} mb-4 h-10`}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {TEMPLATE_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <label className="mb-1 block text-xs text-white/70" htmlFor="tpl-desc">{$t('Deskripsi (opsional)')}</label>
        <textarea
          id="tpl-desc"
          className={`${field} mb-1 h-24 resize-none py-2`}
          value={description}
          maxLength={300}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={$t('Satu atau dua kalimat tentang isi template ini')}
        />
        <p className="mb-4 text-right text-[11px] text-white/40">{description.length}/300</p>

        {error && (
          <p role="alert" className="mb-3 rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-400">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-9 rounded-md border border-white/20 px-4 text-sm hover:bg-white/5"
          >
            {$t('Batal')}
          </button>
          <button
            type="submit"
            disabled={busy || !name.trim()}
            className="h-9 rounded-md bg-[#7b5cf5] px-4 text-sm font-medium hover:bg-[#6d4df2] disabled:opacity-50"
          >
            {busy ? $t('Menyimpan...') : initial ? $t('Simpan') : $t('Buat dan buka editor')}
          </button>
        </div>
      </form>
    </div>
  );
}
