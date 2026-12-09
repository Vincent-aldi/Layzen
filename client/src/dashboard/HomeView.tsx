import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { ArrowRight, ArrowUp, Code, Loader2, Plus, Sparkles, SquareDashed, Upload } from 'lucide-react';
import { useAuth } from '../authStore';
import { useDash } from './dashStore';
import { useProjects } from './projectsStore';
import { ProjectCard } from './ProjectCard';
import { useProjectActions } from './useProjectActions';
import { BUILTIN, starterTree, useCatalog, useUseTemplate } from './starterTemplates';
import { BLANK } from './blank';
import ImportHtmlDialog from './ImportHtmlDialog';
import { autoResponsive } from '../editor/autoResponsive';
import { Skeleton } from './ui';
import { FOCUS, PRIMARY_BTN } from './dashStyles';
import { CatalogPreview } from './ProjectPreview';
import { generatePageFromIdea, getAiStatus, resetLabel } from '../aiApi';
import type { Usage } from '../aiApi';
import { $t } from '../i18n/index';

export default function HomeView({ onOpen }: { onOpen: (id: number) => void }) {
  const user = useAuth((s) => s.user);
  const { setView, notify } = useDash();
  const { items, loaded, create } = useProjects();
  const catalog = useCatalog();
  const { use, busy } = useUseTemplate(onOpen);
  const { menu, dialogs } = useProjectActions(onOpen);

  const [idea, setIdea] = useState('');
  const [working, setWorking] = useState(false);
  const [importing, setImporting] = useState(false);
  const [aiOn, setAiOn] = useState(false);
  const [usage, setUsage] = useState<Usage | null>(null);

  const loadAi = () =>
    getAiStatus()
      .then((r) => {
        setAiOn(r.enabled);
        setUsage(r.usage);
      })
      .catch(() => setAiOn(false));

  useEffect(() => {
    loadAi();
  }, []);

  const exhausted = aiOn && !!usage && usage.remaining <= 0;

  const guard = async (fn: () => Promise<number>) => {
    setWorking(true);
    try {
      onOpen(await fn());
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal membuat proyek'));
      setWorking(false);
    }
  };

  const fromIdea = () => {
    const text = idea.trim();
    if (!text || exhausted) return;

    if (aiOn) {
      guard(async () => {
        try {
          const r = await generatePageFromIdea(text);
          return await create({ name: r.title, tree: autoResponsive(r.node) });
        } catch (e) {
          loadAi(); 
          throw e;
        }
      });
      return;
    }

    // AI belum aktif: halaman sederhana (judul, deskripsi, tombol)
    guard(() => create({
      name: text.slice(0, 60),
      tree: starterTree(text.slice(0, 80), $t('Mulai rancang halaman Anda dari sini.'), { bg: '#ffffff', ink: '#111827', accent: '#7c5cff' }),
    }));
  };

  const recent = items.slice(0, 3);

  return (
    <div>
      <div className="dash-in mb-8">
        <h1 className="text-[34px] font-semibold leading-tight tracking-tight">{$t('Halo,')} {user?.username}.</h1>
        <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-ink/80">
          {$t('Selamat datang kembali di Layzen. Mulai bangun website impianmu dengan mudah dan cepat.')}
        </p>
      </div>

      <div className="dash-in grid gap-4 lg:grid-cols-[1fr_250px]" style={{ '--d': '60ms' } as CSSProperties}>
        <section className="rounded-2xl border border-edge bg-panel p-5 shadow-[0_1px_3px_rgba(16,24,40,0.07)]">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/20 text-accent"><Sparkles size={18} /></span>
            <div className="flex-1">
              <h2 className="text-[15px] font-semibold">{$t('Mulai dari ide')}</h2>
              <p className="text-xs text-muted">{$t('Tuliskan ide websitemu, lalu proyek langsung dibuat di editor.')}</p>
            </div>
            <span className="rounded-full bg-accent/20 px-2.5 py-0.5 text-[11px] font-medium text-accent">{$t('Beta')}</span>
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-edge bg-app p-1.5 pl-4 focus-within:border-accent">
            <input
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fromIdea()}
              aria-label={$t('Ide website')}
              placeholder={$t('Contoh: website portofolio arsitek tropis dengan formulir konsultasi...')}
              className="h-9 min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-ink outline-none placeholder:text-muted"
            />
            <button onClick={fromIdea} disabled={!idea.trim() || working || exhausted} className={`${PRIMARY_BTN} h-9 shrink-0 px-3.5`}>
              {working && aiOn ? <><Loader2 size={14} className="animate-spin" /> {$t('Menyusun…')}</> : <>{$t('Buat konsep')} <ArrowUp size={14} /></>}
            </button>
          </div>   
          {aiOn && usage && (
            <p className={`mt-2 text-[11px] ${exhausted ? 'text-red-500' : 'text-muted'}`}>
              {working
                ? $t('AI sedang menyusun halaman, bisa sampai satu menit.')
                : exhausted
                  ? $t('Jatah AI hari ini habis (reset {0}). Anda tetap bisa memakai kanvas kosong atau template.', resetLabel(usage.resetAt))
                  : $t('Sisa {0} dari {1} penggunaan AI hari ini · reset {2}', usage.remaining, usage.limit, resetLabel(usage.resetAt))}
            </p>
          )}
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-edge bg-white p-5 text-[#14151c] shadow-[0_1px_3px_rgba(16,24,40,0.07)]">
          <div>
            <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg border border-[#14151c]/20"><SquareDashed size={18} /></span>
            <h2 className="text-[15px] font-semibold">{$t('Mulai dari kanvas kosong')}</h2>
            <p className="mt-0.5 text-xs text-[#14151c]/70">{$t('Atur ukuran halaman dan masuk langsung ke editor.')}</p>
          </div>
          <button
            onClick={() => guard(() => create({ name: $t('Tanpa judul'), tree: BLANK }))}
            disabled={working}
            className={`mt-4 inline-flex h-9 w-fit items-center gap-2 rounded-lg border border-[#14151c]/20 px-3 text-xs font-medium transition hover:bg-[#14151c]/5 disabled:opacity-50 ${FOCUS}`}
          >
            <ArrowRight size={13} /> {$t('Buka editor kosong')}
          </button>
        </section>
      </div>

      <section className="dash-in mt-4 rounded-2xl border border-edge bg-panel p-6 shadow-[0_1px_3px_rgba(16,24,40,0.07)]" style={{ '--d': '120ms' } as CSSProperties}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-edge bg-app text-accent"><Code size={20} /></span>
            <div>
              <h2 className="text-[15px] font-semibold">{$t('Import HTML / CSS')}</h2>
              <p className="max-w-sm text-xs text-muted">{$t('Tempel kode atau unggah berkas untuk diubah menjadi layer visual.')}</p>
            </div>
          </div>
          <button onClick={() => setImporting(true)} className={PRIMARY_BTN}>
            <Upload size={16} /> {$t('Import')}
          </button>
        </div>
      </section>

      <div className="mb-4 mt-10 flex items-center justify-between">
        <h2 className="text-xl font-semibold">{$t('Proyek terbaru')}</h2>
        <button onClick={() => setView('projects')} className={`inline-flex items-center gap-1.5 text-xs text-[#4c2ae7] hover:underline ${FOCUS}`}>
          {$t('Lihat semua proyek')} <ArrowRight size={13} />
        </button>
      </div>
      {!loaded ? (
        <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-52" />)}</div>
      ) : recent.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-edge px-6 py-10 text-center text-sm text-muted">
          {$t('Belum ada proyek. Mulai dari ide, kanvas kosong, atau template di bawah.')}
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {recent.map((p, i) => <ProjectCard key={p.id} project={p} onOpen={onOpen} menu={menu} compact delay={i * 70} />)}
        </div>
      )}

      <div className="mb-4 mt-10 flex items-center justify-between">
        <h2 className="text-xl font-semibold">{$t('Template awal')}</h2>
        <button onClick={() => setView('templates')} className={`inline-flex items-center gap-1.5 text-xs text-[#4c2ae7] hover:underline ${FOCUS}`}>
          {$t('Jelajahi galeri')} <ArrowRight size={13} />
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {(catalog.length ? catalog : BUILTIN).slice(0, 4).map((t) => (
          <button
            key={t.key}
            onClick={() => use(t)}
            disabled={busy !== null}
            aria-label={$t('Gunakan template {0}', t.name)}
            className={`group overflow-hidden rounded-xl ring-1 ring-edge bg-[#f6f6f4] text-left text-[#14151c] transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_36px_-16px_rgba(124,92,255,0.6)] disabled:opacity-60 ${FOCUS}`}
          >
            <div className="aspect-5/3 overflow-hidden bg-white"><CatalogPreview t={t} ratio={0.6} /></div>
            <div className="flex items-center justify-between gap-2 bg-white px-3 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="h-7 w-1 shrink-0 rounded-full" style={{ background: t.tone.accent }} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{t.name}</p>
                  <p className="font-mono text-[10px] text-[#14151c]/50">{t.tag}</p>
                </div>
              </div>
              <Plus size={16} className="shrink-0 text-accent transition-transform group-hover:rotate-90" />
            </div>
          </button>
        ))}
      </div>

      {dialogs}
      {importing && <ImportHtmlDialog onClose={() => setImporting(false)} onOpen={onOpen} />}
    </div>
  );
}