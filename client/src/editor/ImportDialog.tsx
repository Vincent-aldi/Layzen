import { addFree } from './freeLayout';
import { useState } from 'react';
import { X, ExternalLink } from 'lucide-react';
import { useLibrary } from './libraryStore';
import { importHtml } from './htmlImport';
import type { ImportResult } from './htmlImport';
import { $t } from '../i18n/index';

const field =
  'w-full rounded-md border border-edge bg-app px-3 text-[13px] text-ink outline-none focus:border-accent';

export default function ImportDialog({ onClose }: { onClose: () => void }) {
  const saveToLibrary = useLibrary((s) => s.add);

  const [html, setHtml] = useState('');
  const [name, setName] = useState('Komponen HyperUI');
  const [save, setSave] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);

  const run = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await importHtml(html);
      addFree(r.node);
      if (save) saveToLibrary(name.trim() || 'Komponen HyperUI', r.node);
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : $t('Gagal mengimpor.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="chrome fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={() => !busy && onClose()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape' && !busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={$t('Impor HTML')}
        className="flex max-h-full w-full max-w-2xl flex-col rounded-xl border border-edge bg-panel text-ink shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-edge px-5 py-4">
          <h2 className="text-base font-semibold">{$t('Import HTML')}</h2>
          <button onClick={onClose} disabled={busy} aria-label={$t('Tutup')} className="text-muted hover:text-ink">
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto p-5">
          {result ? (
            <div className="text-sm leading-6">
              <p className="font-medium text-ink">
                {$t('Berhasil:')} {result.count} {$t('elemen ditambahkan ke canvas.')}
              </p>
              {save && <p className="mt-2 text-muted">{$t('Komponen juga tersimpan di “Komponen Saya” pada tab Elemen.')}</p>}
              {result.skipped.length > 0 && (
                <p className="mt-2 text-amber-400">
                  {$t('Elemen berikut belum didukung dan dilewati:')} {result.skipped.join(', ')}.
                </p>
              )}
            </div>
          ) : (
            <>
              <ol className="mb-4 list-decimal space-y-1 pl-5 text-[13px] leading-5 text-muted">
                <li>
                  {$t('Buka')}{' '}
                  <a
                    href="https://www.hyperui.dev/components"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-accent hover:underline"
                  >
                    hyperui.dev <ExternalLink size={12} />
                  </a>
                  {$t(', pilih komponen, lalu salin kodenya.')}
                </li>
                <li>{$t('Tempel di kolom bawah, lalu klik Impor. Butuh koneksi internet saat mengimpor.')}</li>
              </ol>

              <textarea
                autoFocus
                value={html}
                onChange={(e) => setHtml(e.target.value)}
                spellCheck={false}
                placeholder={$t('<section class="bg-white"> ... </section>')}
                className={`${field} h-56 resize-y py-2 font-mono text-xs leading-5`}
              />

              <div className="mt-4 flex flex-wrap items-center gap-4">
                <label className="flex cursor-pointer items-center gap-2 text-[13px]">
                  <input
                    type="checkbox"
                    checked={save}
                    onChange={(e) => setSave(e.target.checked)}
                    className="h-4 w-4 accent-accent"
                  />
                  {$t('Simpan ke Komponen Saya')}
                </label>
                {save && (
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    aria-label={$t('Nama komponen')}
                    maxLength={40}
                    className={`${field} h-8 w-56`}
                  />
                )}
              </div>

              {error && (
                <p role="alert" className="mt-4 rounded-md bg-red-500/10 px-3 py-2 text-[13px] text-red-400">
                  {error}
                </p>
              )}
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-edge px-5 py-3">
          {result ? (
            <button onClick={onClose} className="h-9 rounded-md bg-accent px-4 text-sm font-medium text-white">
              {$t('Tutup')}
            </button>
          ) : (
            <>
              <button
                onClick={onClose}
                disabled={busy}
                className="h-9 rounded-md border border-edge px-4 text-sm hover:bg-raised"
              >
                {$t('Batal')}
              </button>
              <button
                onClick={run}
                disabled={busy || !html.trim()}
                className="h-9 rounded-md bg-accent px-4 text-sm font-medium text-white disabled:opacity-50"
              >
                {busy ? $t('Mengimpor...') : $t('Impor')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
