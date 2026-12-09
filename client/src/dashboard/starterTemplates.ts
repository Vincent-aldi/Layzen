import { useEffect, useMemo, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Layers, UtensilsCrossed, Table2, Building2, FlaskConical, ShoppingBag, CalendarDays, Store,
} from 'lucide-react';
import { api } from '../api';
import type { Node } from '../editor/types';
import { useProjects } from './projectsStore';
import { useDash } from './dashStore';
import { $t } from '../i18n/index';
export { BLANK } from './blank';

export interface Tone { bg: string; ink: string; accent: string }

export interface CatalogItem {
  key: string;
  dbId?: number;
  name: string;
  category: string;
  tag: string;
  desc: string;
  meta: string;
  icon: LucideIcon;
  tone: Tone;
  structure?: Node;
}

export const CATEGORIES = [
  'Portofolio', 'Restoran & Cafe', 'SaaS & Startup', 'Properti & Arsitektur', 'E-Commerce', 'Personal / CV',
];

const t = (bg: string, ink: string, accent: string): Tone => ({ bg, ink, accent });

export const BUILTIN: CatalogItem[] = [
  { key: 'mono-folio', name: 'Mono Folio', category: 'Portofolio', tag: 'PORTOFOLIO', icon: Layers, tone: t('#f3f3f1', '#17171c', '#8b8e99'),
    desc: $t('Layout monokrom tajam khusus fotografer, arsitek studio, dan art director.'), meta: $t('2 Halaman • Responsif') },
  { key: 'saji', name: 'Saji', category: 'Restoran & Cafe', tag: 'RESTORAN', icon: UtensilsCrossed, tone: t('#fdeee3', '#2b1a14', '#e0563a'),
    desc: $t('Katalog hidangan digital dengan modul reservasi meja dan daftar menu.'), meta: 'Menu Interaktif • CMS' },
  { key: 'lajur', name: 'Lajur', category: 'SaaS & Startup', tag: 'SAAS', icon: Table2, tone: t('#efeafd', '#1b1633', '#6d3fe8'),
    desc: $t('Landing page konversi tinggi dengan tabel harga fleksibel dan testimoni.'), meta: $t('Tabel Harga • 4 Halaman') },
  { key: 'ruang-teduh', name: 'Ruang Teduh', category: 'Properti & Arsitektur', tag: 'PROPERTI', icon: Building2, tone: t('#e6f5ee', '#0f2a21', '#1f8a63'),
    desc: $t('Showcase arsitektur tropis, galeri denah lantai, dan formulir booking.'), meta: $t('Virtual Tour • 5 Halaman') },
  { key: 'nexus-ai', name: 'Nexus AI', category: 'SaaS & Startup', tag: 'SAAS', icon: FlaskConical, tone: t('#12131c', '#f4f4fa', '#7c4dff'),
    desc: $t('Antarmuka visual modern untuk platform analitik data dan asisten AI.'), meta: 'Live Playground • Dark' },
  { key: 'nusa-living', name: 'Nusa Living', category: 'E-Commerce', tag: 'E-COMMERCE', icon: ShoppingBag, tone: t('#f6f2e9', '#3b2f27', '#b8a894'),
    desc: $t('Katalog furnitur artisan dan kriya kayu dengan filter varian produk.'), meta: 'Keranjang • Filter Produk' },
  { key: 'aura-health', name: 'Aura Health', category: 'Personal / CV', tag: 'PERSONAL / CV', icon: CalendarDays, tone: t('#e9f7f1', '#0f2a21', '#19a577'),
    desc: $t('Website konsultasi dokter spesialis, jadwal sesi terapi, dan profil praktik.'), meta: $t('Booking Jadwal • 3 Halaman') },
  { key: 'boga-nusantara', name: 'Boga Nusantara', category: 'Restoran & Cafe', tag: 'RESTORAN', icon: Store, tone: t('#fbece4', '#3a1a10', '#b8431f'),
    desc: $t('Eksplorasi cita rasa rempah autentik Indonesia dengan tata letak editorial.'), meta: 'Multi Cabang • QR Code' },
];

export const FEATURED = {
  name: 'Aurora UI Kit & Landing',
  desc: $t('Dirancang untuk produk software generasi modern, startup AI, dan developer tools. Dilengkapi dengan 7 section modular berkinerja tinggi, dark mode native, serta sistem interaksi kode visual.'),
  chips: [$t('6 Halaman Prebuilt'), '100% Responsif', 'Animasi Micro-interaksi'],
  tone: t('#0e1018', '#f4f4fa', '#7c4dff'),
};

export function starterTree(name: string, desc: string, tone: Tone): Node {
  return {
    id: 'root',
    type: 'container',
    name: 'Halaman',
    styles: { padding: '64px 32px', minHeight: '600px', backgroundColor: tone.bg, fontFamily: 'sans-serif' },
    children: [
      { id: 'h1', type: 'heading', name: $t('Judul utama'), props: { text: name },
        styles: { color: tone.ink, fontSize: '44px', margin: '0 0 16px' } },
      { id: 'p1', type: 'text', name: 'Deskripsi', props: { text: desc },
        styles: { color: tone.ink, fontSize: '18px', lineHeight: '1.6', maxWidth: '560px', margin: '0 0 28px' } },
      { id: 'b1', type: 'button', name: 'CTA utama', props: { text: $t('Mulai Sekarang') },
        styles: { backgroundColor: tone.accent, color: tone.bg, padding: '12px 28px', borderRadius: '10px',
          border: 'none', fontFamily: 'inherit', fontSize: '15px' } },
    ],
  };
}

interface DbTemplate { id: number; name: string; category: string | null; description?: string | null; structure?: Node | null; }

export function useCatalog(): CatalogItem[] {
  const [db, setDb] = useState<DbTemplate[]>([]);
  useEffect(() => {
    let alive = true;
    api<DbTemplate[]>('/templates')
      .then((r) => alive && setDb(r))
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);

  return useMemo(() => {
    const fromDb: CatalogItem[] = db.map((d) => {
      const base = BUILTIN[d.id % BUILTIN.length];
      const cat = d.category || 'Lainnya';
      return {
        key: `db-${d.id}`, dbId: d.id, name: d.name, category: cat, tag: cat.toUpperCase(),
        desc: d.description?.trim() || $t('Template siap pakai yang dapat disesuaikan langsung di editor.'), meta: 'Template Layzen',
        icon: base.icon, tone: base.tone,
        structure: d.structure ?? undefined,
      };
    });
    return [...fromDb, ...BUILTIN];
  }, [db]);
}

export function useUseTemplate(onOpen: (id: number) => void) {
  const create = useProjects((s) => s.create);
  const notify = useDash((s) => s.notify);
  const [busy, setBusy] = useState<string | null>(null);

  const use = async (item: Pick<CatalogItem, 'key' | 'dbId' | 'name' | 'desc' | 'tone'>) => {
    setBusy(item.key);
    try {
      const id = item.dbId
        ? await create({ name: item.name, templateId: item.dbId })
        : await create({ name: item.name, tree: starterTree(item.name, item.desc, item.tone) });
      onOpen(id);
    } catch (e) {
      notify(e instanceof Error ? e.message : $t('Gagal membuat proyek'));
      setBusy(null);
    }
  };
  return { use, busy };
}
