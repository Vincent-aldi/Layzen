import { LayoutDashboard, MousePointer2, SlidersHorizontal, Upload } from 'lucide-react';
import { Eyebrow, Heading, IconBox } from './shared';
import type { CardData } from './shared';
import { BORDER } from './styles';
import Reveal from './Reveal';
import { $t } from '../../i18n/index';

const STEPS: CardData[] = [
  { icon: LayoutDashboard, title: $t('Pilih Komponen'), desc: $t('Gunakan berbagai komponen siap pakai sesuai kebutuhan website kamu.') },
  { icon: MousePointer2, title: $t('Susun Desain'), desc: $t('Atur elemen dengan sistem drag & drop yang mudah digunakan.') },
  { icon: SlidersHorizontal, title: $t('Atur Properti'), desc: $t('Sesuaikan tampilan dan fungsi komponen melalui panel properti.') },
  { icon: Upload, title: $t('Export Kode'), desc: $t('Dapatkan kode program dan buat websitemu menjadi nyata.') },
];

export default function HowItWorks() {
  return (
    <section className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_3fr]">
      <Reveal>
        <Eyebrow>{$t('Cara Kerja')}</Eyebrow>
        <Heading>{$t('Dari Ide Menjadi Website dalam 4 Langkah')}</Heading>
        <p className="mt-6 max-w-xs text-sm leading-relaxed text-white/80">
          {$t('Ikuti langkah mudah berikut untuk membangun website impianmu.')}
        </p>
      </Reveal>
      <ol className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <Reveal as="li" key={s.title} delay={i * 110} className="h-full">
            <div className={`lz-card h-full rounded-2xl p-5 ${BORDER}`}>
              <IconBox icon={s.icon} />
              <h3 className="m-0 mb-1.5 text-sm font-semibold">{s.title}</h3>
              <p className="m-0 text-xs leading-relaxed text-white/70">{s.desc}</p>
            </div>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}