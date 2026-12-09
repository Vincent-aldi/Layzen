import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { $t } from '../../i18n/index';

export interface CardData {
  icon: LucideIcon;
  title: string;
  desc: string;
}

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <img
      src="/logo_layzen.png"
      alt={$t('Layzen')}
      width={size}
      height={size}
    />
  );
}

export function IconBox({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="lz-icon mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#7b5cf5]">
      <Icon size={22} className="text-white" />
    </span>
  );
}

export function Eyebrow({ children }: { children: string }) {
  return <p className="mb-2 text-base font-medium text-[#8e73ff]">{children}</p>;
}

export function Heading({ children }: { children: ReactNode }) {
  return (
    <h2 className="m-0 max-w-md text-2xl font-semibold leading-snug sm:text-3xl">{children}</h2>
  );
}