import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Node } from './types';

export interface SavedComponent {
  id: string;
  name: string;
  node: Node;
}

interface LibraryState {
  items: SavedComponent[];
  add: (name: string, node: Node) => void;
  remove: (id: string) => void;
}

// Tersimpan di localStorage browser. Nanti bisa dipindah ke tabel component_templates.
export const useLibrary = create<LibraryState>()(
  persist(
    (set) => ({
      items: [],
      add: (name, node) =>
        set((s) => ({
          items: [{ id: crypto.randomUUID().slice(0, 8), name, node }, ...s.items],
        })),
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
    }),
    { name: 'layzen.library' }
  )
);
