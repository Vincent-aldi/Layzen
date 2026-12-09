import {
  Rows3, Columns2, Columns3, Columns4, RectangleHorizontal,
  PanelTop, Heading1, Type, MousePointerClick, Image as ImageIcon,
  LayoutTemplate, PanelBottom,
  Square, Circle, Triangle, Diamond, Pentagon, Hexagon, Octagon, Star, ArrowRight, Plus, Minus,
  Egg, RectangleVertical,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ElementKey } from './presets';
import { $t } from '../i18n/index';

export interface CatalogItem {
  key: ElementKey;
  label: string;
  desc: string;
  icon: LucideIcon;
}

export interface CatalogSection {
  title: string;
  items: CatalogItem[];
  compact?: boolean;
}

export const SECTIONS: CatalogSection[] = [
  {
    title: $t('Tata Letak & Kontainer'),
    items: [
      { key: 'flex', label: $t('Kontainer Flexbox'), desc: 'Auto-layout flex row/col', icon: Rows3 },
      { key: 'grid2', label: $t('Grid 2 Kolom'), desc: $t('Split responsif 1:1'), icon: Columns2 },
      { key: 'grid3', label: $t('Grid 3 Kolom'), desc: $t('Feature cards 1:1:1'), icon: Columns3 },
      { key: 'grid4', label: $t('Grid 4 Kolom'), desc: $t('Metric & logo showcase'), icon: Columns4 },
      { key: 'section', label: $t('Baris Penuh'), desc: $t('Section tepi-ke-tepi'), icon: RectangleHorizontal },
    ],
  },
  {
    title: $t('Elemen Dasar'),
    items: [
      { key: 'navbar', label: $t('Navbar'), desc: $t('Logo dan menu'), icon: PanelTop },
      { key: 'heading', label: $t('Judul'), desc: $t('Heading h1'), icon: Heading1 },
      { key: 'text', label: $t('Teks'), desc: $t('Paragraf'), icon: Type },
      { key: 'button', label: $t('Tombol'), desc: $t('Call to action'), icon: MousePointerClick },
      { key: 'image', label: $t('Gambar'), desc: $t('Foto atau ilustrasi'), icon: ImageIcon },
    ],
  },
  {
    title: $t('Bentuk'),
    compact: true,
    items: [
      { key: 'rect', label: $t('Persegi panjang'), desc: $t('Kotak lebar'), icon: RectangleHorizontal },
      { key: 'square', label: $t('Persegi'), desc: $t('Kotak sama sisi'), icon: Square },
      { key: 'rounded', label: 'Persegi rounded', desc: $t('Sudut membulat'), icon: RectangleVertical },
      { key: 'circle', label: $t('Lingkaran'), desc: $t('Bulat penuh'), icon: Circle },
      { key: 'ellipse', label: $t('Elips'), desc: $t('Oval'), icon: Egg },
      { key: 'triangle', label: $t('Segitiga'), desc: $t('Segitiga sama kaki'), icon: Triangle },
      { key: 'rtriangle', label: $t('Segitiga siku-siku'), desc: $t('Sudut 90°'), icon: Triangle },
      { key: 'diamond', label: $t('Belah ketupat'), desc: $t('Diamond'), icon: Diamond },
      { key: 'parallelogram', label: $t('Jajar genjang'), desc: $t('Miring'), icon: RectangleHorizontal },
      { key: 'trapezoid', label: $t('Trapesium'), desc: $t('Sisi atas lebih pendek'), icon: RectangleHorizontal },
      { key: 'pentagon', label: $t('Segilima'), desc: $t('Pentagon'), icon: Pentagon },
      { key: 'hexagon', label: $t('Segienam'), desc: $t('Hexagon'), icon: Hexagon },
      { key: 'octagon', label: $t('Segidelapan'), desc: $t('Oktagon'), icon: Octagon },
      { key: 'star', label: $t('Bintang'), desc: $t('Bintang lima'), icon: Star },
      { key: 'arrow', label: $t('Panah'), desc: $t('Menunjuk ke kanan'), icon: ArrowRight },
      { key: 'plus', label: $t('Tanda plus'), desc: $t('Silang tebal'), icon: Plus },
      { key: 'line', label: $t('Garis'), desc: $t('Garis pemisah'), icon: Minus },
    ],
  },
  {
    title: $t('Preset Bagian Web'),
    items: [
      { key: 'hero', label: $t('Hero Header'), desc: $t('Judul, deskripsi, tombol'), icon: LayoutTemplate },
      { key: 'footer', label: $t('Footer'), desc: $t('Penutup halaman'), icon: PanelBottom },
    ],
  },
];

export function getItem(key: ElementKey): CatalogItem | undefined {
  return SECTIONS.flatMap((s) => s.items).find((i) => i.key === key);
}
