import { EN } from './en';

export type Lang = 'id' | 'en';

const KEY = 'layzen_lang';
const DEFAULT_KEY = 'layzen_lang_default';

const isLang = (v: unknown): v is Lang => v === 'id' || v === 'en';

function read(key: string): Lang | null {
  try {
    const v = localStorage.getItem(key);
    return isLang(v) ? v : null;
  } catch {
    return null;
  }
}

export const hasUserLanguage = () => read(KEY) !== null;

export const lang: Lang = read(KEY) ?? read(DEFAULT_KEY) ?? 'id';
export const LOCALE = lang === 'en' ? 'en-US' : 'id-ID';

if (typeof document !== 'undefined') document.documentElement.lang = lang;

// Pilihan pengguna: disimpan, lalu halaman dimuat ulang agar seluruh teks berganti
export function setLanguage(next: Lang): void {
  if (next === lang) return;
  try { localStorage.setItem(KEY, next); } catch { /* penyimpanan diblokir: abaikan */ }
  window.location.reload();
}

export function applyDefaultLanguage(next: Lang): boolean {
  try { localStorage.setItem(DEFAULT_KEY, next); } catch { /* abaikan */ }
  return !hasUserLanguage() && next !== lang;
}

let patterns: { re: RegExp; to: string }[] | null = null;

function buildPatterns() {
  patterns = [];
  for (const [k, v] of Object.entries(EN)) {
    if (!/\{\d+\}/.test(k)) continue;
    const re = new RegExp(
      '^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d+\}/g, '(.+?)') + '$',
    );
    patterns.push({ re, to: v });
  }
}

const fill = (s: string, args: unknown[]) => s.replace(/\{(\d+)\}/g, (m, i) => (i in args ? String(args[Number(i)]) : m));

export function $t(text: string, ...args: unknown[]): string {
  if (lang === 'id') return args.length ? fill(text, args) : text;
  const direct = EN[text];
  if (direct !== undefined) return args.length ? fill(direct, args) : direct;
  if (args.length) return fill(text, args);
  if (!patterns) buildPatterns();
  for (const p of patterns!) {
    const m = p.re.exec(text);
    if (m) return fill(p.to, m.slice(1));
  }
  return text;
}
