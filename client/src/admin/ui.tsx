import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Ellipsis, Search, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { BTN_DANGER, BTN_LIGHT, FOCUS, MUTED, TEXT } from './adminStyles';
import { $t, LOCALE } from '../i18n/index';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl bg-white shadow-[0_1px_3px_rgba(16,24,40,0.07)] ${className}`}>{children}</section>;
}

export function PageTitle({ title, desc, children }: { title: string; desc: string; children?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-start justify-between gap-5">
      <div className="max-w-xl">
        <h1 className={`text-[34px] font-bold leading-tight tracking-tight ${TEXT}`}>{title}</h1>
        <p className={`mt-1.5 text-[15px] leading-relaxed ${MUTED}`}>{desc}</p>
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  );
}

const TONES = {
  indigo: 'bg-[#e4e6fb] text-[#4f46e5]',
  green: 'bg-[#bff5dc] text-[#047857]',
  red: 'bg-[#fde2e2] text-[#b91c1c]',
  amber: 'bg-[#fdefc7] text-[#92600a]',
  blue: 'bg-[#e0e8fb] text-[#2f4fb0]',
  gray: 'bg-[#e8ebf3] text-[#4a556e]',
} as const;
export type Tone = keyof typeof TONES;

export function Pill({ tone = 'gray', children, dot = false }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[tone]}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function IconBox({ icon: Icon, tone = 'indigo', size = 'md' }: { icon: LucideIcon; tone?: Tone; size?: 'md' | 'lg' }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-xl ${TONES[tone]} ${size === 'lg' ? 'h-11 w-11' : 'h-9 w-9'}`}>
      <Icon size={size === 'lg' ? 20 : 17} />
    </span>
  );
}

export function StatCard({
  label, value, icon, tone = 'indigo', foot, sub, danger = false, delay = 0,
}: {
  label: string; value: ReactNode; icon: LucideIcon; tone?: Tone; foot?: ReactNode; sub?: ReactNode; danger?: boolean; delay?: number;
}) {
  return (
    <div className="dash-in" style={{ ['--d' as string]: `${delay}ms` }}>
      <Card className="h-full overflow-hidden transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_-10px_rgba(79,70,229,0.35)]">
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className={`text-xs font-semibold uppercase tracking-wide ${danger ? 'text-[#b91c1c]' : 'text-[#3b4660]'}`}>{label}</p>
              <p className={`mt-1.5 text-[34px] font-bold leading-none ${danger ? 'text-[#b91c1c]' : TEXT}`}>{value}</p>
              {sub && <p className={`mt-2 text-xs ${MUTED}`}>{sub}</p>}
            </div>
            <IconBox icon={icon} tone={tone} size="lg" />
          </div>
        </div>
        {foot && <div className="bg-[#f4f6fc] px-5 py-2.5 text-xs">{foot}</div>}
      </Card>
    </div>
  );
}

export function Avatar({ name, url, size = 32 }: { name: string; url?: string | null; size?: number }) {
  const style = { width: size, height: size, fontSize: Math.max(10, size * 0.34) };
  if (url) return <img src={url} alt="" referrerPolicy="no-referrer" className="rounded-full object-cover" style={style} />;
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-[#dfe3fb] font-semibold text-[#4f46e5]" style={style}>
      {initials}
    </span>
  );
}

export function Modal({
  title, onClose, children, width = 'max-w-md', busy = false,
}: { title: string; onClose: () => void; children: ReactNode; width?: string; busy?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose, busy]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1020]/60 p-4" onClick={() => !busy && onClose()}>
      <div
        role="dialog" aria-modal="true" aria-label={title}
        className={`dash-pop max-h-full w-full ${width} overflow-auto rounded-2xl bg-white p-6 shadow-2xl ${TEXT}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} disabled={busy} aria-label={$t('Tutup')} className={`text-[#6b7590] hover:text-[#0f1a36] ${FOCUS}`}><X size={19} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmModal({
  title, message, confirmLabel, danger = true, onConfirm, onClose,
}: { title: string; message: string; confirmLabel: string; danger?: boolean; onConfirm: () => Promise<void> | void; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try { await onConfirm(); } finally { onClose(); }
  };
  return (
    <Modal title={title} onClose={onClose} busy={busy}>
      <p className={`text-sm leading-relaxed ${MUTED}`}>{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button onClick={onClose} autoFocus className={`${BTN_LIGHT} border border-[#dfe4f0]`}>{$t('Batal')}</button>
        <button onClick={run} disabled={busy}
          className={danger ? BTN_DANGER : 'inline-flex h-10 items-center rounded-lg bg-[#4f46e5] px-4 text-sm font-medium text-white hover:bg-[#4338ca] disabled:opacity-50'}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function SearchBox({ value, onChange, placeholder, className = '' }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <label className={`flex h-10 items-center gap-2.5 rounded-lg bg-[#eef1fb] px-3 text-sm focus-within:ring-2 focus-within:ring-[#4f46e5]/40 ${className}`}>
      <Search size={15} className="shrink-0 text-[#6b7590]" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder}
        className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-[#0f1a36] outline-none placeholder:text-[#7b86a0]" />
    </label>
  );
}

export function SelectBox({ value, onChange, options, label }: {
  value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; label: string;
}) {
  return (
    <label className="relative inline-flex h-10 items-center rounded-lg bg-[#eef1fb] text-sm">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
        className="h-full cursor-pointer appearance-none rounded-lg border-0 bg-transparent py-0 pl-3 pr-9 text-[#0f1a36] outline-none focus-visible:outline-2 focus-visible:outline-[#4f46e5]">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-3 text-[#6b7590]" />
    </label>
  );
}

export function Pager({ page, total, per, noun, onChange }: { page: number; total: number; per: number; noun: string; onChange: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / per));
  const from = total === 0 ? 0 : (page - 1) * per + 1;
  const to = Math.min(page * per, total);
  const nums: (number | '…')[] = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  const btn = 'flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm transition';
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 px-1 py-1 text-[13px] text-[#5d6882]">
      <p>{$t('Menampilkan')} <b className={TEXT}>{from}-{to}</b> dari <b className={TEXT}>{total.toLocaleString(LOCALE)}</b> {noun}</p>
      {pages > 1 && (
        <nav className="flex items-center gap-1" aria-label={$t('Halaman')}>
          <button disabled={page === 1} onClick={() => onChange(page - 1)} aria-label={$t('Sebelumnya')}
            className={`${btn} gap-1 hover:bg-[#eef1fb] disabled:opacity-40`}><ChevronLeft size={15} /> <span className="hidden sm:inline">{$t('Sebelumnya')}</span></button>
          {nums.map((n, i) => n === '…'
            ? <span key={`e${i}`} className="px-1">…</span>
            : <button key={n} onClick={() => onChange(n)} aria-current={n === page ? 'page' : undefined}
                className={`${btn} ${n === page ? 'bg-[#4f46e5] text-white' : `${TEXT} hover:bg-[#eef1fb]`}`}>{n}</button>)}
          <button disabled={page === pages} onClick={() => onChange(page + 1)} aria-label={$t('Berikutnya')}
            className={`${btn} gap-1 hover:bg-[#eef1fb] disabled:opacity-40`}><span className="hidden sm:inline">{$t('Selanjutnya')}</span> <ChevronRight size={15} /></button>
        </nav>
      )}
    </div>
  );
}

export interface MenuEntry { label: string; icon?: LucideIcon; danger?: boolean; onClick: () => void }

export function RowMenu({ items, label = 'Opsi' }: { items: MenuEntry[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const toggle = () => {
    if (!open) {
      const r = ref.current?.getBoundingClientRect();
      const need = items.length * 36 + 16;
      const below = r ? window.innerHeight - r.bottom : Infinity;
      setUp(!!r && below < need && r.top > below);
    }
    setOpen(!open);
  };
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as HTMLElement) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button onClick={toggle} aria-label={label} aria-haspopup="menu" aria-expanded={open}
        className={`flex h-8 w-8 items-center justify-center rounded-lg text-[#5d6882] hover:bg-[#eef1fb] hover:text-[#0f1a36] ${FOCUS}`}>
        <Ellipsis size={17} />
      </button>
      {open && (
        <div role="menu" className={`dash-pop absolute right-0 z-30 w-52 ${up ? 'bottom-full mb-1' : 'mt-1'} rounded-xl bg-white p-1 shadow-[0_10px_30px_-8px_rgba(16,24,40,0.3)] ring-1 ring-[#e6eaf3]`}>
          {items.map((it) => (
            <button key={it.label} role="menuitem" onClick={() => { setOpen(false); it.onClick(); }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm hover:bg-[#f3f5fb] ${it.danger ? 'text-red-600' : TEXT}`}>
              {it.icon && <it.icon size={15} />} {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}


export function Toggle({ checked, onChange, label, disabled = false }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'bg-[#3730a3]' : 'bg-[#d5dcf0]'} ${FOCUS}`}>
      <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
    </button>
  );
}

export function EmptyBox({ icon: Icon, title, desc, action }: { icon: LucideIcon; title: string; desc: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#e4e6fb] text-[#4f46e5]"><Icon size={22} /></span>
      <p className={`text-base font-semibold ${TEXT}`}>{title}</p>
      <p className={`mt-1 max-w-sm text-sm ${MUTED}`}>{desc}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
      <span>{message}</span>
      {onRetry && <button onClick={onRetry} className="font-medium underline">{$t('Coba lagi')}</button>}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl bg-[#e4e8f4] ${className}`} />;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="mb-3.5 block">
      <span className={`mb-1.5 block text-[13px] font-medium ${TEXT}`}>{label}</span>
      {children}
      {hint && <span className={`mt-1 block text-xs ${MUTED}`}>{hint}</span>}
    </label>
  );
}

