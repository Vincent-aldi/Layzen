import type { Node } from './types';
import { $t } from '../i18n/index';

export interface PageMeta { id: string; name: string; slug: string }
export interface ProjectDocument {
  id: 'project';
  type: 'project';
  schemaVersion: 2;
  pages: (PageMeta & { tree: Node })[];
}

export const MAX_PAGES = 30;
export const MAX_PAGE_NAME = 60;
export const FIRST_SLUG = 'index';

const RESERVED = new Set(['style', 'assets']);

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export const isProjectDocument = (v: unknown): v is ProjectDocument =>
  isObj(v) && v.type === 'project' && Array.isArray(v.pages);

export const newPageId = () => 'pg-' + Math.random().toString(36).slice(2, 10);

// "Tentang Kami!" -> "tentang-kami"
export function slugify(text: string): string {
  const s = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return s || 'halaman';
}

export const isValidSlug = (s: string) => /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(s);

// Slug unik di antara `taken`; 'index' hanya untuk halaman pertama
export function uniqueSlug(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const clean = (b: string) => (b === FIRST_SLUG || RESERVED.has(b) ? `${b}-2` : b);
  let slug = clean(isValidSlug(base) ? base : slugify(base));
  if (!used.has(slug)) return slug;
  const root = slug.replace(/-\d+$/, '');
  for (let i = 2; ; i++) {
    slug = `${root}-${i}`.slice(0, 40);
    if (!used.has(slug)) return slug;
  }
}

// Halaman pertama selalu 'index'; halaman lain tidak boleh memakai 'index' dan slug harus unik
export function normalizeSlugs(pages: PageMeta[]): PageMeta[] {
  const out: PageMeta[] = [];
  const taken = new Set<string>([FIRST_SLUG]);
  pages.forEach((p, i) => {
    if (i === 0) {
      out.push({ ...p, slug: FIRST_SLUG });
      return;
    }
    const slug = isValidSlug(p.slug) && !taken.has(p.slug) && p.slug !== FIRST_SLUG && !RESERVED.has(p.slug)
      ? p.slug
      : uniqueSlug(slugify(p.name), taken);
    taken.add(slug);
    out.push({ ...p, slug });
  });
  return out;
}

export function uniqueName(base: string, names: string[]): string {
  if (!names.includes(base)) return base;
  for (let i = 2; ; i++) if (!names.includes(`${base} ${i}`)) return `${base} ${i}`;
}

export const blankPageTree = (): Node => ({
  id: 'root',
  type: 'container',
  name: 'Halaman',
  styles: { padding: '24px', minHeight: '400px' },
  children: [],
});

export interface ParsedDocument { pages: PageMeta[]; trees: Record<string, Node>; activeId: string }

// Terima format lama (pohon root) maupun pembungkus banyak halaman.
export function parseDocument(raw: unknown, fallback: Node = blankPageTree()): ParsedDocument {
  if (isProjectDocument(raw)) {
    const valid = raw.pages.filter(
      (p) => isObj(p) && typeof p.id === 'string' && isObj(p.tree) && typeof (p.tree as Node).id === 'string'
    );
    if (valid.length) {
      const seen = new Set<string>();
      const metas: PageMeta[] = [];
      const trees: Record<string, Node> = {};
      valid.slice(0, MAX_PAGES).forEach((p, i) => {
        let id = p.id;
        if (seen.has(id)) id = newPageId();
        seen.add(id);
        metas.push({ id, name: typeof p.name === 'string' && p.name.trim() ? p.name.slice(0, MAX_PAGE_NAME) : $t('Halaman {0}', i + 1), slug: typeof p.slug === 'string' ? p.slug : '' });
        trees[id] = p.tree;
      });
      const pages = normalizeSlugs(metas);
      return { pages, trees, activeId: pages[0].id };
    }
  }
  const tree = isObj(raw) && typeof (raw as unknown as Node).id === 'string' ? (raw as unknown as Node) : fallback;
  const id = newPageId();
  return { pages: [{ id, name: 'Beranda', slug: FIRST_SLUG }], trees: { [id]: tree }, activeId: id };
}

// Dokumen yang disimpan: 1 halaman = pohon saja (format lama), 2+ halaman = pembungkus
export function buildDocument(pages: PageMeta[], trees: Record<string, Node>): Node | ProjectDocument {
  if (pages.length === 1) return trees[pages[0].id];
  return {
    id: 'project',
    type: 'project',
    schemaVersion: 2,
    pages: pages.map((p) => ({ ...p, tree: trees[p.id] })),
  };
}

// Pohon halaman pertama dari dokumen apa pun (untuk thumbnail di dashboard)
export function treeOfDocument(raw: unknown): Node | null {
  if (isProjectDocument(raw)) {
    const first = raw.pages.find((p) => isObj(p) && isObj(p.tree));
    return first ? first.tree : null;
  }
  return isObj(raw) && typeof (raw as unknown as Node).id === 'string' ? (raw as unknown as Node) : null;
}
