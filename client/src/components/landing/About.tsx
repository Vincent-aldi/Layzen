import { Code, MousePointer2, Smartphone } from 'lucide-react';
import { Eyebrow, Heading, IconBox } from './shared';
import type { CardData } from './shared';
import Reveal from './Reveal';
import { BORDER } from './styles';
import { $t } from '../../i18n/index';

const VALUES: CardData[] = [
  { icon: MousePointer2, title: $t('Visual lebih dulu'), desc: $t('Kamu melihat hasilnya selagi merancang, tanpa perlu menebak-nebak lewat kode.') },
  { icon: Code, title: $t('Kode yang bisa dipakai'), desc: $t('Hasil desain bisa diekspor ke HTML, React, Vue, Next.js, dan framework lain.') },
  { icon: Smartphone, title: $t('Siap untuk semua layar'), desc: $t('Atur tampilan Desktop, Tablet, dan Mobile dalam satu proyek.') },
];

export default function About() {
  return (
    <section
      id="tentang"
      className="mx-auto grid max-w-7xl gap-10 border-t border-white/5 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_3fr]"
    >
      <Reveal>
        <Eyebrow>{$t('Tentang')}</Eyebrow>
        <Heading>{$t('Membuat Website Semudah Menyusun Balok')}</Heading>
        <p className="mt-6 max-w-xs text-sm leading-relaxed text-white/80">
          {$t('Layzen lahir dari keyakinan bahwa ide bagus tidak perlu tertahan oleh kerumitan teknis. Design Visually, Build Effortlessly.')}
        </p>
      </Reveal>
      <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-3">
        {VALUES.map((v, i) => (
          <Reveal as="li" key={v.title} delay={i * 110} className="h-full">
            <div className={`lz-card h-full rounded-2xl p-6 ${BORDER}`}>
              <IconBox icon={v.icon} />
              <h3 className="m-0 mb-1.5 text-sm font-semibold">{v.title}</h3>
              <p className="m-0 text-xs leading-relaxed text-white/70">{v.desc}</p>
            </div>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
