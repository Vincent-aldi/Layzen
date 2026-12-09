import { MousePointer2, Eye, Code, LayoutDashboard } from 'lucide-react';
import { Eyebrow, Heading, IconBox } from './shared';
import type { CardData } from './shared';
import { BORDER } from './styles';
import Reveal from './Reveal';
import { $t } from '../../i18n/index';

const FEATURES: CardData[] = [
  { icon: MousePointer2, title: $t('Drag & Drop Editor'), desc: $t('Susun elemen dengan mudah menggunakan sistem drag & drop yang intuitif.') },
  { icon: Eye, title: $t('Live Preview'), desc: $t('Lihat hasil desain secara langsung dalam waktu nyata.') },
  { icon: Code, title: $t('Export Code'), desc: $t('Dapatkan kode program dan buat website kamu menjadi nyata.') },
  { icon: LayoutDashboard, title: $t('Komponen Modern'), desc: $t('Akses berbagai komponen siap pakai untuk mempercepat proses desain.') },
];

export default function Features() {
  return (
    <section id="fitur" className="mx-auto max-w-7xl border-t border-white/5 px-5 py-16 sm:px-8">
      <Reveal>
        <Eyebrow>{$t('Fitur Utama')}</Eyebrow>
        <Heading>{$t('Semua yang Kamu Butuhkan Untuk Membuat Website')}</Heading>
      </Reveal>
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f, i) => (
          <Reveal key={f.title} delay={i * 90} className="h-full">
            <div className={`lz-card h-full rounded-2xl p-6 ${BORDER}`}>
              <IconBox icon={f.icon} />
              <h3 className="m-0 mb-1.5 text-sm font-semibold">{f.title}</h3>
              <p className="m-0 text-xs leading-relaxed text-white/70">{f.desc}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}