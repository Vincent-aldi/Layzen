export const BTN_PRIMARY =
  'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#4f46e5] px-4 text-sm font-medium text-white transition hover:-translate-y-0.5 hover:bg-[#4338ca] hover:shadow-[0_8px_20px_-8px_rgba(79,70,229,0.8)] active:translate-y-0 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0';
export const BTN_LIGHT =
  'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-medium text-[#1b2540] shadow-[0_1px_3px_rgba(16,24,40,0.1)] transition hover:bg-[#f3f5fb] active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50';
export const BTN_DANGER =
  'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-medium text-white transition hover:bg-red-500 disabled:opacity-50';
export const INPUT =
  'h-10 w-full rounded-lg border border-[#dfe4f0] bg-[#f4f6fc] px-3 text-sm text-[#0f1a36] outline-none placeholder:text-[#8791a8] focus:border-[#4f46e5] focus:bg-white';
export const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4f46e5]';
export const TEXT = 'text-[#0f1a36]';
export const MUTED = 'text-[#5d6882]';
export const TH = 'px-4 py-3.5 text-left text-xs font-semibold tracking-wide text-[#3b4660]';

export const CATEGORY_LABEL: Record<string, string> = {
  auth: 'Autentikasi',
  template: 'Template',
  komponen: 'Komponen',
  sampah: 'Sampah',
  pengguna: 'Pengguna',
  pengaturan: 'Pengaturan',
};
export const COMPONENT_TYPES = ['Hero', 'Navigasi', 'Formulir', 'Kartu UI', 'Konten', 'Layout', 'Lainnya'];
export const COMPONENT_STATUS: Record<string, string> = { live: 'Publish', draft: 'Draf' };
