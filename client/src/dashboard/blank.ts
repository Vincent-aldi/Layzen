import type { Node } from '../editor/types';

export const BLANK: Node = {
  id: 'root',
  type: 'container',
  name: 'Halaman',
  styles: { padding: '24px', minHeight: '400px' },
  children: [],
};
