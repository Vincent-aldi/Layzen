import type { CSSProperties } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { ProjectItem } from './projectsStore';
import { formatBytes, timeAgo } from './format';
import { CardMenu } from './ui';
import { FOCUS } from './dashStyles';
import type { MenuItem } from './ui';
import { ProjectPreview } from './ProjectPreview';
import { $t } from '../i18n/index';

interface CardProps {
  project: ProjectItem;
  onOpen: (id: number) => void;
  menu: (p: ProjectItem) => MenuItem[];
  compact?: boolean;
  delay?: number;
}

export function ProjectCard({ project: p, onOpen, menu, compact = false, delay = 0 }: CardProps) {
  return (
    <article
      className="dash-in group overflow-hidden rounded-2xl border border-edge bg-panel shadow-[0_1px_3px_rgba(16,24,40,0.07)] transition duration-300 hover:-translate-y-1 hover:border-accent/50 hover:shadow-[0_14px_30px_-14px_rgba(79,70,229,0.4)]"
      style={{ '--d': `${delay}ms` } as CSSProperties}
    >
      <div className={`relative overflow-hidden bg-raised ${compact ? 'aspect-2/1' : 'aspect-5/3'}`}>
        <button
          onClick={() => onOpen(p.id)}
          aria-label={$t('Buka {0}', p.project_name)}
          className={`block h-full w-full transition-transform duration-500 group-hover:scale-105 ${FOCUS}`}
        >
          <ProjectPreview id={p.id} version={p.updated_at} ratio={compact ? 0.5 : 6.0} />
        </button>
        <div className="absolute right-3 top-3 flex items-center gap-2">
          {p.category && !compact && (
            <span className="rounded-lg bg-black/60 px-2.5 py-1 text-xs text-white backdrop-blur">{p.category}</span>
          )}
          <CardMenu items={menu(p)} label={$t('Opsi {0}', p.project_name)} />
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="truncate text-base font-semibold">{p.project_name}</h3>
          {!compact && (
            <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> {$t('Tersimpan')}
            </span>
          )}
        </div>
        <p className="mt-1 font-mono text-xs text-muted">
          diubah {timeAgo(p.updated_at)}{!compact && ` • ${formatBytes(p.size_bytes)}`}
        </p>
        <button
          onClick={() => onOpen(p.id)}
          className={`mt-4 inline-flex items-center gap-2 text-sm text-ink/90 transition hover:text-accent ${FOCUS}`}
        >
          <ArrowUpRight size={14} /> {$t('Buka editor')}
        </button>
      </div>
    </article>
  );
}

export function ProjectRow({ project: p, onOpen, menu }: Omit<CardProps, 'compact' | 'delay'>) {
  return (
    <article className="dash-in flex items-center gap-4 rounded-xl border border-edge bg-panel p-3 transition hover:border-accent/50">
      <button onClick={() => onOpen(p.id)} aria-label={$t('Buka {0}', p.project_name)}
        className={`h-16 w-28 shrink-0 overflow-hidden rounded-lg ${FOCUS}`}>
        <ProjectPreview id={p.id} version={p.updated_at} ratio={0.57} />
      </button>
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-sm font-semibold">{p.project_name}</h3>
        <p className="mt-0.5 font-mono text-xs text-muted">
          diubah {timeAgo(p.updated_at)} • {formatBytes(p.size_bytes)}
          {p.category && ` • ${p.category}`}
        </p>
      </div>
      <span className="hidden items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] text-emerald-700 sm:flex">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" /> {$t('Tersimpan')}
      </span>
      <button onClick={() => onOpen(p.id)} className={`hidden items-center gap-1.5 text-sm hover:text-accent md:inline-flex ${FOCUS}`}>
        {$t('Buka editor')} <ArrowUpRight size={14} />
      </button>
      <CardMenu items={menu(p)} label={$t('Opsi {0}', p.project_name)} />
    </article>
  );
}
