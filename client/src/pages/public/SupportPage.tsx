import { useState } from 'react';
import type { FormEvent } from 'react';
import { BookOpen, CircleHelp, Mail, Send } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { PageHeader } from './PublicLayout';
import { TROUBLE } from './content';
import Accordion from '../../components/landing/Accordion';
import Reveal from '../../components/landing/Reveal';
import { ROUTES, SITE } from '../../components/landing/siteConfig';
import { ACCENT, BORDER, FOCUS } from '../../components/landing/styles';
import { $t } from '../../i18n/index';

const TOPICS = ['Pertanyaan umum', 'Masalah teknis', 'Saran fitur', 'Lainnya'];
const FIELD = `h-11 w-full rounded-xl border border-[#5b3fd1] bg-transparent px-3 text-sm outline-none placeholder:text-white/40 focus:border-[#a591ff] ${FOCUS}`;

const CHANNELS: { icon: LucideIcon; title: string; desc: string; href: string; label: string }[] = [
  { icon: BookOpen, title: $t('Dokumentasi'), desc: $t('Panduan langkah demi langkah untuk semua fitur.'), href: ROUTES.docs, label: $t('Buka dokumentasi') },
  { icon: CircleHelp, title: $t('FAQ'), desc: $t('Jawaban untuk pertanyaan yang paling sering muncul.'), href: '#faq', label: $t('Lihat FAQ') },
  { icon: Mail, title: $t('Email'), desc: $t('Tulis langsung kepada tim kami.'), href: `mailto:${SITE.supportEmail}`, label: SITE.supportEmail },
];

export default function SupportPage() {
  const [topic, setTopic] = useState(TOPICS[0]);
  const [error, setError] = useState('');

  // Formulir membuka aplikasi email dengan pesan yang sudah terisi, jadi tidak butuh server tambahan.
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get('name') ?? '').trim();
    const email = String(f.get('email') ?? '').trim();
    const message = String(f.get('message') ?? '').trim();
    if (!name || !/^\S+@\S+\.\S+$/.test(email) || message.length < 10) {
      setError($t('Lengkapi nama, email yang valid, dan pesan (minimal 10 karakter).'));
      return;
    }
    setError('');
    const subject = encodeURIComponent(`[Layzen] ${topic}`);
    const body = encodeURIComponent($t('Nama: {0}\nEmail: {1}\n\n{2}', name, email, message));
    window.location.href = `mailto:${SITE.supportEmail}?subject=${subject}&body=${body}`;
  };

  return (
    <>
      <PageHeader
        eyebrow="Support"
        title={$t('Butuh Bantuan? Kami Siap Membantu')}
        desc={$t('Cek jawaban cepat di bawah. Kalau belum ketemu, kirim pesan kepada kami.')}
      />

      <div className="mx-auto grid max-w-7xl gap-5 px-5 sm:grid-cols-3 sm:px-8">
        {CHANNELS.map((c, i) => (
          <Reveal key={c.title} delay={i * 90} className="h-full">
            <a href={c.href} className={`lz-card group block h-full rounded-2xl p-6 ${BORDER} ${FOCUS}`}>
              <span className="lz-icon mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#7b5cf5]">
                <c.icon size={22} className="text-white" />
              </span>
              <h2 className="m-0 mb-1.5 text-sm font-semibold">{c.title}</h2>
              <p className="m-0 text-xs leading-relaxed text-white/70">{c.desc}</p>
              <span className="mt-4 inline-block break-all text-xs font-medium text-[#a591ff] group-hover:underline">{c.label}</span>
            </a>
          </Reveal>
        ))}
      </div>

      <div className="mx-auto grid max-w-7xl gap-10 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-2">
        <Reveal>
          <h2 className="m-0 mb-5 text-xl font-semibold">{$t('Masalah umum')}</h2>
          <Accordion items={TROUBLE.map((t) => ({ q: t.q, a: t.a }))} />
        </Reveal>

        <Reveal delay={120}>
          <h2 className="m-0 mb-5 text-xl font-semibold">{$t('Kirim pesan')}</h2>
          <form onSubmit={submit} noValidate className={`grid gap-4 rounded-2xl p-6 ${BORDER}`}>
            <label className="grid gap-1.5 text-xs text-white/70">
              {$t('Nama')}
              <input name="name" autoComplete="name" className={FIELD} placeholder={$t('Nama kamu')} />
            </label>
            <label className="grid gap-1.5 text-xs text-white/70">
              {$t('Email untuk balasan')}
              <input name="email" type="email" autoComplete="email" className={FIELD} placeholder="nama@email.com" />
            </label>
            <label className="grid gap-1.5 text-xs text-white/70">
              {$t('Topik')}
              <select value={topic} onChange={(e) => setTopic(e.target.value)} className={`${FIELD} bg-[#0a0d17]`}>
                {TOPICS.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label className="grid gap-1.5 text-xs text-white/70">
              {$t('Pesan')}
              <textarea
                name="message"
                rows={5}
                className={`${FIELD} h-auto resize-y py-2.5`}
                placeholder={$t('Ceritakan kendalamu. Sertakan langkah yang kamu lakukan agar lebih mudah ditelusuri.')}
              />
            </label>
            {error && <p role="alert" className="m-0 text-xs text-red-300">{error}</p>}
            <button type="submit" className={`lz-btn inline-flex h-11 items-center justify-center gap-2 rounded-xl px-6 text-sm font-medium ${ACCENT} ${FOCUS}`}>
              <Send size={16} /> {$t('Kirim lewat email')}
            </button>
            <p className="m-0 text-[11px] leading-relaxed text-white/50">
              {$t('Tombol ini membuka aplikasi email di perangkatmu dengan pesan yang sudah terisi.')}
            </p>
          </form>
        </Reveal>
      </div>
    </>
  );
}
