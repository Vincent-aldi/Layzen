import { useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import { importHtml } from '../editor/htmlImport';
import type { ImportResult } from '../editor/htmlImport';
import { useProjects } from './projectsStore';
import { BLANK } from './blank';
import { Dialog } from './ui';
import { FIELD, GHOST_BTN, PRIMARY_BTN } from './dashStyles';
import { $t } from '../i18n/index';

const MAX_FILE = 2 * 1024 * 1024;
const area =
  'w-full resize-y rounded-lg border border-edge bg-app p-3 font-mono text-xs leading-5 text-ink outline-none placeholder:text-muted focus:border-accent';

export default function ImportHtmlDialog({ onClose, onOpen }: { onClose: () => void; onOpen: (id: number) => void }) {
  const create = useProjects((s) => s.create);
  const [html, setHtml] = useState('');
  const [css, setCss] = useState('');
  const [tab, setTab] = useState<'html' | 'css'>('html');
  const [name, setName] = useState($t('Hasil impor'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ id: number; r: ImportResult } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const readFiles = async (files: FileList | null) => {
    if (!files) return;
    setError('');
    for (const f of Array.from(files)) {
      if (f.size > MAX_FILE) {
        setError($t('{0}: terlalu besar (maksimal 2 MB).', f.name));
        continue;
      }
      const text = await f.text();
      if (/\.css$/i.test(f.name)) {
        setCss((c) => (c.trim() ? `${c}\n\n${text}` : text));
        setTab('css');
      } else if (/\.(html?|txt)$/i.test(f.name)) {
        setHtml(text);
        setTab('html');
        if (name === $t('Hasil impor')) setName(f.name.replace(/\.[^.]+$/, '').slice(0, 60) || name);
      } else {
        setError($t('{0}: gunakan berkas .html atau .css.', f.name));
      }
    }
  };

  const run = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await importHtml(html, css);
      const root = { ...BLANK, styles: r.page ? { minHeight: '400px' } : BLANK.styles, children: [r.node] };
      const id = await create({ name, tree: root });
      if (r.notes.length === 0 && r.skipped.length === 0) onOpen(id);
      else setDone({ id, r });
    } catch (e) {
      setError(e instanceof Error ? e.message : $t('Gagal mengimpor.'));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    const { r } = done;
    return (
      <Dialog title={$t('Import selesai')} onClose={() => onOpen(done.id)} width="max-w-lg">
        <p className="text-sm font-medium">{$t('Berhasil:')} {r.count} {$t('elemen diimport ke proyek “')}{name}”.</p>
        {r.skipped.length > 0 && (
          <p className="mt-3 text-[13px] leading-5 text-amber-400">
            {$t('Elemen ini belum didukung dan dilewati:')} {r.skipped.join(', ')}.
          </p>
        )}
        {r.notes.length > 0 && (
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[13px] leading-5 text-amber-400">
            {r.notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
        )}
        <div className="mt-5 flex justify-end">
          <button onClick={() => onOpen(done.id)} className={PRIMARY_BTN}>{$t('Buka di editor')}</button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title={$t('Impor HTML / CSS')} onClose={() => !busy && onClose()} width="max-w-2xl">
      <p className="mb-3 text-[13px] leading-5 text-muted">
        {$t('Silakan tempel HTML dan CSS, atau unggah berkas .html dan .css.')}
      </p>

      <label htmlFor="imp-name" className="mb-1.5 block text-xs text-muted">{$t('Nama proyek')}</label>
      <input id="imp-name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} className={`${FIELD} mb-3 w-full`} />

      <div className="mb-2 flex items-center justify-between gap-3">
        <div role="tablist" className="flex gap-1 rounded-lg bg-app p-0.5">
          {(['html', 'css'] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
              className={`h-8 rounded-md px-4 text-[13px] font-medium transition ${tab === t ? 'bg-raised text-ink' : 'text-muted hover:text-ink'}`}>
              {t === 'html' ? $t('HTML') : $t('CSS')}
              {t === 'css' && css.trim() && <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-accent align-middle" />}
            </button>
          ))}
        </div>
        <button onClick={() => fileRef.current?.click()} className={`${GHOST_BTN} h-8 px-3 text-xs`}><FileUp size={14} /> {$t('Unggah berkas')}</button>
        <input ref={fileRef} type="file" multiple accept=".html,.htm,.css,.txt,text/html,text/css" className="hidden"
          onChange={(e) => { void readFiles(e.target.files); e.target.value = ''; }} />
      </div>

      {tab === 'html' ? (
        <textarea aria-label={$t('Kode HTML')} value={html} onChange={(e) => setHtml(e.target.value)} rows={11} spellCheck={false}
          placeholder={$t('<section class="hero">...</section>')} className={area} />
      ) : (
        <textarea aria-label={$t('Kode CSS')} value={css} onChange={(e) => setCss(e.target.value)} rows={11} spellCheck={false}
          placeholder=".hero { background: #0f172a; color: white; padding: 48px; }" className={area} />
      )}

      {error && <p role="alert" className="mt-3 text-xs text-red-400">{error}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button onClick={onClose} disabled={busy} className={GHOST_BTN}>{$t('Batal')}</button>
        <button onClick={run} disabled={busy || !html.trim() || !name.trim()} className={PRIMARY_BTN}>
          {busy ? $t('Memproses...') : $t('Impor & buka editor')}
        </button>
      </div>
    </Dialog>
  );
}
