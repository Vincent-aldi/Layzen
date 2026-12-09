import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api } from '../../api';
import TemplatePreview from '../../editor/TemplatePreview';
import type { Node } from '../../editor/types';
import type { CustomFont } from '../../editor/fonts';
import { Eyebrow, Heading } from './shared';
import { OUTLINE_BTN } from './styles';
import Reveal from './Reveal';
import { $t } from '../../i18n/index';

interface LiveTemplate {
  id: number;
  name: string;
  category: string | null;
  structure: Node;
  fonts?: CustomFont[];
}

// Dipakai saat data belum datang, gagal dimuat, atau belum ada template yang dipublikasikan
const FALLBACK = [
  { name: 'Portfolio', tags: ['Portfolio', 'Modern'], from: '#6d4df2', to: '#f4efe6' },
  { name: 'Saas Landing Page', tags: ['Landing Page', 'Modern'], from: '#dbe4ff', to: '#ffffff' },
  { name: 'E-Commerce', tags: ['E-Commerce', 'Modern'], from: '#e5e7eb', to: '#ffffff' },
];

function useLiveTemplates(): LiveTemplate[] {
  const [items, setItems] = useState<LiveTemplate[]>([]);
  useEffect(() => {
    let alive = true;
    api<LiveTemplate[]>('/public/templates?limit=3')
      .then((r) => alive && Array.isArray(r) && setItems(r.filter((t) => t.structure && typeof t.structure === 'object')))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return items;
}

export default function Templates({ onRegister }: { onRegister: () => void }) {
  const live = useLiveTemplates();
  const cards = live.length
    ? live.map((t) => ({ key: `db-${t.id}`, name: t.name, tags: [t.category || 'Template', 'Modern'], live: t }))
    : FALLBACK.map((t) => ({ key: t.name, name: t.name, tags: t.tags, from: t.from, to: t.to, live: undefined }));

  return (
    <section
      id="templates"
      className="mx-auto grid max-w-7xl gap-10 border-t border-white/5 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_3fr]"
    >
      <Reveal>
        <Eyebrow>{$t('Template')}</Eyebrow>
        <Heading>{$t('Mulai dari Template Siap Pakai')}</Heading>
        <p className="mt-6 max-w-xs text-sm leading-relaxed text-white/80">
          {$t('Pilih dari berbagai template profesional yang bisa kamu sesuaikan dengan kebutuhanmu. Hemat waktu, cepat, dan fleksibel.')}
        </p>
        <button onClick={onRegister} className={`mt-6 ${OUTLINE_BTN}`}>
          {$t('Lihat Semua Template')} <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
        </button>
      </Reveal>
      <div className="grid gap-6 sm:grid-cols-3">
        {cards.map((t, i) => (
          <Reveal as="article" key={t.key} delay={i * 120} className="group">
            <div className="overflow-hidden rounded-xl">
              <div className="lz-thumb">
                {t.live ? (
                  <TemplatePreview structure={t.live.structure} fonts={t.live.fonts} ratio={0.6} />
                ) : (
                  <div
                    className="h-40 w-full"
                    style={{ background: `linear-gradient(135deg, ${t.from}, ${t.to})` }}
                    role="img"
                    aria-label={$t('Pratinjau template {0}', t.name)}
                  />
                )}
              </div>
            </div>
            <h3 className="m-0 mt-3 text-sm font-semibold">{t.name}</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {t.tags.map((tag) => (
                <span key={tag} className="rounded-full border border-[#5b3fd1] px-3 py-0.5 text-[11px]">
                  {tag}
                </span>
              ))}
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}