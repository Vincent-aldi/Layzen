import type { Node } from '../editor/types';
import { $t } from '../i18n/index';
export type ComponentType = 'Hero' | 'Navigasi' | 'Kartu UI' | 'Konten' | 'Layout' | 'Lainnya';

export interface ComponentDraft {
  key: string;
  name: string;
  type: ComponentType;
  description: string;
  structure: Node;
  nodes: number;
  preview?: Node;
}

export interface Extraction {
  items: ComponentDraft[];
  skipped: number;
}

const MAX_COMPONENTS = 12;
const MAX_NODES = 250;
const MIN_NODES = 3;
const MAX_CARDS = 2;
const MAX_BUTTONS = 3;

const kids = (n: Node): Node[] => n.children ?? [];

function count(n: Node): number {
  let c = 1;
  for (const k of kids(n)) c += count(k);
  return c;
}

function walk(n: Node, f: (n: Node) => void) {
  f(n);
  for (const k of kids(n)) walk(k, f);
}

function find(n: Node, pred: (n: Node) => boolean): Node | null {
  if (pred(n)) return n;
  for (const k of kids(n)) {
    const r = find(k, pred);
    if (r) return r;
  }
  return null;
}

const clip = (s: string, max: number) => (s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s);
const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

function textOf(n: Node): string {
  const parts: string[] = [];
  walk(n, (x) => {
    if (x.props?.text) parts.push(x.props.text);
  });
  return squash(parts.join(' '));
}

const headingOf = (n: Node) => find(n, (x) => x.type === 'heading' && !!x.props?.text);
const headingText = (n: Node) => squash(headingOf(n)?.props?.text ?? '');
const hasH1 = (n: Node) => !!find(n, (x) => x.type === 'heading' && x.tag === 'h1');
const hasImage = (n: Node) => !!find(n, (x) => x.type === 'image');

function linkCount(n: Node): number {
  let c = 0;
  walk(n, (x) => {
    if (x.props?.href) c++;
  });
  return c;
}

const transparent = (v?: string) => !v || v === 'transparent' || /^rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)$/.test(v);

// Tombol asli, atau tautan yang berpenampilan tombol (berlatar warna dan berpadding)
function isButtonLike(n: Node): boolean {
  if (n.type === 'button') return true;
  const s = n.styles ?? {};
  return n.tag === 'a' && !!n.props?.text && !transparent(s.backgroundColor) && !!s.padding && s.padding !== '0px';
}
const hasButton = (n: Node) => !!find(n, isButtonLike);

// Bentuk pohon tanpa isi dan gaya: dua kartu dengan susunan sama punya bentuk yang sama
function shape(n: Node): string {
  return `${n.type}${n.tag ? ':' + n.tag : ''}[${kids(n).map(shape).join(',')}]`;
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

// Hasil ekstraksi harus berakar container. Elemen lain dibungkus, dan posisi bebas pada akar dibuang
// karena komponen akan diletakkan di mana saja oleh pengguna.
function asRoot(n: Node, name: string): Node {
  const copy = clone(n);
  if (copy.type === 'container') {
    delete copy.free;
    delete copy.hidden;
    if (copy.responsive) {
      delete copy.responsive.tablet?.free;
      delete copy.responsive.mobile?.free;
    }
    return { ...copy, name: clip(name, 100) };
  }
  delete copy.free;
  return { id: 'root', type: 'container', name: clip(name, 100), styles: {}, children: [copy] };
}

// Lewati pembungkus tunggal (misalnya <div class="wrapper"> yang memuat seluruh halaman)
function topBlocks(root: Node): Node[] {
  let cur = root;
  for (let i = 0; i < 3; i++) {
    const only = kids(cur);
    if (only.length === 1 && only[0].type === 'container' && kids(only[0]).length > 1) cur = only[0];
    else break;
  }
  return kids(cur).filter((b) => !b.hidden);
}

// Mencari sekelompok saudara berstruktur sama (kartu) di dalam sebuah blok
function findCard(block: Node): Node | null {
  const queue: [Node, number][] = [[block, 0]];
  while (queue.length) {
    const [n, depth] = queue.shift()!;
    const groups = new Map<string, Node[]>();
    for (const c of kids(n)) {
      if (c.type !== 'container') continue;
      const sig = shape(c);
      groups.set(sig, [...(groups.get(sig) ?? []), c]);
    }
    for (const g of groups.values()) {
      const sample = g[0];
      const size = count(sample);
      if (g.length >= 2 && size >= MIN_NODES && size <= 60 && (headingOf(sample) || textOf(sample).length > 20)) return sample;
    }
    if (depth < 4) for (const c of kids(n)) queue.push([c, depth + 1]);
  }
  return null;
}

function buttonSig(n: Node): string {
  const s = n.styles ?? {};
  return ['backgroundColor', 'color', 'padding', 'borderRadius', 'border', 'fontSize', 'fontWeight'].map((k) => s[k] ?? '').join('|');
}

export function extractComponents(root: Node, templateName: string): Extraction {
  const items: ComponentDraft[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  const from = $t('Diekstrak otomatis dari template "{0}". Tinjau dulu sebelum ditayangkan.', clip(templateName, 80));
  const title = clip(templateName, 40);

  const add = (type: ComponentType, label: string, node: Node, id: string): boolean => {
    const size = count(node);
    if (size < 2 && type !== 'Lainnya') return false;
    if (size > MAX_NODES) {
      skipped++;
      return false;
    }
    const dedupe = `${type}|${shape(node)}|${headingText(node)}|${node.props?.text ?? ''}`;
    if (seen.has(dedupe) || items.length >= MAX_COMPONENTS) return false;
    seen.add(dedupe);
    items.push({
      key: id,
      name: clip(label, 100),
      type,
      description: from.slice(0, 300),
      structure: asRoot(node, label),
      nodes: size,
    });
    return true;
  };

  const blocks = topBlocks(root);

  let heroDone = false;
  const rest: Node[] = [];
  const contentBlocks: Node[] = [];
  blocks.forEach((b, i) => {
    const tag = b.tag ?? '';
    if (tag === 'footer') {
      add('Layout', `Footer - ${title}`, b, `footer-${b.id}`);
      return;
    }
    const nav = b.type === 'navbar' || tag === 'nav' || (tag === 'header' && linkCount(b) >= 2 && !hasH1(b));
    if (nav && count(b) >= MIN_NODES) {
      add('Navigasi', `Navbar - ${title}`, b, `nav-${b.id}`);
      return;
    }
    const heading = headingText(b);
    const heroish = hasH1(b) || (i <= 3 && !!heading && (hasButton(b) || hasImage(b)));
    if (!heroDone && heroish && i <= 4) {
      heroDone = add('Hero', `Hero - ${clip(heading || title, 50)}`, b, `hero-${b.id}`);
      if (heroDone) {
        contentBlocks.push(b);
        return;
      }
    }
    rest.push(b);
    contentBlocks.push(b);
  });

  let cards = 0;
  for (const b of contentBlocks) {
    if (cards >= MAX_CARDS) break;
    const card = findCard(b);
    if (card && add('Kartu UI', `Kartu - ${clip(headingText(card) || textOf(card), 50) || title}`, card, `card-${card.id}`)) cards++;
  }

  for (const b of rest) {
    const heading = headingText(b);
    if (heading && count(b) >= MIN_NODES) add('Konten', `Section - ${clip(heading, 50)}`, b, `sec-${b.id}`);
  }

  const sigs = new Set<string>();
  const buttons: Node[] = [];
  walk(root, (n) => {
    if (buttons.length >= MAX_BUTTONS || !isButtonLike(n)) return;
    const sig = buttonSig(n);
    if (sigs.has(sig)) return;
    sigs.add(sig);
    buttons.push(n);
  });
  for (const n of buttons) add('Lainnya', `Tombol - ${clip(squash(n.props?.text ?? '') || $t('Tanpa teks'), 40)}`, n, `btn-${n.id}`);

  return { items, skipped };
}

export function extractWithPreview(payload: Node, preview: Node, templateName: string): Extraction {
  const main = extractComponents(payload, templateName);
  if (preview === payload) return main;
  const alt = extractComponents(preview, templateName);
  if (alt.items.length === main.items.length) main.items.forEach((c, i) => (c.preview = alt.items[i].structure));
  return main;
}
