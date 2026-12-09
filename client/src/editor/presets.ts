import type { Node } from './types';
import { DEFAULT_FILL, svgMarkup } from './svgPaint';
import { $t } from '../i18n/index';

const uid = () => crypto.randomUUID().slice(0, 8);

export const SHAPE_KEYS = [
  'rect', 'square', 'rounded', 'circle', 'ellipse',
  'triangle', 'rtriangle', 'diamond', 'parallelogram', 'trapezoid',
  'pentagon', 'hexagon', 'octagon', 'star', 'arrow', 'plus', 'line',
] as const;
export type ShapeKey = (typeof SHAPE_KEYS)[number];

export type ElementKey =
  | 'flex' | 'grid2' | 'grid3' | 'grid4' | 'section'
  | 'navbar' | 'heading' | 'text' | 'button' | 'image'
  | 'hero' | 'footer'
  | ShapeKey;

export const isShape = (k: ElementKey): k is ShapeKey => (SHAPE_KEYS as readonly string[]).includes(k);

// Bentuk dibuat sebagai node `svg` satu elemen: isi (fill) dan garis (stroke) bisa diatur lewat
// panel "Isi & Garis". Ukuran diubah dengan resize biasa; garis tetap tebal berapa pun ukurannya.
interface ShapeSpec { name: string; w: number; h: number; tag: string; geom: string; vb?: [number, number]; cap?: 'round' | 'butt' }

// "50% 0%, 0% 100%" -> "50,0 0,100" (viewBox 100×100)
const pts = (list: string) =>
  list.split(',').map((p) => p.trim().split(/\s+/).map((v) => parseFloat(v)).join(',')).join(' ');
const poly = (name: string, w: number, h: number, list: string): ShapeSpec => ({ name, w, h, tag: 'polygon', geom: `points="${pts(list)}"` });

const SHAPES: Record<ShapeKey, ShapeSpec> = {
  rect: { name: 'Persegi panjang', w: 160, h: 100, tag: 'rect', geom: 'x="0" y="0" width="100" height="100"' },
  square: { name: 'Persegi', w: 120, h: 120, tag: 'rect', geom: 'x="0" y="0" width="100" height="100"' },
  rounded: { name: 'Persegi rounded', w: 120, h: 120, tag: 'rect', geom: 'x="0" y="0" width="100" height="100" rx="20" ry="20"' },
  circle: { name: 'Lingkaran', w: 120, h: 120, tag: 'ellipse', geom: 'cx="50" cy="50" rx="50" ry="50"' },
  ellipse: { name: 'Elips', w: 160, h: 100, tag: 'ellipse', geom: 'cx="50" cy="50" rx="50" ry="50"' },
  triangle: poly('Segitiga', 120, 110, '50% 0%, 0% 100%, 100% 100%'),
  rtriangle: poly('Segitiga siku-siku', 120, 110, '0% 0%, 0% 100%, 100% 100%'),
  diamond: poly('Belah ketupat', 120, 120, '50% 0%, 100% 50%, 50% 100%, 0% 50%'),
  parallelogram: poly('Jajar genjang', 160, 100, '20% 0%, 100% 0%, 80% 100%, 0% 100%'),
  trapezoid: poly('Trapesium', 160, 100, '20% 0%, 80% 0%, 100% 100%, 0% 100%'),
  pentagon: poly('Segilima', 120, 115, '50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%'),
  hexagon: poly('Segienam', 130, 115, '25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%'),
  octagon: poly('Segidelapan', 120, 120, '30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%'),
  star: poly('Bintang', 120, 115, '50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%'),
  arrow: poly('Panah', 160, 100, '0% 35%, 60% 35%, 60% 10%, 100% 50%, 60% 90%, 60% 65%, 0% 65%'),
  plus: poly('Tanda plus', 110, 110, '35% 0%, 65% 0%, 65% 35%, 100% 35%, 100% 65%, 65% 65%, 65% 100%, 35% 100%, 35% 65%, 0% 65%, 0% 35%, 35% 35%'),
  line: { name: 'Garis', w: 200, h: 12, tag: 'line', geom: 'x1="0" y1="6" x2="100" y2="6"', vb: [100, 12], cap: 'round' },
};

function makeShape(key: ShapeKey): Node {
  const d = SHAPES[key];
  const [vw, vh] = d.vb ?? [100, 100];
  const isLine = key === 'line';
  return {
    id: uid(), type: 'svg', name: d.name,
    props: {
      svg: svgMarkup(vw, vh, d.tag, d.geom, isLine
        ? { fill: 'none', stroke: DEFAULT_FILL, strokeWidth: 4, cap: 'round' }
        : { fill: DEFAULT_FILL, stroke: 'none', strokeWidth: 2, join: 'round' }),
    },
    styles: { display: 'block', width: `${d.w}px`, height: `${d.h}px`, flexShrink: '0' },
  };
}

function cell(name: string): Node {
  return {
    id: uid(), type: 'container', name,
    styles: { padding: '16px', minHeight: '80px', backgroundColor: '#f3f4f6', borderRadius: '8px' },
    children: [],
  };
}

function grid(cols: number): Node {
  return {
    id: uid(), type: 'container', name: `Grid ${cols} kolom`,
    styles: { display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: '16px', padding: '16px' },
    // Tablet: maksimal 2 kolom. Mobile: 1 kolom (mobile mewarisi tablet).
    responsive: {
      ...(cols > 2 ? { tablet: { styles: { gridTemplateColumns: 'repeat(2, 1fr)' } } } : {}),
      mobile: { styles: { gridTemplateColumns: '1fr' } },
    },
    children: Array.from({ length: cols }, (_, i) => cell(`Kolom ${i + 1}`)),
  };
}

export function makeElement(key: ElementKey): Node {
  if (isShape(key)) return makeShape(key);
  switch (key) {
    case 'flex':
      return {
        id: uid(), type: 'container', name: 'Flexbox',
        styles: { display: 'flex', gap: '16px', padding: '16px', alignItems: 'center', flexWrap: 'wrap' },
        children: [],
      };
    case 'grid2': return grid(2);
    case 'grid3': return grid(3);
    case 'grid4': return grid(4);
    case 'section':
      return {
        id: uid(), type: 'container', name: 'Section',
        styles: { width: '100%', padding: '64px 32px', backgroundColor: '#ffffff' },
        responsive: {
          tablet: { styles: { padding: '48px 24px' } },
          mobile: { styles: { padding: '40px 16px' } },
        },
        children: [],
      };
    case 'navbar':
      return {
        id: uid(), type: 'navbar', name: 'Navbar',
        styles: {
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          flexWrap: 'wrap', gap: '12px',
          padding: '16px 24px', backgroundColor: '#111827', color: '#ffffff',
        },
        responsive: { mobile: { styles: { padding: '12px 16px' } } },
        children: [
          { id: uid(), type: 'text', name: 'Logo', props: { text: $t('Logo') }, styles: { margin: '0', fontWeight: '700' } },
          { id: uid(), type: 'text', name: 'Menu utama', props: { text: $t('Karya   Layanan   Tentang') }, styles: { margin: '0' } },
        ],
      };
    case 'heading':
      return { id: uid(), type: 'heading', name: 'Judul', props: { text: $t('Judul baru') }, styles: { color: '#111827' } };
    case 'text':
      return { id: uid(), type: 'text', name: 'Teks', props: { text: $t('Teks baru') }, styles: { color: '#374151' } };
    case 'button':
      return {
        id: uid(), type: 'button', name: 'Tombol', props: { text: $t('Tombol') },
        styles: {
          backgroundColor: '#2563eb', color: '#ffffff', padding: '12px 24px',
          borderRadius: '8px', border: 'none', fontFamily: 'inherit',
        },
      };
    case 'image':
      return {
        id: uid(), type: 'image', name: 'Gambar',
        props: { src: 'https://placehold.co/400x260', alt: 'Gambar' },
        styles: { width: '400px', maxWidth: '100%' },
      };
    case 'hero':
      return {
        id: uid(), type: 'container', name: 'Hero',
        styles: {
          padding: '96px 32px', backgroundColor: '#f6f3ee', display: 'flex',
          flexDirection: 'column', alignItems: 'flex-start', gap: '16px',
        },
        responsive: {
          tablet: { styles: { padding: '72px 24px' } },
          mobile: { styles: { padding: '48px 20px' } },
        },
        children: [
          {
            id: uid(), type: 'heading', name: $t('Judul utama'),
            props: { text: $t('Bangun cerita yang layak diingat.') },
            styles: { margin: '0', fontSize: '56px', lineHeight: '1.05', color: '#16181d', maxWidth: '640px' },
            responsive: {
              tablet: { styles: { fontSize: '44px' } },
              mobile: { styles: { fontSize: '32px' } },
            },
          },
          {
            id: uid(), type: 'text', name: 'Deskripsi',
            props: { text: $t('Kami menyatukan strategi, desain, dan teknologi untuk pengalaman digital.') },
            styles: { margin: '0', color: '#4b5563', maxWidth: '520px' },
          },
          {
            id: uid(), type: 'button', name: 'CTA utama', props: { text: $t('Lihat karya') },
            styles: {
              backgroundColor: '#e6593c', color: '#ffffff', padding: '12px 24px',
              borderRadius: '999px', border: 'none', fontFamily: 'inherit',
            },
          },
        ],
      };
    case 'footer':
      return {
        id: uid(), type: 'container', name: 'Footer',
        styles: { padding: '32px', backgroundColor: '#111827', color: '#9ca3af', textAlign: 'center' },
        responsive: { mobile: { styles: { padding: '24px 16px' } } },
        children: [
          { id: uid(), type: 'text', name: 'Hak cipta', props: { text: $t('© 2026 Nama Perusahaan') }, styles: { margin: '0' } },
        ],
      };
  }
}
