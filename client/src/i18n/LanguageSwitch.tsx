import { Languages } from 'lucide-react';
import { $t, lang, setLanguage } from './index';
import type { Lang } from './index';

const OPTIONS: { value: Lang; label: string }[] = [
  { value: 'id', label: 'Indonesia' },
  { value: 'en', label: 'English' },
];

// Pilihan bahasa. `tone` menyesuaikan warna dengan latar (terang atau gelap).
export default function LanguageSwitch({ tone = 'light', className = '' }: { tone?: 'light' | 'dark'; className?: string }) {
  const dark = tone === 'dark';
  return (
    <label className={`relative inline-flex items-center ${className}`}>
      <Languages size={15} className={`pointer-events-none absolute left-2.5 ${dark ? 'text-white/70' : 'text-[#6b7590]'}`} />
      <select
        value={lang}
        onChange={(e) => setLanguage(e.target.value as Lang)}
        aria-label={$t('Bahasa')}
        className={`h-9 cursor-pointer appearance-none rounded-lg border pl-8 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#7b5cf5] ${
          dark ? 'border-white/20 bg-white/10 text-white' : 'border-[#dfe4f0] bg-white text-[#1b2540]'
        }`}
      >
        {OPTIONS.map((o) => (
          <option key={o.value} value={o.value} className="text-[#1b2540]">{o.label}</option>
        ))}
      </select>
    </label>
  );
}
