import type { Node } from './types';

export const DEFAULT_TAGS: Record<Node['type'], string> = {
  container: 'div',
  navbar: 'nav',
  heading: 'h1',
  text: 'p',
  button: 'button',
  image: 'img',
  svg: 'span',
};

// Daftar putih tag yang boleh dipakai lewat properti `tag`.
export const ALLOWED_TAGS = new Set([
  'div', 'section', 'header', 'footer', 'nav', 'main', 'article', 'aside',
  'ul', 'ol', 'li', 'a', 'span', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'button', 'label', 'small', 'strong', 'em', 'b', 'i', 'figure', 'figcaption',
  'blockquote', 'address', 'time', 'dl', 'dt', 'dd',
]);

export function resolveTag(node: Node): string {
  return node.tag && ALLOWED_TAGS.has(node.tag) ? node.tag : DEFAULT_TAGS[node.type];
}

// Tautan antarhalaman proyek: nama berkas hasil ekspor, mis. "kontak.html" atau "kontak.html#form"
const PAGE_LINK = /^(?:\.\/)?[a-z0-9][a-z0-9-]{0,38}\.html?(?:[?#][^\s"'<>]*)?$/i;

// Hanya izinkan tautan yang aman. Selain itu jadi '#'.
export function safeHref(href?: string): string {
  const h = (href ?? '').trim();
  return /^(https?:|mailto:|tel:|#|\/)/i.test(h) || PAGE_LINK.test(h) ? h : '#';
}
