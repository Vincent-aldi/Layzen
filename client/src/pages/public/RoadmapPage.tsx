import { CircleCheck, Hammer, Lightbulb } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { PageHeader } from './PublicLayout';
import { ROADMAP } from './content';
import type { RoadmapItem } from './content';
import Reveal from '../../components/landing/Reveal';
import { BORDER } from '../../components/landing/styles';
import { $t } from '../../i18n/index';

const COLUMNS: { key: keyof typeof ROADMAP; title: string; icon: LucideIcon; dot: string; hint: string }[] = [
  { key: 'released', title: $t('Sudah rilis'), icon: CircleCheck, dot: 'bg-emerald-400', hint: $t('Bisa kamu pakai sekarang') },
  { key: 'progress', title: $t('Sedang dikerjakan'), icon: Hammer, dot: 'bg-amber-400', hint: $t('Dalam pengembangan') },
  { key: 'planned', title: $t('Direncanakan'), icon: Lightbulb, dot: 'bg-[#a591ff]', hint: $t('Ada di daftar rencana') },
];

export default function RoadmapPage() {
  return (
    <>
      <PageHeader
        eyebrow="Roadmap"
        title={$t('Apa yang Sudah Ada dan Apa yang Akan Datang')}
        desc={$t('Gambaran arah pengembangan Layzen. Urutan dan isinya bisa berubah seiring masukan dari pengguna.')}
      />
      <div className="mx-auto grid max-w-7xl gap-6 px-5 pb-20 sm:px-8 lg:grid-cols-3">
        {COLUMNS.map((c, ci) => {
          const items: RoadmapItem[] = ROADMAP[c.key];
          return (
            <Reveal key={c.key} delay={ci * 110} className="h-full">
              <section aria-labelledby={`rm-${c.key}`} className="h-full">
                <div className="mb-4 flex items-center gap-3">
                  <span className="relative flex h-3 w-3">
                    <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${c.dot}`} />
                    <span className={`relative inline-flex h-3 w-3 rounded-full ${c.dot}`} />
                  </span>
                  <h2 id={`rm-${c.key}`} className="m-0 text-lg font-semibold">{c.title}</h2>
                  <span className="ml-auto text-xs text-white/50">{c.hint}</span>
                </div>
                <ul className="m-0 grid list-none gap-4 p-0">
                  {items.map((it) => (
                    <li key={it.title} className={`lz-card rounded-2xl p-5 ${BORDER}`}>
                      <c.icon size={18} className="mb-3 text-[#a591ff]" />
                      <h3 className="m-0 mb-1.5 text-sm font-semibold">{it.title}</h3>
                      <p className="m-0 text-xs leading-relaxed text-white/70">{it.desc}</p>
                    </li>
                  ))}
                </ul>
              </section>
            </Reveal>
          );
        })}
      </div>
    </>
  );
}
