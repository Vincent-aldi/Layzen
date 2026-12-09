import { Logo } from './shared';
import Reveal from './Reveal';
import { ROUTES } from './siteConfig';
import { $t } from '../../i18n/index';

const FOOTER_LINKS = [
  {
    title: $t('Produk'),
    items: [
      { label: $t('Fitur'), href: '#fitur' },
      { label: $t('Template'), href: '#templates' },
      { label: $t('Roadmap'), href: ROUTES.roadmap },
    ],
  },
  {
    title: $t('Bantuan'),
    items: [
      { label: $t('Dokumentasi'), href: ROUTES.docs },
      { label: $t('FAQ'), href: '#faq' },
      { label: $t('Support'), href: ROUTES.support },
    ],
  },
  { title: $t('Perusahaan'), items: [{ label: $t('Tentang'), href: '#tentang' }] },
];

export default function Footer() {
  return (
    <footer className="mx-auto grid max-w-7xl gap-10 border-t border-white/5 px-5 py-12 sm:px-8 md:grid-cols-[2fr_1fr_1fr_1fr]">
      <Reveal>
        <a href="#beranda" className="flex w-fit items-center gap-3 text-2xl font-semibold">
          <Logo size={44} /> {$t('Layzen')}
        </a>
        <p className="m-0 mt-3 text-sm text-white/80">{$t('Design Visually, Build Effortlessly.')}</p>
      </Reveal>
      {FOOTER_LINKS.map((col, i) => (
        <Reveal key={col.title} delay={(i + 1) * 100}>
          <h3 className="m-0 mb-3 text-sm font-semibold">{col.title}</h3>
          <ul className="m-0 list-none space-y-2 p-0 text-sm text-white/80">
            {col.items.map((l) => (
              <li key={l.label}>
                <a href={l.href} className="lz-ulink pb-0.5 hover:text-white">{l.label}</a>
              </li>
            ))}
          </ul>
        </Reveal>
      ))}
      <p className="m-0 text-sm text-white/70 md:col-span-4 md:text-right">
        {$t('© 2026 Layzen. All rights reserved.')}
      </p>
    </footer>
  );
}