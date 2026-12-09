import { useMemo, useState } from 'react';
import { Search, SearchX } from 'lucide-react';
import { PageHeader } from './PublicLayout';
import { DOCS } from './content';
import type { DocBlock, DocSection } from './content';
import { useActiveSection } from '../../components/landing/useLandingFx';
import { BORDER, FOCUS } from '../../components/landing/styles';
import Reveal from '../../components/landing/Reveal';
import { $t } from '../../i18n/index';

function textOf(s: DocSection): string {
  return [
    s.title,
    ...s.blocks.flatMap((b) =>
      b.t === 'p' || b.t === 'tip' ? [b.text] : b.t === 'keys' ? b.rows.flat() : b.items,
    ),
  ]
    .join(' ')
    .toLowerCase();
}

function Block({ b }: { b: DocBlock }) {
  switch (b.t) {
    case 'p':
      return <p className="m-0 text-sm leading-relaxed text-white/80">{b.text}</p>;
    case 'ul':
      return (
        <ul className="m-0 list-disc space-y-2 pl-5 text-sm leading-relaxed text-white/80 marker:text-[#7b5cf5]">
          {b.items.map((i) => <li key={i}>{i}</li>)}
        </ul>
      );
    case 'ol':
      return (
        <ol className="m-0 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-white/80 marker:font-semibold marker:text-[#a591ff]">
          {b.items.map((i) => <li key={i}>{i}</li>)}
        </ol>
      );
    case 'tip':
      return (
        <p className="m-0 rounded-xl border border-[#5b3fd1] bg-[#7b5cf5]/10 px-4 py-3 text-sm leading-relaxed text-white/85">
          <span className="mr-2 font-semibold text-[#a591ff]">{$t('Catatan')}</span>
          {b.text}
        </p>
      );
    case 'keys':
      return (
        <div className={`overflow-hidden rounded-xl ${BORDER}`}>
          <table className="w-full border-collapse text-left text-sm">
            <tbody>
              {b.rows.map(([k, d]) => (
                <tr key={k} className="border-b border-white/5 last:border-0">
                  <td className="w-2/5 px-4 py-2.5 align-top">
                    <kbd className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-xs">{k}</kbd>
                  </td>
                  <td className="px-4 py-2.5 text-white/75">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

export default function DocsPage() {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const list = useMemo(() => (q ? DOCS.filter((s) => textOf(s).includes(q)) : DOCS), [q]);
  const active = useActiveSection(list.map((s) => s.id));

  return (
    <>
      <PageHeader
        eyebrow="Dokumentasi"
        title={$t('Pelajari Layzen dari Awal Sampai Ekspor Kode')}
        desc={$t('Panduan singkat untuk membuat proyek, menyusun desain, mengatur tampilan responsif, dan mengubah hasilnya menjadi kode program.')}
      />
      <div className="mx-auto grid max-w-7xl gap-10 px-5 pb-20 sm:px-8 lg:grid-cols-[16rem_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <label className="relative block">
            <span className="sr-only">{$t('Cari di dokumentasi')}</span>
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/50" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={$t('Cari panduan...')}
              className={`h-11 w-full rounded-xl border border-[#5b3fd1] bg-transparent pl-9 pr-3 text-sm outline-none placeholder:text-white/40 focus:border-[#a591ff] ${FOCUS}`}
            />
          </label>
          <nav aria-label={$t('Daftar isi dokumentasi')} className="mt-4 hidden lg:block">
            <ul className="m-0 grid list-none gap-1 p-0">
              {list.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => jump(s.id)}
                    aria-current={active === s.id ? 'location' : undefined}
                    className={`w-full rounded-lg px-3 py-2 text-left text-sm text-white/70 transition-colors hover:bg-white/5 hover:text-white aria-[current]:bg-[#7b5cf5]/15 aria-[current]:font-medium aria-[current]:text-white ${FOCUS}`}
                  >
                    {s.title}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <div className="grid min-w-0 gap-6">
          {list.length === 0 ? (
            <div className={`flex flex-col items-center gap-3 rounded-2xl px-6 py-14 text-center ${BORDER}`}>
              <SearchX size={28} className="text-[#a591ff]" />
              <p className="m-0 text-sm text-white/75">{$t('Tidak ada panduan yang cocok dengan “')}{query}”.</p>
            </div>
          ) : (
            list.map((s, i) => (
              <Reveal key={s.id} delay={Math.min(i, 3) * 60}>
                <section id={s.id} className={`rounded-2xl p-6 sm:p-8 ${BORDER}`}>
                  <h2 className="m-0 mb-4 text-xl font-semibold">{s.title}</h2>
                  <div className="grid gap-4">
                    {s.blocks.map((b, j) => <Block key={j} b={b} />)}
                  </div>
                </section>
              </Reveal>
            ))
          )}
        </div>
      </div>
    </>
  );
}
