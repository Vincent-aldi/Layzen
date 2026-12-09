export const MIN_PREVIEW_WIDTH = 280;
export const MAX_PREVIEW_WIDTH = 1920;

export const clampWidth = (n: number): number =>
  Math.min(MAX_PREVIEW_WIDTH, Math.max(MIN_PREVIEW_WIDTH, Math.round(Number.isFinite(n) ? n : MIN_PREVIEW_WIDTH)));

export const previewScale = (availableWidth: number, deviceWidth: number): number =>
  Math.max(0.1, Math.min(1, availableWidth / deviceWidth));

export type LinkKind =
  | { type: 'anchor' }                  
  | { type: 'page'; id: string }       
  | { type: 'missing'; href: string }   
  | { type: 'external'; href: string }; 

export function classifyHref(href: string, pages: { id: string; slug: string }[]): LinkKind {
  const h = href.trim();
  if (h === '' || h.startsWith('#')) return { type: 'anchor' };
  if (/^[a-z][a-z0-9+.-]*:/i.test(h) || h.startsWith('//')) return { type: 'external', href: h };
  if (h === '/' || h === './') return pages[0] ? { type: 'page', id: pages[0].id } : { type: 'missing', href: h };

  const m = /^(?:\.\/|\/)?([a-z0-9-]+)\.html?(?:[?#].*)?$/i.exec(h);
  if (m) {
    const page = pages.find((p) => p.slug === m[1].toLowerCase());
    if (page) return { type: 'page', id: page.id };
  }
  return { type: 'missing', href: h };
}
