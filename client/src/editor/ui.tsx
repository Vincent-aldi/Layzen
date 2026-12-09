import { useState } from 'react';
import type { ReactNode, ButtonHTMLAttributes } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { $t } from '../i18n/index';

export const inputCls =
  'h-8 w-full rounded-md border border-edge bg-app px-2 text-[13px] text-ink outline-none focus:border-accent';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="border-b border-edge px-3 py-3">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-1.5 text-sm font-medium text-ink"
      >
        {open ? (
          <ChevronDown size={14} className="text-muted" />
        ) : (
          <ChevronRight size={14} className="text-muted" />
        )}
        {title}
      </button>
      {open && <div className="mt-3 grid grid-cols-2 gap-3">{children}</div>}
    </div>
  );
}

export function Field({
  label,
  wide,
  children,
  overridden,
  onReset,
}: {
  label: string;
  wide?: boolean;
  children: ReactNode;
  overridden?: boolean; // nilai ini berbeda dari ukuran layar di atasnya
  onReset?: () => void;
}) {
  return (
    <label className={`relative block ${wide ? 'col-span-2' : ''}`}>
      <span className={`mb-1 block text-[11px] ${overridden ? 'text-accent' : 'text-muted'}`}>
        {label}
      </span>
      {children}
      {overridden && onReset && (
        <button
          type="button"
          title={$t('Kembalikan ke nilai dari ukuran di atasnya')}
          onClick={(e) => {
            e.preventDefault();
            onReset();
          }}
          className="absolute right-0 top-0 text-[11px] text-accent hover:underline"
        >
          ↺
        </button>
      )}
    </label>
  );
}

export function IconBtn({
  children,
  active,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      {...rest}
      className={`flex h-8 w-8 items-center justify-center rounded-md disabled:opacity-30 ${
        active ? 'bg-accent/25 text-ink' : 'text-muted hover:bg-raised hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}
