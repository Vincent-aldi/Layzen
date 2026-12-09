import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Ellipsis, Grid2x2, Rows3, Search, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Tone } from './starterTemplates';
import { FIELD, FOCUS, GHOST_BTN, PALETTE, PRIMARY_BTN } from './dashStyles';
import { createPortal } from 'react-dom';
import { $t } from '../i18n/index';

export function PageHeader({ title, desc, right }: { title: string; desc: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-start justify-between gap-6">
      <div className="max-w-xl">
        <h1 className="text-[34px] font-semibold leading-tight tracking-tight">{title}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-ink/80">{desc}</p>
      </div>
      {right}
    </div>
  );
}

export function Wireframe({ tone }: { tone: Tone }) {
  const { bg, ink, accent } = tone;
  return (
    <div aria-hidden className="relative h-full w-full overflow-hidden p-[7%]" style={{ background: bg }}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: ink }} />
          <span className="h-2 w-6 rounded-full" style={{ background: accent, opacity: 0.6 }} />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-5 rounded-full" style={{ background: ink, opacity: 0.2 }} />
          <span className="h-1.5 w-5 rounded-full" style={{ background: ink, opacity: 0.2 }} />
          <span className="h-2 w-7 rounded-full" style={{ background: accent }} />
        </div>
      </div>
      <div className="mt-[7%] flex gap-[6%]">
        <div className="flex flex-1 flex-col gap-2 pt-2">
          <span className="h-2 w-2/3 rounded-full" style={{ background: accent }} />
          <span className="h-3 w-full rounded-full" style={{ background: ink }} />
          <span className="h-3 w-4/5 rounded-full" style={{ background: ink }} />
          <span className="h-1.5 w-3/5 rounded-full" style={{ background: ink, opacity: 0.4 }} />
          <span className="mt-1 h-3 w-1/4 rounded-full" style={{ background: accent }} />
        </div>
        <div className="grid w-[42%] grid-cols-2 gap-1.5 rounded-lg p-1.5" style={{ background: accent }}>
          <span className="col-span-2 h-9 rounded" style={{ background: bg, opacity: 0.75 }} />
          <span className="h-7 rounded" style={{ background: bg, opacity: 0.55 }} />
          <span className="h-7 rounded" style={{ background: bg, opacity: 0.55 }} />
        </div>
      </div>
    </div>
  );
}

export function ProjectThumb({ id }: { id: number }) {
  return <Wireframe tone={PALETTE[id % PALETTE.length]} />;
}

export function Dialog({
  title, onClose, children, width = 'max-w-md',
}: { title: string; onClose: () => void; children: ReactNode; width?: string }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`dash-pop w-full ${width} rounded-xl border border-edge bg-panel p-5 shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">{title}</h2>
          <button onClick={onClose} aria-label={$t('Tutup')} className={`text-muted hover:text-ink ${FOCUS}`}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function PromptDialog({
  title, label, initial = '', placeholder, confirmLabel = 'Simpan', onSubmit, onClose,
}: {
  title: string; label: string; initial?: string; placeholder?: string; confirmLabel?: string;
  onSubmit: (value: string) => Promise<void> | void; onClose: () => void;
}) {
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!value.trim()) return setError($t('Tidak boleh kosong.'));
    setBusy(true);
    try {
      await onSubmit(value.trim());
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : $t('Terjadi kesalahan'));
      setBusy(false);
    }
  };

  return (
    <Dialog title={title} onClose={onClose}>
      <label className="mb-1.5 block text-xs text-muted" htmlFor="prompt-field">{label}</label>
      <input
        id="prompt-field"
        autoFocus
        value={value}
        maxLength={100}
        placeholder={placeholder}
        onChange={(e) => { setValue(e.target.value); setError(''); }}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
        className={`${FIELD} w-full`}
      />
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className={GHOST_BTN}>{$t('Batal')}</button>
        <button onClick={submit} disabled={busy} className={PRIMARY_BTN}>{confirmLabel}</button>
      </div>
    </Dialog>
  );
}

export function ConfirmDialog({
  title, message, confirmLabel, danger = false, onConfirm, onClose,
}: {
  title: string; message: string; confirmLabel: string; danger?: boolean;
  onConfirm: () => Promise<void> | void; onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try { await onConfirm(); } finally { onClose(); }
  };
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="text-sm leading-relaxed text-ink/80">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} autoFocus className={GHOST_BTN}>{$t('Batal')}</button>
        <button
          onClick={run}
          disabled={busy}
          className={danger
            ? 'inline-flex h-10 items-center rounded-lg bg-red-600 px-4 text-sm font-medium text-white transition hover:bg-red-500 disabled:opacity-50'
            : PRIMARY_BTN}
        >
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}

/* Menu titik tiga */
export interface MenuItem { label: string; icon?: LucideIcon; danger?: boolean; onClick: () => void }

export function CardMenu({ items, label = 'Opsi' }: { items: MenuItem[]; label?: string }) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const open = pos !== null;

  const toggle = () => {
    if (open) return setPos(null);
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const W = 192;         
    const H = items.length * 36 + 8;                 
    const left = Math.min(Math.max(8, r.right - W), window.innerWidth - W - 8);
    const below = r.bottom + 6;
    const top = below + H > window.innerHeight - 8 ? Math.max(8, r.top - 6 - H) : below;
    setPos({ top, left });
  };

  useEffect(() => {
    if (!open) return;
    const close = () => setPos(null);
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !btnRef.current?.contains(t)) close();
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', esc);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', esc);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        onClick={toggle}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex h-8 w-8 items-center justify-center rounded-lg bg-black/55 text-white backdrop-blur transition hover:bg-black/75 ${FOCUS}`}
      >
        <Ellipsis size={16} />
      </button>
      {pos && createPortal(
        <div
          ref={menuRef}
          role="menu"
          style={{ top: pos.top, left: pos.left }}
          className="dash-light dash-pop fixed z-50 w-48 rounded-lg border border-edge bg-raised p-1 shadow-xl"
        >
          {items.map((it) => (
            <button
              key={it.label}
              role="menuitem"
              onClick={() => { setPos(null); it.onClick(); }}
              className={`flex w-full items-center gap-2.5 rounded-md border-0 bg-transparent px-2.5 py-2 text-left text-sm shadow-none transition-colors hover:bg-ink/5 ${it.danger ? 'text-red-600 hover:bg-red-50' : 'text-ink'}`}
            >
              {it.icon && <it.icon size={15} />} {it.label}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}

export function ViewToggle({ mode, onChange }: { mode: 'grid' | 'list'; onChange: (m: 'grid' | 'list') => void }) {
  const base = 'flex h-8 w-8 items-center justify-center rounded-md transition';
  return (
    <div className="flex rounded-lg border border-edge bg-app p-0.5" role="group" aria-label={$t('Tampilan')}>
      <button onClick={() => onChange('grid')} aria-label={$t('Tampilan kisi')} aria-pressed={mode === 'grid'}
        className={`${base} ${mode === 'grid' ? 'bg-raised text-ink' : 'text-muted hover:text-ink'}`}>
        <Grid2x2 size={16} />
      </button>
      <button onClick={() => onChange('list')} aria-label={$t('Tampilan daftar')} aria-pressed={mode === 'list'}
        className={`${base} ${mode === 'list' ? 'bg-raised text-ink' : 'text-muted hover:text-ink'}`}>
        <Rows3 size={16} />
      </button>
    </div>
  );
}

export function SelectBox({
  value, onChange, options, prefix,
}: { value: string; onChange: (v: string) => void; options: string[]; prefix?: string }) {
  return (
    <label className="relative inline-flex h-10 items-center rounded-lg border border-edge bg-app text-sm">
      {prefix && <span className="pl-3 text-muted">{prefix}</span>}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-full cursor-pointer appearance-none rounded-lg border-0 bg-transparent py-0 pl-2 pr-9 text-ink outline-none focus-visible:outline-2 focus-visible:outline-accent"
      >
        {options.map((o) => <option key={o} value={o} className="bg-panel">{$t(o)}</option>)}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-3 text-muted" />
    </label>
  );
}

export function Pagination({
  page, pages, total, perPage, noun, onChange,
}: { page: number; pages: number; total: number; perPage: number; noun: string; onChange: (p: number) => void }) {
  const from = total === 0 ? 0 : (page - 1) * perPage + 1;
  const to = Math.min(page * perPage, total);
  const btn = 'flex h-9 w-9 items-center justify-center rounded-lg text-sm transition';
  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-4 text-[13px] text-muted">
      <p>{$t('Menampilkan')} <span className="text-ink">{from} - {to}</span> dari <span className="text-ink">{total}</span> {noun}</p>
      {pages > 1 && (
        <nav className="flex items-center gap-1.5" aria-label={$t('Halaman')}>
          <button disabled={page === 1} onClick={() => onChange(page - 1)} aria-label={$t('Sebelumnya')}
            className={`${btn} hover:bg-raised disabled:opacity-30`}><ChevronLeft size={16} /></button>
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <button key={n} onClick={() => onChange(n)} aria-current={n === page ? 'page' : undefined}
              className={`${btn} ${n === page ? 'bg-accent text-white' : 'hover:bg-raised text-ink'}`}>{n}</button>
          ))}
          <button disabled={page === pages} onClick={() => onChange(page + 1)} aria-label={$t('Berikutnya')}
            className={`${btn} hover:bg-raised disabled:opacity-30`}><ChevronRight size={16} /></button>
        </nav>
      )}
    </div>
  );
}

export function EmptyState({
  icon: Icon, title, desc, action,
}: { icon: LucideIcon; title: string; desc: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-edge px-6 py-16 text-center">
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-raised text-muted"><Icon size={22} /></span>
      <p className="text-base font-medium">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted">{desc}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl bg-[#e4e8f4] ${className}`} />;
}

export function SearchField({
  value, onChange, placeholder, className = '',
}: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <label className={`flex h-10 items-center gap-2.5 rounded-lg border border-edge bg-app px-3 text-sm focus-within:border-accent ${className}`}>
      <Search size={15} className="shrink-0 text-muted" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-ink outline-none placeholder:text-muted"
      />
    </label>
  );
}

