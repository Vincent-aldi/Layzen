import type { Node } from './types';
import { serializeSvg } from './svgSafe';
import { ALLOWED_TAGS, DEFAULT_TAGS, safeHref } from './tags';
import { cleanStyles, isSafeSrc } from './cssSafe';
import { usePlatform } from '../platformStore';
import { $t } from '../i18n/index';

const VIEW_WIDTH = 1280;
const TAILWIND_SRC = 'https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.1.11';
const MAX_ELEMENTS = 1500;
const MAX_NODES = 2000;
const MAX_DEPTH = 40;
const MAX_CSS = 500_000;

export interface ImportResult {
  node: Node;
  count: number;
  skipped: string[];
  notes: string[];
  page: boolean;
}

interface MatchedRule {
  style: CSSStyleDeclaration;
  spec: number;
  order: number;
}

interface Env {
  win: Window;
  refWin: Window;
  refDoc: Document;
  refBodyCs: CSSStyleDeclaration;
  refCache: Map<string, CSSStyleDeclaration>;
  skipped: Set<string>;
  count: number;
  css: boolean;
  notes: Set<string>;
  dropped: number;
  localImages: number;
  rules: { sels: string[]; style: CSSStyleDeclaration }[] | null;
  matched: WeakMap<Element, MatchedRule[]>;
}

const uid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 12);
const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
const num = (v: string) => parseFloat(v) || 0;

/* Sanitasi HTML */

const REMOVE_TAGS = new Set([
  'script', 'style', 'iframe', 'frame', 'frameset', 'object', 'embed', 'link', 'meta',
  'base', 'noscript', 'template', 'applet', 'foreignobject', 'use', 'animate', 'set',
  'animatetransform', 'animatemotion',
]);

interface Parsed {
  body: string;
  bodyClass: string;
  bodyStyle: string;
  styleText: string;
  links: string[];
}

function parseInput(raw: string): Parsed {
  const doc = new DOMParser().parseFromString(raw, 'text/html');
  const styleText = Array.from(doc.querySelectorAll('style'))
    .filter((el) => (el.getAttribute('type') ?? '').toLowerCase() !== 'text/tailwindcss')
    .map((el) => el.textContent ?? '')
    .join('\n');
  const links = Array.from(doc.querySelectorAll('link'))
    .filter((el) => /stylesheet/i.test(el.getAttribute('rel') ?? ''))
    .map((el) => el.getAttribute('href') ?? '');

  doc.body.querySelectorAll('*').forEach((el) => {
    if (REMOVE_TAGS.has(el.localName.toLowerCase())) {
      el.remove();
      return;
    }
    for (const attr of Array.from(el.attributes)) {
      const n = attr.name.toLowerCase();
      // eslint-disable-next-line no-control-regex
      const v = attr.value.toLowerCase().replace(/[\s\u0000-\u001f]+/g, '');
      if (n.startsWith('on') || n === 'srcdoc') {
        el.removeAttribute(attr.name);
      } else if (/^(javascript|vbscript):/.test(v)) {
        el.removeAttribute(attr.name);
      } else if (
        v.startsWith('data:') &&
        !(n === 'src' && v.startsWith('data:image/') && !v.startsWith('data:image/svg'))
      ) {
        el.removeAttribute(attr.name);
      }
    }
  });
  return {
    body: doc.body.innerHTML,
    bodyClass: doc.body.getAttribute('class') ?? '',
    bodyStyle: doc.body.getAttribute('style') ?? '',
    styleText,
    links,
  };
}

/* Iframe pengolah */

function makeFrame(srcdoc: string, allowScripts: boolean): Promise<HTMLIFrameElement> {
  return new Promise((resolve, reject) => {
    const f = document.createElement('iframe');
    f.setAttribute('sandbox', allowScripts ? 'allow-same-origin allow-scripts' : 'allow-same-origin');
    f.setAttribute('aria-hidden', 'true');
    f.tabIndex = -1;
    f.style.cssText = `position:fixed;left:-10000px;top:0;width:${VIEW_WIDTH}px;height:900px;border:0;pointer-events:none;`;
    f.onload = () => resolve(f);
    f.onerror = () => reject(new Error($t('Gagal menyiapkan area pengolah.')));
    f.srcdoc = srcdoc;
    document.body.appendChild(f);
  });
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

async function waitForTailwind(f: HTMLIFrameElement) {
  const doc = f.contentDocument;
  if (!doc) throw new Error($t('Area pengolah tidak dapat diakses.'));
  const t0 = Date.now();
  while (Date.now() - t0 < 8000) {
    if (doc.head.querySelector('style')) {
      await sleep(150);
      await nextFrame();
      return;
    }
    await sleep(60);
  }
  throw new Error($t('Tailwind gagal dimuat. Periksa koneksi internet, lalu coba lagi.'));
}

async function waitForCss(f: HTMLIFrameElement) {
  const doc = f.contentDocument;
  if (!doc) throw new Error($t('Area pengolah tidak dapat diakses.'));
  await Promise.race([doc.fonts?.ready ?? Promise.resolve(), sleep(1500)]);
  await sleep(60);
  await nextFrame();
}

/* CSS */

function splitSelectors(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function specificity(sel: string): number {
  const t = sel.replace(/:where\([^)]*\)/g, '').replace(/\[[^\]]*\]/g, ' [] ');
  const a = (t.match(/#[\w-]+/g) ?? []).length;
  const b = (t.match(/\.[\w-]+|\[\]|:(?!:)(?!not\(|is\(|where\(|has\()[\w-]+/g) ?? []).length;
  const c = (t.match(/(^|[\s>+~(])[a-zA-Z][\w-]*|::[\w-]+/g) ?? []).length;
  return Math.min(a, 99) * 10000 + Math.min(b, 99) * 100 + Math.min(c, 99);
}

function collectRules(env: Env) {
  if (env.rules) return env.rules;
  const out: { sels: string[]; style: CSSStyleDeclaration }[] = [];
  const walk = (list: CSSRuleList) => {
    for (const r of Array.from(list)) {
      if ('selectorText' in r && 'style' in r) {
        out.push({ sels: splitSelectors((r as CSSStyleRule).selectorText), style: (r as CSSStyleRule).style });
      } else if ('media' in r && 'cssRules' in r) {
        if (env.win.matchMedia((r as CSSMediaRule).media.mediaText).matches) walk((r as CSSMediaRule).cssRules);
      } else if ('conditionText' in r && 'cssRules' in r) {
        const cond = (r as CSSSupportsRule).conditionText;
        const supports = (env.win as Window & { CSS?: { supports?: (c: string) => boolean } }).CSS?.supports;
        if (supports ? supports(cond) : true) walk((r as CSSSupportsRule).cssRules);
      } else if ('cssRules' in r) {
        walk((r as CSSGroupingRule).cssRules);
      }
    }
  };
  for (const sheet of Array.from(env.win.document.styleSheets)) {
    try {
      walk(sheet.cssRules);
    } catch {
      /* stylesheet lintas-origin tidak bisa dibaca */
    }
  }
  env.rules = out;
  return out;
}

function matchedRules(el: Element, env: Env): MatchedRule[] {
  const cached = env.matched.get(el);
  if (cached) return cached;
  const list: MatchedRule[] = [];
  collectRules(env).forEach((r, order) => {
    for (const sel of r.sels) {
      try {
        if (el.matches(sel)) list.push({ style: r.style, spec: specificity(sel), order });
      } catch {
        /* selektor yang tidak didukung */
      }
    }
  });
  env.matched.set(el, list);
  return list;
}

function declared(el: Element, prop: string, env: Env): string | undefined {
  let best: { v: string; imp: number; spec: number; order: number } | null = null;
  const consider = (v: string, imp: boolean, spec: number, order: number) => {
    if (!v) return;
    const c = { v, imp: imp ? 1 : 0, spec, order };
    if (!best || c.imp > best.imp || (c.imp === best.imp && (c.spec > best.spec || (c.spec === best.spec && c.order >= best.order)))) best = c;
  };
  for (const m of matchedRules(el, env)) {
    consider(m.style.getPropertyValue(prop), m.style.getPropertyPriority(prop) === 'important', m.spec, m.order);
  }
  const inline = (el as HTMLElement).style;
  if (inline) consider(inline.getPropertyValue(prop), inline.getPropertyPriority(prop) === 'important', 1e9, 1e9);
  return (best as { v: string } | null)?.v.trim();
}

const NO_VALUE = /^(auto|none|normal|initial|inherit|unset|revert|revert-layer)$/i;

function declaredSize(el: Element, prop: string, computed: string, env: Env): string | undefined {
  const v = declared(el, prop, env);
  if (!v || NO_VALUE.test(v)) return undefined;
  return /var\(/.test(v) ? computed : v;
}

function refStyle(tag: string, env: Env): CSSStyleDeclaration {
  let cs = env.refCache.get(tag);
  if (!cs) {
    const el = env.refDoc.createElement(tag);
    env.refDoc.body.appendChild(el);
    cs = env.refWin.getComputedStyle(el);
    env.refCache.set(tag, cs);
  }
  return cs;
}

/* Warna */

let ctx2d: CanvasRenderingContext2D | null = null;

// Ubah warna apa pun (oklch, rgb, dll.) menjadi hex atau rgba
function toColor(v: string): string {
  if (!v || v === 'transparent') return 'transparent';
  if (!ctx2d) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 1;
    ctx2d = cv.getContext('2d', { willReadFrequently: true });
  }
  if (!ctx2d) return v;
  ctx2d.clearRect(0, 0, 1, 1);
  ctx2d.fillStyle = '#000';
  ctx2d.fillStyle = v;
  ctx2d.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx2d.getImageData(0, 0, 1, 1).data;
  if (a === 0) return 'transparent';
  if (a === 255) return '#' + [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('');
  return `rgba(${r}, ${g}, ${b}, ${+(a / 255).toFixed(2)})`;
}

/* Ekstraksi gaya */

const INHERITED = new Set([
  'color', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight',
  'letterSpacing', 'textAlign', 'textTransform', 'whiteSpace', 'listStyleType',
]);

const COLOR_PROPS = new Set(['color', 'backgroundColor']);

const FORCE_ROOT = new Set(['color', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight']);

const SIMPLE = [
  'display', 'position', 'flexDirection', 'flexWrap', 'justifyContent', 'alignItems',
  'alignContent', 'alignSelf', 'justifySelf', 'justifyItems', 'flexGrow', 'flexShrink',
  'flexBasis', 'order', 'gridColumn', 'gridRow', 'gridAutoFlow',
  'color', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight',
  'letterSpacing', 'textAlign', 'textTransform', 'whiteSpace', 'listStyleType',
  'backgroundColor', 'opacity', 'boxShadow', 'objectFit', 'objectPosition', 'aspectRatio',
  'zIndex', 'transform', 'filter', 'backdropFilter', 'verticalAlign',
  'float', 'clear', 'textShadow', 'textOverflow', 'wordBreak', 'overflowWrap', 'cursor',
  'visibility', 'borderCollapse', 'borderSpacing',
];

const RENDERED_AS_OWN_TAG = new Set([...ALLOWED_TAGS, 'img', 'button']);
const SIDES = ['Top', 'Right', 'Bottom', 'Left'] as const;
const CORNERS = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'] as const;

const RANK: Record<string, number> = { sm: 1, md: 2, lg: 3, xl: 4 };

function activeClasses(cls: string): string[] {
  const items: { base: string; rank: number; i: number }[] = [];
  cls.split(/\s+/).filter(Boolean).forEach((c, i) => {
    const parts = c.split(':');
    const base = parts.pop() ?? '';
    if (parts.every((v) => v in RANK)) {
      items.push({ base, rank: Math.max(0, ...parts.map((v) => RANK[v])), i });
    }
  });
  return items.sort((a, b) => a.rank - b.rank || a.i - b.i).map((x) => x.base);
}

const lastMatch = (classes: string[], re: RegExp) => [...classes].reverse().find((c) => re.test(c));

// Lebar/tinggi hanya disimpan jika ditulis eksplisit lewat class, agar tata letak cair tidak berubah jadi piksel tetap.
function sizeFromClass(classes: string[], axis: 'w' | 'h', computed: string): string | undefined {
  const c = lastMatch(classes, new RegExp(`^(${axis}|size)-`));
  if (!c) return undefined;
  const v = c.slice(c.indexOf('-') + 1);
  if (v === 'auto') return undefined;
  if (v === 'full') return '100%';
  if (v === 'fit') return 'fit-content';
  if (v === 'max') return 'max-content';
  if (v === 'min') return 'min-content';
  if (v === 'screen') return axis === 'w' ? '100vw' : undefined;
  const frac = v.match(/^(\d+)\/(\d+)$/);
  if (frac) return `${+((100 * +frac[1]) / +frac[2]).toFixed(4)}%`;
  return computed;
}

function limitFromClass(
  classes: string[],
  prefix: 'max-w' | 'min-w' | 'max-h' | 'min-h',
  computed: string
): string | undefined {
  const c = lastMatch(classes, new RegExp(`^${prefix}-`));
  if (!c) return undefined;
  const v = c.slice(prefix.length + 1);
  if (v === 'full') return '100%';
  if (v === 'screen' || v === 'none' || v === 'auto') return undefined;
  return computed;
}

function box(v: string[]): string {
  const [t, r, b, l] = v;
  if (t === r && r === b && b === l) return t;
  if (t === b && r === l) return `${t} ${r}`;
  return `${t} ${r} ${b} ${l}`;
}

const clampPx = (v: string) =>
  v.replace(/(\d+(?:\.\d+)?(?:e[+-]?\d+)?)px/g, (m, n) => (parseFloat(n) > 9999 ? '9999px' : m));

function extractStyles(
  el: Element,
  parentEl: Element,
  isRoot: boolean,
  env: Env
): Record<string, string> {
  const tag = el.localName.toLowerCase();
  const cs = env.win.getComputedStyle(el);
  const parentCs = env.win.getComputedStyle(parentEl);
  const ref = refStyle(RENDERED_AS_OWN_TAG.has(tag) ? tag : 'div', env);
  const classes = activeClasses(el.getAttribute('class') ?? '');
  const out: Record<string, string> = {};

  const val = (s: CSSStyleDeclaration, p: string) => s.getPropertyValue(kebab(p));

  const baseOf = (p: string): string => {
    if (!INHERITED.has(p)) return val(ref, p);
    if (val(ref, p) !== val(env.refBodyCs, p)) return val(ref, p);
    return isRoot ? val(env.refBodyCs, p) : val(parentCs, p);
  };

  for (const p of SIMPLE) {
    const v = val(cs, p);
    if (!v) continue;
    const force = isRoot && FORCE_ROOT.has(p);
    if (v === baseOf(p) && !force) continue;
    out[p] = COLOR_PROPS.has(p) ? toColor(v) : v;
  }

  const td = val(cs, 'textDecorationLine');
  if (td && td !== val(ref, 'textDecorationLine')) out.textDecoration = td;

  // Posisi
  if (val(cs, 'position') !== 'static') {
    for (const s of ['top', 'right', 'bottom', 'left']) {
      const v = val(cs, s);
      if (v && v !== 'auto') out[s] = v;
    }
  }

  // Padding dan margin
  const pad = SIDES.map((s) => val(cs, `padding${s}`));
  if (SIDES.some((s, i) => pad[i] !== val(ref, `padding${s}`))) out.padding = box(pad);

  const mar = SIDES.map((s) => val(cs, `margin${s}`));
  if (env.css) {
    if (declared(el, 'margin-left', env) === 'auto') mar[3] = 'auto';
    if (declared(el, 'margin-right', env) === 'auto') mar[1] = 'auto';
  } else {
    if (classes.some((c) => /^(m|mx|ml)-auto$/.test(c))) mar[3] = 'auto';
    if (classes.some((c) => /^(m|mx|mr)-auto$/.test(c))) mar[1] = 'auto';
  }
  if (SIDES.some((s, i) => mar[i] !== val(ref, `margin${s}`))) out.margin = box(mar);

  // Gap
  const rg = val(cs, 'rowGap');
  const cg = val(cs, 'columnGap');
  if ((rg && rg !== 'normal') || (cg && cg !== 'normal')) out.gap = rg === cg ? rg : `${rg} ${cg}`;

  // Ukuran
  const w = env.css ? declaredSize(el, 'width', val(cs, 'width'), env) : sizeFromClass(classes, 'w', val(cs, 'width'));
  if (w) out.width = w;
  const h = env.css ? declaredSize(el, 'height', val(cs, 'height'), env) : sizeFromClass(classes, 'h', val(cs, 'height'));
  if (h) out.height = h;
  if (env.css && !out.width && el.localName === 'img' && /^\d+$/.test(el.getAttribute('width') ?? '')) out.width = `${el.getAttribute('width')}px`;
  if (env.css && !out.height && el.localName === 'img' && /^\d+$/.test(el.getAttribute('height') ?? '')) out.height = `${el.getAttribute('height')}px`;
  for (const [key, prefix] of [
    ['maxWidth', 'max-w'],
    ['minWidth', 'min-w'],
    ['maxHeight', 'max-h'],
    ['minHeight', 'min-h'],
  ] as const) {
    const v = env.css
      ? declaredSize(el, kebab(key), val(cs, key), env)
      : limitFromClass(classes, prefix, val(cs, key));
    if (v) out[key] = v;
  }

  if (env.css && val(cs, 'boxSizing') === 'content-box' && (out.width || out.height || out.maxWidth || out.minWidth || out.maxHeight || out.minHeight)) {
    out.boxSizing = 'content-box';
  }

  if (val(cs, 'display').includes('grid')) {
    const gc = lastMatch(classes, /^grid-cols-\d+$/);
    const computed = val(cs, 'gridTemplateColumns');
    if (env.css) {
      const col = declaredSize(el, 'grid-template-columns', computed, env);
      const row = declaredSize(el, 'grid-template-rows', val(cs, 'gridTemplateRows'), env);
      if (col) out.gridTemplateColumns = col;
      else if (computed && computed !== 'none') out.gridTemplateColumns = computed;
      if (row) out.gridTemplateRows = row;
    } else if (gc) out.gridTemplateColumns = `repeat(${gc.slice(10)}, minmax(0, 1fr))`;
    else if (computed && computed !== 'none') out.gridTemplateColumns = computed;
  }

  // Border
  const bw = SIDES.map((s) => num(val(cs, `border${s}Width`)));
  const rbw = SIDES.map((s) => num(val(ref, `border${s}Width`)));
  if (bw.some((x) => x > 0)) {
    const st = SIDES.map((s) => val(cs, `border${s}Style`));
    const col = SIDES.map((s) => toColor(val(cs, `border${s}Color`)));
    const same =
      bw.every((x) => x === bw[0]) && st.every((x) => x === st[0]) && col.every((x) => x === col[0]);
    if (same) {
      out.border = `${bw[0]}px ${st[0]} ${col[0]}`;
    } else {
      SIDES.forEach((s, i) => {
        if (bw[i] > 0) out[`border${s}`] = `${bw[i]}px ${st[i]} ${col[i]}`;
        else if (rbw[i] > 0) out[`border${s}`] = 'none';
      });
    }
  } else if (rbw.some((x) => x > 0)) {
    out.border = 'none';
  }

  // Sudut membulat
  const radii = CORNERS.map((c) => clampPx(val(cs, `border${c}Radius`)));
  if (radii.some((r) => r !== '0px')) {
    if (radii.every((r) => r === radii[0])) out.borderRadius = radii[0];
    else CORNERS.forEach((c, i) => (out[`border${c}Radius`] = radii[i]));
  }

  // Overflow
  const ox = val(cs, 'overflowX');
  const oy = val(cs, 'overflowY');
  if (ox !== 'visible' || oy !== 'visible') {
    if (ox === oy) out.overflow = ox;
    else {
      out.overflowX = ox;
      out.overflowY = oy;
    }
  }

  // Gambar latar (termasuk gradasi)
  const bgi = val(cs, 'backgroundImage');
  if (bgi && bgi !== 'none') {
    out.backgroundImage = bgi;
    for (const p of ['backgroundSize', 'backgroundPosition', 'backgroundRepeat']) {
      const v = val(cs, p);
      if (v !== val(ref, p)) out[p] = v;
    }
  }

  return cleanStyles(out, () => env.dropped++);
}

/* Konversi DOM ke node */

const SKIP_SILENT = new Set([
  'script', 'style', 'link', 'meta', 'noscript', 'template', 'br', 'source', 'track',
  'option', 'optgroup', 'head', 'title',
]);
const SKIP_REPORT = new Set(['video', 'audio', 'canvas', 'iframe', 'object', 'embed']);

const NAMES: Record<string, string> = {
  header: 'Header', nav: 'Navbar', footer: 'Footer', section: 'Section', article: 'Article',
  aside: 'Aside', main: 'Main', ul: 'Daftar', ol: 'Daftar', li: 'Item', a: 'Tautan',
  form: 'Formulir', hr: 'Garis pemisah', figure: 'Figure', button: 'Tombol',
};

function svgNode(el: Element, parentEl: Element, env: Env): Node {
  const cs = env.win.getComputedStyle(el);
  const styles = extractStyles(el, parentEl, false, env);
  const px = (v: string) => (/^[\d.]+px$/.test(v) ? v : '24px');
  styles.display = cs.display === 'block' || cs.display === 'flex' ? 'flex' : 'inline-flex';
  styles.width = px(cs.width);
  styles.height = px(cs.height);
  styles.flexShrink = '0';
  return { id: uid(), type: 'svg', name: 'Ikon', props: { svg: serializeSvg(el) }, styles };
}

function formControl(el: Element, parentEl: Element, isRoot: boolean, env: Env): Node | null {
  const tag = el.localName.toLowerCase();
  const cs = env.win.getComputedStyle(el);
  const styles = extractStyles(el, parentEl, isRoot, env);

  if (tag === 'input') {
    const type = (el.getAttribute('type') ?? 'text').toLowerCase();
    if (type === 'hidden') return null;
    if (['checkbox', 'radio', 'file', 'range', 'color'].includes(type)) {
      env.skipped.add(`input ${type}`);
      return null;
    }
    if (['submit', 'button', 'reset', 'image'].includes(type)) {
      const label = el.getAttribute('value') || (type === 'reset' ? 'Reset' : 'Kirim');
      return { id: uid(), type: 'button', props: { text: label.slice(0, 200) }, styles };
    }
  }

  const value =
    tag === 'select'
      ? ((el as HTMLSelectElement).selectedOptions[0]?.textContent ?? '').trim()
      : tag === 'textarea'
        ? (el.textContent ?? '').trim()
        : (el.getAttribute('value') ?? '').trim();
  const placeholder = (el.getAttribute('placeholder') ?? '').trim();
  const text = (value || placeholder).slice(0, 500);

  const px = (v: string) => (/^[\d.]+px$/.test(v) ? v : undefined);
  if (!styles.width) styles.width = px(cs.width) ?? '';
  if (!styles.height) styles.height = px(cs.height) ?? '';
  if (!styles.width) delete styles.width;
  if (!styles.height) delete styles.height;
  if (cs.boxSizing === 'content-box') styles.boxSizing = 'content-box';
  styles.fontSize = cs.fontSize;
  styles.fontFamily = cs.fontFamily;
  styles.color = toColor(cs.color);
  if (!styles.padding) styles.padding = box(SIDES.map((x) => cs.getPropertyValue(`padding-${x.toLowerCase()}`)));
  if (!styles.border && !styles.borderTop && num(cs.borderTopWidth) > 0) {
    styles.border = `${cs.borderTopWidth} ${cs.borderTopStyle} ${toColor(cs.borderTopColor)}`;
  }
  if (!styles.backgroundColor) {
    const bg = toColor(cs.backgroundColor);
    if (bg !== 'transparent') styles.backgroundColor = bg;
  }
  if (!styles.borderRadius && cs.borderTopLeftRadius !== '0px') styles.borderRadius = clampPx(cs.borderTopLeftRadius);
  styles.display = cs.display === 'block' ? 'flex' : 'inline-flex';
  styles.alignItems = tag === 'textarea' ? 'flex-start' : 'center';
  if (tag === 'select') styles.justifyContent = 'space-between';

  const kids: Node[] = [];
  if (text) kids.push({ id: uid(), type: 'text', tag: 'span', props: { text }, styles: value ? {} : { color: '#8b92a1' } });
  if (tag === 'select') kids.push({ id: uid(), type: 'text', tag: 'span', props: { text: '▾' }, styles: { paddingLeft: '8px' } });

  const name = tag === 'select' ? 'Pilihan' : tag === 'textarea' ? $t('Area teks') : 'Isian';
  return { id: uid(), type: 'container', name, styles: cleanStyles(styles, () => env.dropped++), children: kids };
}

function convert(el: Element, parentEl: Element, isRoot: boolean, env: Env): Node | null {
  const tag = el.localName.toLowerCase();
  if (SKIP_SILENT.has(tag)) return null;
  if (SKIP_REPORT.has(tag)) {
    env.skipped.add(tag);
    return null;
  }
  env.count++;

  if (tag === 'svg') return svgNode(el, parentEl, env);
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return formControl(el, parentEl, isRoot, env);

  const styles = extractStyles(el, parentEl, isRoot, env);
  const tagProp = ALLOWED_TAGS.has(tag) ? tag : undefined;
  const href = tag === 'a' ? { href: safeHref(el.getAttribute('href') ?? '') } : undefined;

  if (tag === 'img') {
    let src = (el.getAttribute('src') ?? '').trim();
    if (src && !isSafeSrc(src)) {
      env.localImages++;
      src = '';
    }
    return {
      id: uid(),
      type: 'image',
      name: 'Gambar',
      props: { src, alt: (el.getAttribute('alt') ?? '').slice(0, 500) },
      styles,
    };
  }

  const kids: Node[] = [];
  let elementKids = 0;
  const nodes = Array.from(el.childNodes);
  const preserve = /^pre/.test(env.win.getComputedStyle(el).whiteSpace);

  nodes.forEach((child, i) => {
    if (child.nodeType === 3) {
      let t = child.textContent ?? '';
      if (preserve) {
        if (i === 0) t = t.replace(/^\r?\n/, '');
      } else {
        t = t.replace(/\s+/g, ' ');
        if (i === 0) t = t.trimStart();
        if (i === nodes.length - 1) t = t.trimEnd();
      }
      if (!t.trim()) return;
      kids.push({ id: uid(), type: 'text', tag: 'span', props: { text: t } });
    } else if (child.nodeType === 1 && (child as Element).localName.toLowerCase() === 'br') {
      kids.push({ id: uid(), type: 'text', tag: 'span', props: { text: '\n' }, styles: { whiteSpace: 'pre' } });
    } else if (child.nodeType === 1) {
      const n = convert(child as Element, el, false, env);
      if (n) {
        kids.push(n);
        elementKids++;
      }
    }
  });

  // Elemen yang hanya berisi teks menjadi satu node teks
  if (elementKids === 0 && kids.length > 0) {
    const type: Node['type'] = /^h[1-6]$/.test(tag) ? 'heading' : tag === 'button' ? 'button' : 'text';
    const joined = kids.map((k) => k.props?.text ?? '').join(preserve ? '' : ' ');
    const text = (preserve ? joined.replace(/\n+$/, '') : joined.replace(/ ?\n ?/g, '\n').trim()).slice(0, 5000);
    if (!text) return null;
    if (text.includes('\n') && !styles.whiteSpace) styles.whiteSpace = 'pre-line';
    const textTag = tagProp ?? (env.win.getComputedStyle(el).display === 'inline' ? 'span' : undefined);
    return {
      id: uid(),
      type,
      tag: textTag && textTag !== DEFAULT_TAGS[type] ? textTag : undefined,
      props: { text, ...href },
      styles,
    };
  }

  const type: Node['type'] = tag === 'button' ? 'button' : 'container';
  return {
    id: uid(),
    type,
    tag: tagProp && tagProp !== DEFAULT_TAGS[type] ? tagProp : undefined,
    name: NAMES[tag],
    props: href,
    styles,
    children: kids,
  };
}

/* Titik masuk */

function measure(n: Node, depth = 1): { count: number; depth: number } {
  let count = 1;
  let max = depth;
  for (const c of n.children ?? []) {
    const m = measure(c, depth + 1);
    count += m.count;
    max = Math.max(max, m.depth);
  }
  return { count, depth: max };
}

export async function importHtml(raw: string, extraCss = ''): Promise<ImportResult> {
  if (!raw.trim()) throw new Error($t('Tempel kode HTML terlebih dahulu.'));
  const parsed = parseInput(raw);
  if (!parsed.body.trim()) throw new Error($t('Tidak ada elemen HTML yang bisa diimpor.'));

  const notes = new Set<string>();
  let css = [extraCss, parsed.styleText].filter((x) => x.trim()).join('\n');
  if (css.length > MAX_CSS) throw new Error($t('CSS terlalu besar (maksimal sekitar 500 KB).'));
  if (/@import/i.test(css)) {
    notes.add($t('Perintah @import (stylesheet atau font eksternal) dilewati.'));
    css = css.replace(/@import[^;]*;?/gi, '');
  }
  if (parsed.links.length) {
    const shown = parsed.links.slice(0, 3).join(', ');
    notes.add($t('Stylesheet eksternal tidak dimuat ({0}{1}). Tempel isi CSS-nya di kolom CSS agar gayanya ikut.', shown, parsed.links.length > 3 ? ', ...' : ''));
  }
  if (/<script[\s>]/i.test(raw)) notes.add($t('Tag <script> dihapus; JavaScript tidak ikut diimpor.'));
  const useCss = css.trim().length > 0 || !/\sclass\s*=/i.test(parsed.body);

  const shell = (head: string, inner: string) =>
    `<!doctype html><html><head><meta charset="utf-8">${head}</head><body>${inner}</body></html>`;

  let content: HTMLIFrameElement | null = null;
  let plain: HTMLIFrameElement | null = null;

  try {
    if (useCss) {
      content = await makeFrame(shell('', parsed.body), false);
      const d = content.contentDocument;
      if (!d) throw new Error($t('Area pengolah tidak dapat diakses.'));
      const style = d.createElement('style');
      style.textContent = css;
      d.head.appendChild(style);
      if (parsed.bodyClass) d.body.setAttribute('class', parsed.bodyClass);
      if (parsed.bodyStyle) d.body.setAttribute('style', parsed.bodyStyle);
      plain = await makeFrame(shell('', ''), false);
      await waitForCss(content);
    } else {
      // Tailwind CDN harus menjalankan JavaScript di iframe sandbox. Admin bisa melarangnya (Pengaturan > Sandbox Script).
      if (!usePlatform.getState().platform.sandboxScripts) {
        throw new Error(
          $t('Impor HTML yang memakai kelas Tailwind (tanpa CSS) dinonaktifkan oleh administrator. Tempel CSS-nya di kolom CSS, atau minta admin mengizinkan script sandbox.'),
        );
      }
      content = await makeFrame(shell(`<script src="${TAILWIND_SRC}"></script>`, parsed.body), true);
      plain = await makeFrame(shell('', ''), false);
      await waitForTailwind(content);
    }

    const win = content.contentWindow;
    const doc = content.contentDocument;
    const refWin = plain.contentWindow;
    const refDoc = plain.contentDocument;
    if (!win || !doc || !refWin || !refDoc) throw new Error($t('Area pengolah tidak dapat diakses.'));

    if (doc.body.querySelectorAll('*').length > MAX_ELEMENTS) {
      throw new Error($t('Potongan terlalu besar (lebih dari {0} elemen). Impor bagian yang lebih kecil.', MAX_ELEMENTS));
    }

    const env: Env = {
      win,
      refWin,
      refDoc,
      refBodyCs: refWin.getComputedStyle(refDoc.body),
      refCache: new Map(),
      skipped: new Set(),
      count: 0,
      css: useCss,
      notes,
      dropped: 0,
      localImages: 0,
      rules: null,
      matched: new WeakMap(),
    };

    let node: Node;
    if (useCss) {
      const pageStyles = extractStyles(doc.body, doc.documentElement, true, env);
      if (!pageStyles.backgroundColor) {
        const bg = toColor(win.getComputedStyle(doc.documentElement).backgroundColor);
        if (bg !== 'transparent') pageStyles.backgroundColor = bg;
      }
      if ((pageStyles.backgroundColor || pageStyles.backgroundImage) && !pageStyles.minHeight) pageStyles.minHeight = '900px';
      const kids = Array.from(doc.body.children)
        .map((el) => convert(el, doc.body, false, env))
        .filter((n): n is Node => n !== null);
      if (kids.length === 0) throw new Error($t('Tidak ada elemen yang dapat dikonversi.'));
      node = { id: uid(), type: 'container', name: 'Halaman', styles: pageStyles, children: kids };
    } else {
      const roots = Array.from(doc.body.children)
        .map((el) => convert(el, doc.body, true, env))
        .filter((n): n is Node => n !== null);
      if (roots.length === 0) throw new Error($t('Tidak ada elemen yang dapat dikonversi.'));
      node =
        roots.length === 1
          ? roots[0]
          : { id: uid(), type: 'container', name: $t('Hasil impor'), styles: {}, children: roots };
    }

    const m = measure(node);
    if (m.count > MAX_NODES) {
      throw new Error($t('Hasil impor terlalu besar ({0} elemen; maksimal {1}). Impor bagian yang lebih kecil.', m.count, MAX_NODES));
    }
    if (m.depth > MAX_DEPTH) {
      throw new Error($t('Susunan HTML terlalu dalam ({0} tingkat; maksimal {1}). Sederhanakan pembungkus yang berlapis.', m.depth, MAX_DEPTH));
    }

    if (env.dropped) notes.add($t('{0} properti CSS dilewati karena tidak aman atau tidak didukung (misalnya gambar latar dari berkas lokal).', env.dropped));
    if (env.localImages) notes.add($t('{0} gambar memakai alamat lokal sehingga tidak bisa dimuat. Unggah gambarnya, lalu ganti sumbernya di editor.', env.localImages));
    if (useCss && /@media/i.test(css)) notes.add($t('Aturan @media (responsif) tidak ikut: yang diimpor adalah tampilan desktop. Atur tampilan Tablet dan Mobile di editor.'));
    if (useCss && /:hover|:focus|:active|@keyframes|animation\s*:|transition\s*:/i.test(css)) notes.add($t('Efek hover, transisi, dan animasi tidak ikut diimpor.'));

    return { node, count: env.count, skipped: [...env.skipped], notes: [...notes], page: useCss };
  } finally {
    content?.remove();
    plain?.remove();
  }
}
