import { ArrowRight } from 'lucide-react';
import { Eyebrow, Heading } from './shared';
import Accordion from './Accordion';
import Reveal from './Reveal';
import { FAQ } from '../../pages/public/content';
import { ROUTES } from './siteConfig';
import { OUTLINE_BTN } from './styles';
import { $t } from '../../i18n/index';

export default function Faq() {
  return (
    <section
      id="faq"
      className="mx-auto grid max-w-7xl gap-10 border-t border-white/5 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_2fr]"
    >
      <Reveal>
        <Eyebrow>{$t('FAQ')}</Eyebrow>
        <Heading>{$t('Pertanyaan yang Sering Diajukan')}</Heading>
        <p className="mt-6 max-w-xs text-sm leading-relaxed text-white/80">
          {$t('Belum menemukan jawabannya? Lihat dokumentasi atau hubungi tim support kami.')}
        </p>
        <a href={ROUTES.support} className={`mt-6 ${OUTLINE_BTN}`}>
          {$t('Hubungi Support')} <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
        </a>
      </Reveal>
      <Reveal delay={120}>
        <Accordion items={FAQ} />
      </Reveal>
    </section>
  );
}
