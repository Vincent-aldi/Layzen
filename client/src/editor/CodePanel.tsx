import { useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Download, Files } from 'lucide-react';
import { useEditor } from './store';
import { useUi } from './uiStore';
import { IconBtn, inputCls } from './ui';
import { buildParts, emit } from './codegen/emit';
import { downloadCodeZip } from './codegen/download';
import { buildPage } from './generator';
import { minifyCss } from './minifyCss';
import { usePlatform } from '../platformStore';
import { downloadSiteZip } from './exportZip';
import { guideFor } from './codegen/guides';
import { DEFAULT_OPTIONS, TARGETS, type CodeOptions, type HtmlMode, type TargetId } from './codegen/types';
import { $t } from '../i18n/index';

const STORE_KEY = 'layzen.codeTarget';

function loadTarget(): TargetId {
  try {
    const v = localStorage.getItem(STORE_KEY) as TargetId | null;
    if (v && TARGETS.some((t) => t.id === v)) return v;
  } catch {
    /* penyimpanan browser bisa saja diblokir */
  }
  return 'html';
}

const base = (path: string) => path.split('/').pop() ?? path;
const MIME_ASSET = /\/api\/assets\/[0-9a-f]{8}-/;

function Check1({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted hover:text-ink">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-accent" />
      {label}
    </label>
  );
}

export default function CodePanel() {
  const design = useEditor((s) => s.design);
  const fonts = useEditor((s) => s.fonts);
  const projectName = useUi((s) => s.projectName);
  const minify = usePlatform((s) => s.platform.minifyCss);
  const pageCount = useEditor((s) => s.pages.length);

  const [target, setTargetState] = useState<TargetId>(loadTarget);
  const [opts, setOpts] = useState<CodeOptions>(DEFAULT_OPTIONS);
  const [fileIdx, setFileIdx] = useState(0);
  const [view, setView] = useState<'code' | 'guide'>('code');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const info = TARGETS.find((t) => t.id === target)!;
  const options = useMemo(() => ({ ...opts, title: projectName.trim() || $t('Website') }), [opts, projectName]);

  const parts = useMemo(
    () => buildParts(design, fonts, { ...options, minify }),
    [design, fonts, options, minify],
  );
  const out = useMemo(() => emit(target, parts, options), [target, parts, options]);
  const guide = useMemo(
    () => guideFor(target, options, out.files.map((f) => f.path)),
    [target, options, out.files],
  );

  const file = out.files[Math.min(fileIdx, out.files.length - 1)];
  const hasAssets = out.files.some((f) => MIME_ASSET.test(f.content));

  const setTarget = (t: TargetId) => {
    setTargetState(t);
    setFileIdx(0); // jumlah berkas berbeda tiap target
    try {
      localStorage.setItem(STORE_KEY, t);
    } catch {
      /* abaikan */
    }
  };
  const patch = (p: Partial<CodeOptions>) => {
    setOpts((o) => ({ ...o, ...p }));
    setFileIdx(0); // opsi seperti pisah komponen mengubah jumlah berkas
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      alert($t('Gagal menyalin. Izinkan akses clipboard di browser.'));
    }
  };

  const download = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await downloadCodeZip(target, parts, options);
    } catch (err) {
      console.error('Error downloading project:', err);
      alert($t('Gagal mengunduh project. Silakan coba lagi.'));
    } finally {
      setBusy(false);
    }
  };

  // Proyek banyak halaman: seluruh halaman sebagai HTML + CSS (<nama-berkas>.html), aset dipakai bersama
  const downloadSite = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const site = useEditor.getState().pageEntries().map(({ page, tree }) => {
        const b = buildPage(tree, fonts);
        return { slug: page.slug, title: page.name, html: b.html, css: minify ? minifyCss(b.css) : b.css, head: b.head };
      });
      await downloadSiteZip(site, projectName.trim() || 'Website');
    } catch (err) {
      console.error('Error downloading site:', err);
      alert($t('Gagal mengunduh semua halaman. Silakan coba lagi.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 border-b border-edge p-2">
        <select
          value={target}
          onChange={(e) => setTarget(e.target.value as TargetId)}
          className={`${inputCls} flex-1`}
          aria-label={$t('Ubah desain menjadi')}
        >
          {(['Web dasar', 'Framework'] as const).map((g) => (
            <optgroup key={g} label={g}>
              {TARGETS.filter((t) => t.group === g).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <IconBtn onClick={() => setView(view === 'guide' ? 'code' : 'guide')} title={$t('Panduan')} active={view === 'guide'}>
          <BookOpen size={16} />
        </IconBtn>
        <IconBtn onClick={copy} title={$t('Salin berkas ini')} disabled={view === 'guide'}>
          {copied ? <Check size={16} /> : <Copy size={16} />}
        </IconBtn>
        <IconBtn onClick={download} title={pageCount > 1 ? $t('Unduh ZIP (halaman ini saja)') : $t('Unduh ZIP')} disabled={busy}>
          <Download size={16} />
        </IconBtn>
        {pageCount > 1 && (
          <IconBtn onClick={downloadSite} title={$t('Unduh semua {0} halaman (HTML + CSS)', pageCount)} disabled={busy}>
            <Files size={16} />
          </IconBtn>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-edge px-3 py-2">
        <p className="w-full text-[11px] text-muted">{info.hint}</p>
        {target === 'html' && (
          <select
            value={opts.htmlMode}
            onChange={(e) => patch({ htmlMode: e.target.value as HtmlMode })}
            className="h-7 rounded-md border border-edge bg-app px-1.5 text-[11px] outline-none focus:border-accent"
            aria-label={$t('Bentuk HTML')}
          >
            <option value="pages">{$t('Halaman lengkap')}</option>
            <option value="single">{$t('Satu berkas (CSS di dalam)')}</option>
            <option value="fragment">{$t('Fragmen body saja')}</option>
          </select>
        )}
        {info.tsToggle && <Check1 label={$t('TypeScript')} checked={opts.typescript} onChange={(v) => patch({ typescript: v })} />}
        {info.splitToggle && <Check1 label={$t('Pisah komponen')} checked={opts.split} onChange={(v) => patch({ split: v })} />}
        <Check1 label={$t('Nama kelas rapi')} checked={opts.readableClasses} onChange={(v) => patch({ readableClasses: v })} />
      </div>

      {view === 'guide' ? (
        <div className="min-h-0 flex-1 overflow-auto p-3 text-[12px] leading-5">
          <p className="mb-3 text-muted">{guide.intro}</p>
          <ol className="space-y-3">
            {guide.steps.map((s, i) => (
              <li key={i}>
                <p className="font-medium text-ink">
                  {i + 1}. {s.title}
                </p>
                {s.body && <p className="mt-0.5 text-muted">{s.body}</p>}
                {s.code && (
                  <pre className="mt-1 overflow-auto rounded-md border border-edge bg-app p-2 font-mono text-[11px] leading-4 text-ink">
                    {s.code}
                  </pre>
                )}
              </li>
            ))}
          </ol>
          <p className="mb-1 mt-4 font-medium text-ink">{$t('Catatan')}</p>
          <ul className="list-disc space-y-1 pl-4 text-muted">
            {guide.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <div className="flex gap-1 overflow-x-auto border-b border-edge p-2">
            {out.files.map((f, i) => (
              <button
                key={f.path}
                onClick={() => setFileIdx(i)}
                title={f.path}
                className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium ${
                  file === f ? 'bg-raised text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                {base(f.path)}
              </button>
            ))}
          </div>
          <p className="truncate border-b border-edge px-3 py-1.5 font-mono text-[11px] text-muted" title={file.path}>
            {file.path}
          </p>
          {hasAssets && (
            <p className="border-b border-edge px-3 py-2 text-[11px] leading-4 text-muted">
              {$t('Desain ini memakai gambar dari pustaka aset. Gunakan Unduh ZIP agar gambarnya ikut. Kode yang disalin hanya berfungsi di dalam Layzen.')}
            </p>
          )}
          <pre className="m-0 min-h-0 flex-1 overflow-auto p-3 font-mono text-[12px] leading-5 text-ink">{file.content}</pre>
        </>
      )}
    </div>
  );
}