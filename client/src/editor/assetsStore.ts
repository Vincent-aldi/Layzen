import { makeElement } from './presets';
import type { Node } from './types';

// Aset dari pustaka (gambar, font, skrip, CSS) yang ditampilkan di tab Aset.
export interface LibraryAsset {
  id: string;
  name: string;
  kind: 'image' | 'font' | 'script' | 'style' | 'file';
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
  credit: string | null;
}

export interface LibraryPage {
  items: LibraryAsset[];
  total: number;
  page: number;
  per: number;
  counts: { all: number; image: number; font: number; file: number };
}

const cache = new Map<string, LibraryAsset>();
export const rememberAssets = (list: LibraryAsset[]) => list.forEach((a) => cache.set(a.id, a));
export const getAsset = (id: string) => cache.get(id);

export const assetUrl = (id: string) => `/api/assets/${id}`;

const altFrom = (name: string) => name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, 100) || 'Gambar';

export function assetNode(a: LibraryAsset): Node {
  const el = makeElement('image');
  const alt = altFrom(a.name);
  return {
    ...el,
    name: alt.slice(0, 50),
    props: { ...(el.props ?? {}), src: assetUrl(a.id), alt },
    styles: { ...(el.styles ?? {}), ...(a.width ? { width: Math.min(a.width, 640) + 'px' } : {}) },
  };
}
