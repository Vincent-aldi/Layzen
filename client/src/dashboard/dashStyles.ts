import type { Tone } from './starterTemplates';

export const PRIMARY_BTN =
  'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white transition hover:-translate-y-0.5 hover:bg-[#4338ca] hover:shadow-[0_8px_22px_-8px_rgba(79,70,229,0.8) active:translate-y-0 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0';
export const GHOST_BTN =
  'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-edge bg-raised px-4 text-sm text-ink transition hover:border-accent/40 hover:bg-[#eef1fb] active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50';
export const FIELD =
  'h-10 rounded-lg border border-edge bg-transparent px-3 text-sm text-ink outline-none placeholder:text-muted focus:border-accent';
export const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export const PALETTE: Tone[] = [
  { bg: '#1d2433', ink: '#e9ecf5', accent: '#7c5cff' },
  { bg: '#fdeee3', ink: '#2b1a14', accent: '#e0563a' },
  { bg: '#e6f5ee', ink: '#0f2a21', accent: '#1f8a63' },
  { bg: '#efeafd', ink: '#1b1633', accent: '#6d3fe8' },
  { bg: '#f3f3f1', ink: '#17171c', accent: '#8b8e99' },
  { bg: '#fbece4', ink: '#3a1a10', accent: '#b8431f' },
];

