import type { Node } from './types';
import { $t } from '../i18n/index';

export const sample: Node = {
  id: 'root',
  type: 'container',
  name: 'Halaman',
  styles: { padding: '24px', fontFamily: 'sans-serif' },
  children: [
    {
      id: 'h',
      type: 'heading',
      name: $t('Judul utama'),
      props: { text: $t('Halo Dunia') },
      styles: { color: '#111827' },
    },
    {
      id: 'b',
      type: 'button',
      name: 'CTA utama',
      props: { text: $t('Daftar') },
      styles: {
        backgroundColor: '#2563eb',
        color: '#ffffff',
        padding: '12px 24px',
        borderRadius: '8px',
        border: 'none',
        fontFamily: 'inherit',
      },
    },
  ],
};
