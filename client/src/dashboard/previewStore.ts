import { api } from '../api';
import type { Node } from '../editor/types';
import { treeOfDocument } from '../editor/pages';

const cache = new Map<string, Node | null>();
const waiting = new Map<number, { key: string; resolve: (n: Node | null) => void }[]>();
let timer: ReturnType<typeof setTimeout> | null = null;

async function flush() {
  timer = null;
  const batch = [...waiting.entries()];
  waiting.clear();
  const ids = batch.map(([id]) => id);
  const data: Record<string, Node> = {};
  for (let i = 0; i < ids.length; i += 24) {
    try {
      Object.assign(data, await api<Record<string, Node>>('/projects/previews?ids=' + ids.slice(i, i + 24).join(',')));
    } catch { /* kartu tetap memakai wireframe */ }
  }
  for (const [id, list] of batch) {
    const node = treeOfDocument(data[id]);
    for (const w of list) { cache.set(w.key, node); w.resolve(node); }
  }
}

export function loadStructure(id: number, version: string): Promise<Node | null> {
  const key = `${id}@${version}`;
  if (cache.has(key)) return Promise.resolve(cache.get(key) ?? null);
  return new Promise((resolve) => {
    const list = waiting.get(id) ?? [];
    list.push({ key, resolve });
    waiting.set(id, list);
    timer ??= setTimeout(flush, 40);
  });
}