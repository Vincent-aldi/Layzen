import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { IconBox, Toggle } from './ui';
import { INPUT, MUTED, TEXT } from './adminStyles';
import type { Settings } from './types';
import { $t } from '../i18n/index';

// Bagian yang dipakai bersama oleh semua tab Pengaturan

export type SetFn = <K extends keyof Settings>(k: K, v: Settings[K]) => void;
export interface TabProps { draft: Settings; set: SetFn }

export function Row({ title, desc, checked, onChange, badge, pending = false, disabled = false }: {
  title: string; desc: string; checked: boolean; onChange: (v: boolean) => void; badge?: ReactNode; pending?: boolean; disabled?: boolean;
}) {
  return (
    <div className="mb-2.5 flex items-center justify-between gap-4 rounded-xl bg-[#f4f6fc] px-4 py-3.5 last:mb-0">
      <div className="min-w-0">
        <p className={`flex flex-wrap items-center gap-2 text-sm font-semibold ${TEXT}`}>{title}{badge}
          {pending && <span className="rounded-full bg-[#e8ebf3] px-2 py-0.5 text-[10px] font-medium text-[#5d6882]">{$t('Belum diterapkan')}</span>}</p>
        <p className={`mt-0.5 text-[13px] ${MUTED}`}>{desc}</p>
      </div>
      <Toggle checked={checked} onChange={onChange} label={title} disabled={disabled} />
    </div>
  );
}

// Baris dengan kontrol bebas (pilihan, angka) di sisi kanan
export function ControlRow({ title, desc, children }: { title: string; desc: string; children: ReactNode }) {
  return (
    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#f4f6fc] px-4 py-3.5 last:mb-0">
      <div className="min-w-0 flex-1 basis-64">
        <p className={`text-sm font-semibold ${TEXT}`}>{title}</p>
        <p className={`mt-0.5 text-[13px] ${MUTED}`}>{desc}</p>
      </div>
      <div className="w-44 shrink-0">{children}</div>
    </div>
  );
}

export function SectionHead({ icon, title, desc }: { icon: LucideIcon; title: string; desc: string }) {
  return (
    <div className="mb-5 flex items-start gap-3"><IconBox icon={icon} size="lg" />
      <div><h2 className={`text-lg font-bold ${TEXT}`}>{title}</h2><p className={`text-[13px] ${MUTED}`}>{desc}</p></div></div>
  );
}

export function NumberInput({ value, min, max, onChange, label }: {
  value: number; min: number; max: number; onChange: (v: number) => void; label: string;
}) {
  return (
    <input type="number" inputMode="numeric" value={Number.isFinite(value) ? value : ''} min={min} max={max} aria-label={label}
      onChange={(e) => onChange(e.target.valueAsNumber)} className={INPUT} />
  );
}
