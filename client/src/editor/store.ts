import { create } from 'zustand';
import type { Node, FreePosition, Breakpoint } from './types';
import { sample } from './sample';
import { useUi } from './uiStore';
import { applyStyleAt, applyStylesAt, applyFreeAt, applyHiddenAt, removeOverride, resolveAt, flowAll } from './responsive';
import { autoResponsive } from './autoResponsive';
import { selectionOf, topLevelOnly, dropConflicts, docOrder, lockedIds } from './selection';
import { planGroup, planUngroup, measureNode } from './grouping';
import type { GroupResult, Measure } from './grouping';
import { planAlign, planDistribute, domAlignDeps } from './align';
import {
  MAX_PAGES, MAX_PAGE_NAME, blankPageTree, buildDocument, isValidSlug, newPageId, normalizeSlugs, parseDocument, slugify, uniqueName, uniqueSlug,
} from './pages';
import type { PageMeta, ProjectDocument } from './pages';
import type { AlignDeps, AlignKind, DistributeAxis, Deltas } from './align';
import type { CustomFont } from './fonts';
import { $t } from '../i18n/index';

const MAX_HISTORY = 50;
const currentBp = () => useUi.getState().device;

const isBox = (n: Node) => n.type === 'container' || n.type === 'navbar';

// Elemen baru bebas digeser (posisi bebas) kecuali induknya mengatur anaknya sendiri lewat Flex/Grid.
export function canFreeParent(parent: Node, bp: Breakpoint): boolean {
  if (!isBox(parent)) return false;
  const laidOut = (d?: string) => d === 'flex' || d === 'grid' || d === 'inline-flex' || d === 'inline-grid';
  return !laidOut(resolveAt(parent, 'desktop').styles.display) && !laidOut(resolveAt(parent, bp).styles.display);
}

export interface DropAt { x: number; y: number }
export function withFree(child: Node, parent: Node, bp: Breakpoint, at?: DropAt): Node {
  if (child.free || !canFreeParent(parent, bp)) return child;
  const full = isBox(child) && !resolveAt(child, 'desktop').styles.width;
  const n = (parent.children ?? []).filter((c) => c.free).length;
  const step = (n % 8) * 24;
  const x = full ? 0 : at ? at.x : 32 + step;
  const y = at ? at.y : 25 + step;
  return {
    ...child,
    styles: full ? { ...child.styles, width: '100%' } : child.styles,
    free: { ax: 'left', ay: 'top', x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)) },
  };
}

const newId = () => crypto.randomUUID().slice(0, 8);

function mapNode(node: Node, id: string, fn: (n: Node) => Node): Node {
  if (node.id === id) return fn(node);
  return { ...node, children: node.children?.map((c) => mapNode(c, id, fn)) };
}

export function findNode(node: Node, id: string): Node | null {
  if (node.id === id) return node;
  for (const c of node.children ?? []) {
    const found = findNode(c, id);
    if (found) return found;
  }
  return null;
}

// Cari induk dan posisi sebuah elemen di dalam daftar anaknya
export function findParent(root: Node, id: string): { parent: Node; index: number } | null {
  const kids = root.children ?? [];
  for (let i = 0; i < kids.length; i++) {
    if (kids[i].id === id) return { parent: root, index: i };
    const deeper = findParent(kids[i], id);
    if (deeper) return deeper;
  }
  return null;
}

// Salin elemen beserta seluruh turunannya, dengan id baru untuk semuanya
export function cloneWithNewIds(n: Node): Node {
  return { ...n, id: newId(), children: n.children?.map(cloneWithNewIds) };
}

function addTo(node: Node, parentId: string, child: Node): Node {
  if (node.id === parentId) {
    return { ...node, children: [...(node.children ?? []), child] };
  }
  return { ...node, children: node.children?.map((c) => addTo(c, parentId, child)) };
}

function insertAt(node: Node, parentId: string, child: Node, index: number): Node {
  if (node.id === parentId) {
    const kids = [...(node.children ?? [])];
    const i = Math.min(Math.max(index, 0), kids.length);
    kids.splice(i, 0, child);
    return { ...node, children: kids };
  }
  return {
    ...node,
    children: node.children?.map((c) => insertAt(c, parentId, child, index)),
  };
}

function removeById(node: Node, id: string): Node {
  return {
    ...node,
    children: node.children?.filter((c) => c.id !== id).map((c) => removeById(c, id)),
  };
}

interface EditorState {
  design: Node;
  past: Node[];
  future: Node[];
  selectedId: string | null;
  // Seluruh elemen terpilih (termasuk selectedId). Lihat selection.ts: dipakai lewat selectionOf().
  selectedIds: string[];
  clipboard: Node[] | null;
  fonts: CustomFont[];

  addFont: (f: CustomFont) => void;
  removeFont: (id: string) => void;
  select: (id: string | null) => void;
  // Multi-select
  selectMany: (ids: string[], primary?: string) => void;
  toggleSelect: (id: string) => void;
  selectAll: () => void;
  reorderSelected: (to: 'front' | 'back') => void;
  nudgeMany: (ids: string[], dx: number, dy: number) => void;
  nudgeSelected: (dx: number, dy: number) => boolean;
  // Group / Ungroup / Lock. `measure` hanya untuk pengujian; bawaannya mengukur elemen di canvas.
  groupSelected: (measure?: Measure) => GroupResult;
  ungroupSelected: (measure?: Measure) => GroupResult;
  toggleLock: (id?: string) => void;
  // Align / Distribute untuk elemen berposisi bebas. `deps` hanya untuk pengujian; bawaannya mengukur canvas.
  alignSelected: (kind: AlignKind, deps?: AlignDeps) => GroupResult;
  distributeSelected: (axis: DistributeAxis, deps?: AlignDeps) => GroupResult;
  moveFreeBy: (deltas: Deltas) => void;
  updateStyle: (id: string, key: string, value: string) => void;
  updateProps: (id: string, key: string, value: string) => void;
  setDesign: (d: Node) => void;
  loadDesign: (d: Node, fonts?: CustomFont[]) => void;
  // Banyak halaman. `design` selalu pohon halaman yang aktif; halaman lain ada di pageData.
  rev: number; // naik setiap dokumen berubah (dipakai penanda "belum tersimpan")
  pages: PageMeta[];
  activePageId: string;
  pageData: Record<string, PageData>;
  loadDocument: (raw: unknown, fonts?: CustomFont[]) => void;
  getDocument: () => Node | ProjectDocument;
  pageEntries: () => { page: PageMeta; tree: Node }[];
  switchPage: (id: string) => void;
  addPage: (name?: string) => string | null;
  duplicatePage: (id: string) => string | null;
  renamePage: (id: string, name: string, slug?: string) => GroupResult;
  deletePage: (id: string) => boolean;
  movePage: (id: string, dir: -1 | 1) => void;
  addLayer: () => void;
  addNode: (child: Node, at?: DropAt) => void;
  insertNode: (child: Node, parentId: string, index: number, at?: DropAt) => void;
  moveNode: (id: string, parentId: string, index: number) => void;
  removeNode: (id: string) => void;
  toggleHidden: (id: string) => void;
  renameNode: (id: string, name: string) => void;

  duplicateNode: (id: string) => void;
  copySelected: () => void;
  cutSelected: () => void;
  pasteClipboard: () => void;
  shiftNode: (id: string, dir: -1 | 1) => void;

  // Posisi bebas
  setFree: (id: string, free: FreePosition | undefined) => void;
  convertToFree: (
    id: string,
    free: FreePosition,
    nodePatch: Record<string, string>,
    parentId: string,
    parentPatch: Record<string, string>
  ) => void;
  freezeChildren: (
    parentId: string,
    items: { id: string; free: FreePosition; nodePatch: Record<string, string> }[],
    parentPatch: Record<string, string>
  ) => void;
  freeLive: (id: string, patch: Partial<FreePosition>) => void;
  nudgeFree: (id: string, dx: number, dy: number) => void;
  resetOverride: (id: string, field: 'all' | 'style' | 'free' | 'hidden', key?: string) => void;
  flowSubtree: (id: string) => void;
  applyAutoResponsive: () => void;

  // Dipakai saat mengubah ukuran dengan mouse: satu gerakan = satu langkah undo
  checkpoint: () => void;
  dropCheckpoint: () => void;
  updateStylesLive: (id: string, patch: Record<string, string>) => void;

  undo: () => void;
  redo: () => void;
}

interface PageData { tree: Node; past: Node[]; future: Node[] }

function withHistory(s: EditorState, design: Node) {
  return {
    design,
    rev: s.rev + 1,
    past: [...s.past, s.design].slice(-MAX_HISTORY),
    future: [] as Node[],
  };
}

// Pohon semua halaman (halaman aktif = design)
const pageTrees = (s: EditorState): Record<string, Node> => ({
  ...Object.fromEntries(Object.entries(s.pageData).map(([id, d]) => [id, d.tree])),
  [s.activePageId]: s.design,
});

// Bila id termasuk pilihan ganda, perubahan berlaku untuk seluruh pilihan (seperti inspector Figma)
const targetsOf = (s: EditorState, id: string): string[] => {
  const sel = selectionOf(s);
  return sel.length > 1 && sel.includes(id) ? sel : [id];
};

// Elemen terpilih (tingkat atas saja) sesuai urutan dokumen, untuk salin/potong
const pickSelected = (s: EditorState): Node[] => {
  const ids = topLevelOnly(s.design, selectionOf(s)).filter((x) => x !== s.design.id);
  return docOrder(s.design)
    .filter((x) => ids.includes(x))
    .flatMap((x) => {
      const n = findNode(s.design, x);
      return n ? [n] : [];
    });
};

export const useEditor = create<EditorState>((set, get) => ({
  design: sample,
  past: [],
  future: [],
  selectedId: null,
  selectedIds: [],
  rev: 0,
  pages: [{ id: 'pg-main', name: 'Beranda', slug: 'index' }],
  activePageId: 'pg-main',
  pageData: {},
  clipboard: null,
  fonts: [],

  addFont: (f) => set((s) => ({ fonts: [...s.fonts.filter((x) => x.id !== f.id), f] })),
  removeFont: (id) => set((s) => ({ fonts: s.fonts.filter((x) => x.id !== id) })),
  select: (id) => set({ selectedId: id, selectedIds: id ? [id] : [] }),

  selectMany: (ids, primary) =>
    set((s) => {
      const list = topLevelOnly(
        s.design,
        ids.filter((id) => id !== s.design.id && findNode(s.design, id))
      );
      const p = primary && list.includes(primary) ? primary : (list[list.length - 1] ?? null);
      return { selectedIds: list, selectedId: p };
    }),

  // Shift/Ctrl/Cmd + klik: tambah atau lepas satu elemen dari pilihan
  toggleSelect: (id) =>
    set((s) => {
      if (id === s.design.id || !findNode(s.design, id)) return s;
      const cur = selectionOf(s);
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : dropConflicts(s.design, cur, id);
      return { selectedIds: next, selectedId: next.includes(id) ? id : (next[next.length - 1] ?? null) };
    }),

  // Ctrl+A: semua elemen selevel (satu induk) dengan elemen utama; tanpa pilihan = anak-anak halaman
  selectAll: () =>
    set((s) => {
      const loc = s.selectedId ? findParent(s.design, s.selectedId) : null;
      const parent = loc ? loc.parent : s.design;
      const bp = currentBp();
      const ids = (parent.children ?? []).filter((c) => !resolveAt(c, bp).hidden).map((c) => c.id);
      return { selectedIds: ids, selectedId: ids[ids.length - 1] ?? null };
    }),

  reorderSelected: (to) =>
    set((s) => {
      const locks = lockedIds(s.design);
      const ids = topLevelOnly(s.design, selectionOf(s)).filter((x) => x !== s.design.id && !locks.has(x));
      const parents = new Set<string>();
      for (const id of ids) {
        const loc = findParent(s.design, id);
        if (loc) parents.add(loc.parent.id);
      }
      let design = s.design;
      let changed = false;
      for (const pid of parents) {
        const kids = findNode(design, pid)?.children ?? [];
        const sel = kids.filter((k) => ids.includes(k.id));
        const rest = kids.filter((k) => !ids.includes(k.id));
        const next = to === 'front' ? [...rest, ...sel] : [...sel, ...rest];
        if (next.every((k, i) => k === kids[i])) continue;
        changed = true;
        design = mapNode(design, pid, (n) => ({ ...n, children: next }));
      }
      return changed ? withHistory(s, design) : s;
    }),

  // Geser beberapa elemen berposisi bebas sekaligus (satu langkah undo)
  nudgeMany: (ids, dx, dy) =>
    set((s) => {
      const bp = currentBp();
      const locks = lockedIds(s.design);
      let design = s.design;
      let changed = false;
      for (const id of ids) {
        if (locks.has(id)) continue;
        const n = findNode(design, id);
        const f = n ? resolveAt(n, bp).free : undefined;
        if (!f) continue;
        const x = f.ax === 'right' ? f.x - dx : f.x + dx;
        const y = f.ay === 'bottom' ? f.y - dy : f.y + dy;
        design = mapNode(design, id, (m) => applyFreeAt(m, bp, { ...f, x, y }));
        changed = true;
      }
      return changed ? withHistory(s, design) : s;
    }),

  // Ctrl+G: bungkus elemen terpilih dalam satu grup
  groupSelected: (measure = measureNode) => {
    const s = get();
    const plan = planGroup(s.design, selectionOf(s), currentBp(), measure);
    if ('error' in plan) return { ok: false, message: plan.error };
    set((st) => {
      const d = insertAt(plan.ids.reduce(removeById, st.design), plan.parentId, plan.group, plan.index);
      return { ...withHistory(st, d), selectedId: plan.group.id, selectedIds: [plan.group.id] };
    });
    return { ok: true, message: plan.message };
  },

  // Ctrl+Shift+G: keluarkan isi grup ke induknya, grupnya dihapus
  ungroupSelected: (measure = measureNode) => {
    const s = get();
    const plan = planUngroup(s.design, selectionOf(s), currentBp(), measure);
    if ('error' in plan) return { ok: false, message: plan.error };
    set((st) => {
      const d = plan.edits.reduce(
        (acc, e) =>
          mapNode(acc, e.parentId, (p) => ({
            ...p,
            children: (p.children ?? []).flatMap((c) => (c.id === e.groupId ? e.children : [c])),
          })),
        st.design
      );
      return { ...withHistory(st, d), selectedId: plan.childIds[plan.childIds.length - 1] ?? null, selectedIds: plan.childIds };
    });
    return { ok: true, message: plan.message };
  },

  // Ctrl+Shift+L: kunci atau buka kunci (bila ada yang belum terkunci -> kunci semua; selain itu buka semua)
  toggleLock: (id) =>
    set((s) => {
      const targets = (id ? targetsOf(s, id) : selectionOf(s)).filter((t) => t !== s.design.id);
      if (!targets.length) return s;
      const lock = targets.some((t) => !findNode(s.design, t)?.locked);
      const design = targets.reduce(
        (d, t) =>
          mapNode(d, t, (n) => {
            if (lock) return { ...n, locked: true };
            const copy = { ...n };
            delete copy.locked;
            return copy;
          }),
        s.design
      );
      return withHistory(s, design);
    }),

  // Ratakan elemen berposisi bebas (kiri, tengah, kanan, atas, tengah vertikal, bawah)
  alignSelected: (kind, deps) => {
    const s = get();
    const plan = planAlign(s.design, selectionOf(s), currentBp(), kind, deps ?? domAlignDeps(useUi.getState().zoom));
    if ('error' in plan) return { ok: false, message: plan.error };
    if (Object.keys(plan.deltas).length) s.moveFreeBy(plan.deltas);
    return { ok: true, message: plan.message };
  },

  // Bagi jarak antar elemen berposisi bebas secara merata (minimal 3 elemen)
  distributeSelected: (axis, deps) => {
    const s = get();
    const plan = planDistribute(s.design, selectionOf(s), currentBp(), axis, deps ?? domAlignDeps(useUi.getState().zoom));
    if ('error' in plan) return { ok: false, message: plan.error };
    if (Object.keys(plan.deltas).length) s.moveFreeBy(plan.deltas);
    return { ok: true, message: plan.message };
  },

  // Geser banyak elemen bebas dengan selisih masing-masing (satu langkah undo)
  moveFreeBy: (deltas) =>
    set((s) => {
      const bp = currentBp();
      const locks = lockedIds(s.design);
      let design = s.design;
      let changed = false;
      for (const [id, d] of Object.entries(deltas) as [string, { dx: number; dy: number }][]) {
        const { dx, dy } = d;
        if (locks.has(id)) continue;
        const n = findNode(design, id);
        const f = n ? resolveAt(n, bp).free : undefined;
        if (!f) continue;
        const x = Math.round(f.ax === 'right' ? f.x - dx : f.x + dx);
        const y = Math.round(f.ay === 'bottom' ? f.y - dy : f.y + dy);
        design = mapNode(design, id, (m) => applyFreeAt(m, bp, { ...f, x, y }));
        changed = true;
      }
      return changed ? withHistory(s, design) : s;
    }),

  // Dipakai tombol panah: mengembalikan true bila ada elemen berposisi bebas yang digeser
  nudgeSelected: (dx, dy) => {
    const st = get();
    const bp = currentBp();
    const locks = lockedIds(st.design);
    const ids = selectionOf(st).filter((id) => {
      const n = findNode(st.design, id);
      return !!n && !locks.has(id) && !!resolveAt(n, bp).free;
    });
    if (!ids.length) return false;
    st.nudgeMany(ids, dx, dy);
    return true;
  },

  updateStyle: (id, key, value) =>
    set((s) => {
      const bp = currentBp();
      const locks = lockedIds(s.design);
      const ids = targetsOf(s, id).filter((t) => !locks.has(t));
      if (!ids.length) return s;
      const design = ids.reduce((d, t) => mapNode(d, t, (n) => applyStyleAt(n, bp, key, value)), s.design);
      return withHistory(s, design);
    }),

  updateProps: (id, key, value) =>
    set((s) =>
      lockedIds(s.design).has(id)
        ? s
        : withHistory(
        s,
        mapNode(s.design, id, (n) => ({ ...n, props: { ...n.props, [key]: value } }))
      )
    ),

  setDesign: (design) => set((s) => withHistory(s, design)),

  loadDesign: (design, fonts = []) => get().loadDocument(design, fonts),

  loadDocument: (raw, fonts = []) => {
    const doc = parseDocument(raw);
    const { [doc.activeId]: active, ...rest } = doc.trees;
    set({
      design: active,
      fonts,
      pages: doc.pages,
      activePageId: doc.activeId,
      pageData: Object.fromEntries(Object.entries(rest).map(([id, tree]) => [id, { tree, past: [], future: [] }])),
      past: [],
      future: [],
      selectedId: null,
      selectedIds: [],
      rev: 0,
    });
  },

  // 1 halaman = format lama (pohon saja); 2+ halaman = pembungkus
  getDocument: () => {
    const s = get();
    return buildDocument(s.pages, pageTrees(s));
  },

  pageEntries: () => {
    const s = get();
    const trees = pageTrees(s);
    return s.pages.map((page) => ({ page, tree: trees[page.id] }));
  },

  // Pindah halaman: riwayat undo/redo disimpan per halaman
  switchPage: (id) =>
    set((s) => {
      if (id === s.activePageId || !s.pageData[id]) return s;
      const { [id]: target, ...others } = s.pageData;
      return {
        pageData: { ...others, [s.activePageId]: { tree: s.design, past: s.past, future: s.future } },
        design: target.tree,
        past: target.past,
        future: target.future,
        activePageId: id,
        selectedId: null,
        selectedIds: [],
      };
    }),

  addPage: (name) => {
    const s = get();
    if (s.pages.length >= MAX_PAGES) return null;
    const title = (name?.trim() || uniqueName($t('Halaman {0}', s.pages.length + 1), s.pages.map((p) => p.name))).slice(0, MAX_PAGE_NAME);
    const id = newPageId();
    const slug = uniqueSlug(slugify(title), s.pages.map((p) => p.slug));
    set((st) => ({
      pages: [...st.pages, { id, name: title, slug }],
      pageData: { ...st.pageData, [st.activePageId]: { tree: st.design, past: st.past, future: st.future } },
      design: blankPageTree(),
      past: [],
      future: [],
      activePageId: id,
      selectedId: null,
      selectedIds: [],
      rev: st.rev + 1,
    }));
    return id;
  },

  duplicatePage: (id) => {
    const s = get();
    const src = s.pages.find((p) => p.id === id);
    if (!src || s.pages.length >= MAX_PAGES) return null;
    const tree = pageTrees(s)[id];
    const title = uniqueName(`${src.name} (salinan)`.slice(0, MAX_PAGE_NAME), s.pages.map((p) => p.name));
    const newId = newPageId();
    const slug = uniqueSlug(slugify(title), s.pages.map((p) => p.slug));
    const copy = { ...cloneWithNewIds(tree), id: tree.id }; // id root dipertahankan, isinya ber-id baru
    set((st) => {
      const at = st.pages.findIndex((p) => p.id === id) + 1;
      const pages = [...st.pages];
      pages.splice(at, 0, { id: newId, name: title, slug });
      return {
        pages,
        pageData: { ...st.pageData, [st.activePageId]: { tree: st.design, past: st.past, future: st.future } },
        design: copy,
        past: [],
        future: [],
        activePageId: newId,
        selectedId: null,
        selectedIds: [],
        rev: st.rev + 1,
      };
    });
    return newId;
  },

  renamePage: (id, name, slug) => {
    const s = get();
    const idx = s.pages.findIndex((p) => p.id === id);
    if (idx < 0) return { ok: false, message: $t('Halaman tidak ditemukan.') };
    const title = name.trim().slice(0, MAX_PAGE_NAME);
    if (!title) return { ok: false, message: $t('Nama halaman tidak boleh kosong.') };
    let nextSlug = s.pages[idx].slug;
    if (idx > 0 && slug !== undefined && slug !== nextSlug) {
      const clean = slugify(slug);
      if (!isValidSlug(clean)) return { ok: false, message: $t('Nama berkas hanya boleh huruf kecil, angka, dan tanda hubung.') };
      if (clean === 'index' || clean === 'style' || clean === 'assets') return { ok: false, message: $t('Nama berkas "{0}" sudah dipakai sistem.', clean) };
      if (s.pages.some((p) => p.id !== id && p.slug === clean)) return { ok: false, message: $t('Nama berkas "{0}.html" sudah dipakai halaman lain.', clean) };
      nextSlug = clean;
    }
    set((st) => ({
      pages: st.pages.map((p) => (p.id === id ? { ...p, name: title, slug: nextSlug } : p)),
      rev: st.rev + 1,
    }));
    return { ok: true };
  },

  // Halaman terakhir tidak bisa dihapus. Menghapus halaman aktif pindah ke halaman di dekatnya.
  deletePage: (id) => {
    const s = get();
    const idx = s.pages.findIndex((p) => p.id === id);
    if (idx < 0 || s.pages.length <= 1) return false;
    if (id === s.activePageId) s.switchPage(s.pages[idx > 0 ? idx - 1 : 1].id);
    set((st) => {
      const { [id]: _removed, ...pageData } = st.pageData;
      void _removed;
      return { pages: normalizeSlugs(st.pages.filter((p) => p.id !== id)), pageData, rev: st.rev + 1 };
    });
    return true;
  },

  movePage: (id, dir) =>
    set((s) => {
      const i = s.pages.findIndex((p) => p.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= s.pages.length) return s;
      const pages = [...s.pages];
      [pages[i], pages[j]] = [pages[j], pages[i]];
      return { pages: normalizeSlugs(pages), rev: s.rev + 1 }; // halaman pertama selalu index.html
    }),

  // Layer baru: container kosong (di dalam container kosong terpilih, atau setelah elemen terpilih, atau di akhir halaman)
  addLayer: () =>
    set((s) => {
      const sel = s.selectedId ? findNode(s.design, s.selectedId) : null;
      let parentId = s.design.id;
      let index = s.design.children?.length ?? 0;
      if (sel && sel.id !== s.design.id) {
        if (isBox(sel) && !sel.children?.length) {
          parentId = sel.id;
          index = 0;
        } else {
          const loc = findParent(s.design, sel.id);
          if (loc) {
            parentId = loc.parent.id;
            index = loc.index + 1;
          }
        }
      }
      const layer: Node = {
        id: 'l' + Math.random().toString(36).slice(2, 10),
        type: 'container',
        name: 'Layer',
        styles: { minHeight: '80px' },
        children: [],
      };
      const target = findNode(s.design, parentId);
      const placed = target ? withFree(layer, target, currentBp()) : layer;
      return {
        ...withHistory(s, insertAt(s.design, parentId, placed, index)),
        selectedId: placed.id,
        selectedIds: [placed.id],
      };
    }),

  addNode: (child, at) =>
    set((s) => {
      const sel = s.selectedId ? findNode(s.design, s.selectedId) : null;
      const parent = sel && isBox(sel) ? sel : s.design;
      const placed = withFree(child, parent, currentBp(), at);
      return { ...withHistory(s, addTo(s.design, parent.id, placed)), selectedId: placed.id };
    }),

  insertNode: (child, parentId, index, at) =>
    set((s) => {
      const parent = findNode(s.design, parentId);
      const placed = parent ? withFree(child, parent, currentBp(), at) : child;
      return {
        ...withHistory(s, insertAt(s.design, parentId, placed, index)),
        selectedId: placed.id,
      };
    }),

  moveNode: (id, parentId, index) =>
    set((s) => {
      if (id === s.design.id || lockedIds(s.design).has(id)) return s;
      const node = findNode(s.design, id);
      if (!node) return s;
      if (findNode(node, parentId)) return s;

      const target = findNode(s.design, parentId);
      if (!target || !isBox(target)) return s;

      const loc = findParent(s.design, id);
      if (!loc) return s;

      let i = index;
      if (loc.parent.id === parentId && loc.index < index) i = index - 1;
      if (loc.parent.id === parentId && i === loc.index) return s;

      const next = insertAt(removeById(s.design, id), parentId, node, i);
      return { ...withHistory(s, next), selectedId: id };
    }),

  // Bila id termasuk pilihan ganda, seluruh pilihan ikut dihapus
  removeNode: (id) =>
    set((s) => {
      if (id === s.design.id) return s;
      const locks = lockedIds(s.design);
      const ids = topLevelOnly(s.design, targetsOf(s, id)).filter((x) => x !== s.design.id && !locks.has(x));
      if (!ids.length) return s;
      return { ...withHistory(s, ids.reduce(removeById, s.design)), selectedId: null, selectedIds: [] };
    }),

  toggleHidden: (id) =>
    set((s) => {
      const bp = currentBp();
      const base = findNode(s.design, id);
      if (!base) return s;
      const hide = !resolveAt(base, bp).hidden;
      const design = targetsOf(s, id).reduce(
        (d, t) => mapNode(d, t, (n) => applyHiddenAt(n, bp, hide)),
        s.design
      );
      return withHistory(s, design);
    }),

  renameNode: (id, name) =>
    set((s) => withHistory(s, mapNode(s.design, id, (n) => ({ ...n, name })))),

  // Duplikat: salinan diletakkan tepat setelah elemen asal (seluruh pilihan bila id termasuk pilihan ganda)
  duplicateNode: (id) =>
    set((s) => {
      if (id === s.design.id) return s;
      const ids = topLevelOnly(s.design, targetsOf(s, id)).filter((x) => x !== s.design.id);
      let design = s.design;
      const copies: string[] = [];
      for (const t of ids) {
        const node = findNode(design, t);
        const loc = findParent(design, t);
        if (!node || !loc) continue;
        let copy = cloneWithNewIds(node);
        if (copy.free) {
          const f = copy.free;
          copy = {
            ...copy,
            free: { ...f, x: f.ax === 'right' ? f.x - 16 : f.x + 16, y: f.ay === 'bottom' ? f.y - 16 : f.y + 16 },
          };
        }
        design = insertAt(design, loc.parent.id, copy, loc.index + 1);
        copies.push(copy.id);
      }
      if (!copies.length) return s;
      return { ...withHistory(s, design), selectedId: copies[copies.length - 1], selectedIds: copies };
    }),

  copySelected: () =>
    set((s) => {
      const nodes = pickSelected(s);
      return nodes.length ? { clipboard: nodes } : s;
    }),

  cutSelected: () =>
    set((s) => {
      const locks = lockedIds(s.design);
      const nodes = pickSelected(s).filter((n) => !locks.has(n.id)); // elemen terkunci boleh disalin, tidak boleh dipotong
      if (!nodes.length) return s;
      const ids = nodes.map((n) => n.id);
      return {
        clipboard: nodes,
        ...withHistory(s, ids.reduce(removeById, s.design)),
        selectedId: null,
        selectedIds: [],
      };
    }),

  // Tempel:
  // - tanpa pilihan, atau root terpilih  -> masuk di akhir root
  // - kontainer kosong terpilih          -> masuk ke dalamnya
  // - selain itu                         -> tepat setelah elemen utama
  // Hasil tempel menjadi pilihan baru.
  pasteClipboard: () =>
    set((s) => {
      if (!s.clipboard?.length) return s;
      const sel = s.selectedId ? findNode(s.design, s.selectedId) : null;

      let parentId = s.design.id;
      let index = s.design.children?.length ?? 0;

      if (sel && sel.id !== s.design.id) {
        if (isBox(sel) && !sel.children?.length) {
          parentId = sel.id;
          index = 0;
        } else {
          const loc = findParent(s.design, sel.id);
          if (loc) {
            parentId = loc.parent.id;
            index = loc.index + 1;
          }
        }
      }
      const target = findNode(s.design, parentId);
      const bp = currentBp();
      let design = s.design;
      const ids: string[] = [];
      s.clipboard.forEach((n, i) => {
        let copy = cloneWithNewIds(n);
        if (target) copy = withFree(copy, target, bp);
        design = insertAt(design, parentId, copy, index + i);
        ids.push(copy.id);
      });
      return { ...withHistory(s, design), selectedId: ids[ids.length - 1], selectedIds: ids };
    }),

  // Geser urutan elemen satu langkah di dalam induknya
  shiftNode: (id, dir) =>
    set((s) => {
      const loc = findParent(s.design, id);
      if (!loc || lockedIds(s.design).has(id)) return s;
      const kids = loc.parent.children ?? [];
      const to = loc.index + dir;
      if (to < 0 || to >= kids.length) return s;

      const reordered = [...kids];
      const [moved] = reordered.splice(loc.index, 1);
      reordered.splice(to, 0, moved);

      return {
        ...withHistory(
          s,
          mapNode(s.design, loc.parent.id, (n) => ({ ...n, children: reordered }))
        ),
        selectedId: id,
      };
    }),

  setFree: (id, free) =>
    set((s) => {
      const bp = currentBp();
      return withHistory(s, mapNode(s.design, id, (n) => applyFreeAt(n, bp, free)));
    }),

  // Satu langkah undo: elemen jadi bebas, lebarnya dikunci, dan tinggi induk dipertahankan
  convertToFree: (id, free, nodePatch, parentId, parentPatch) =>
    set((s) => {
      const bp = currentBp();
      const withNode = mapNode(s.design, id, (n) =>
        applyStylesAt(applyFreeAt(n, bp, free), bp, nodePatch)
      );
      const next = mapNode(withNode, parentId, (p) => applyStylesAt(p, bp, parentPatch));
      return { ...withHistory(s, next), selectedId: id };
    }),

  // Lepas layout Flex/Grid sebuah induk: semua anak jadi berposisi bebas di koordinat saat ini.
  // Satu langkah undo; pilihan elemen tidak berubah.
  freezeChildren: (parentId, items, parentPatch) =>
    set((s) => {
      if (!items.length) return s;
      const bp = currentBp();
      let design = s.design;
      for (const it of items) {
        design = mapNode(design, it.id, (n) => applyStylesAt(applyFreeAt(n, bp, it.free), bp, it.nodePatch));
      }
      design = mapNode(design, parentId, (p) => applyStylesAt(p, bp, parentPatch));
      return withHistory(s, design);
    }),

  // Dipakai saat resize: tanpa riwayat undo
  freeLive: (id, patch) =>
    set((s) => {
      const bp = currentBp();
      return {
        design: mapNode(s.design, id, (n) => {
          const f = resolveAt(n, bp).free;
          return f ? applyFreeAt(n, bp, { ...f, ...patch }) : n;
        }),
        rev: s.rev + 1,
      };
    }),

  // Geser elemen bebas. dx dan dy searah layar, jadi dibalik untuk patokan kanan/bawah.
  nudgeFree: (id, dx, dy) =>
    set((s) => {
      if (lockedIds(s.design).has(id)) return s;
      const bp = currentBp();
      const n = findNode(s.design, id);
      const f = n ? resolveAt(n, bp).free : undefined;
      if (!f) return s;
      const x = f.ax === 'right' ? f.x - dx : f.x + dx;
      const y = f.ay === 'bottom' ? f.y - dy : f.y + dy;
      return {
        ...withHistory(
          s,
          mapNode(s.design, id, (m) => applyFreeAt(m, bp, { ...f, x, y }))
        ),
        selectedId: id,
      };
    }),

  // Kembalikan elemen ke nilai dari ukuran di atasnya (hanya berlaku di tablet/mobile)
  resetOverride: (id, field, key) =>
    set((s) => {
      const bp = currentBp();
      if (bp === 'desktop') return s;
      return withHistory(s, mapNode(s.design, id, (n) => removeOverride(n, bp, field, key)));
    }),

  flowSubtree: (id) =>
    set((s) => {
      const bp = currentBp();
      if (bp === 'desktop') return s;
      return withHistory(s, mapNode(s.design, id, (n) => flowAll(n, bp)));
    }),

  applyAutoResponsive: () => set((s) => withHistory(s, autoResponsive(s.design))),

  checkpoint: () =>
    set((s) => ({ past: [...s.past, s.design].slice(-MAX_HISTORY), future: [] })),

  dropCheckpoint: () => set((s) => ({ past: s.past.slice(0, -1) })),

  updateStylesLive: (id, patch) =>
    set((s) => {
      const bp = currentBp();
      return { design: mapNode(s.design, id, (n) => applyStylesAt(n, bp, patch)), rev: s.rev + 1 };
    }),

  undo: () =>
    set((s) => {
      if (s.past.length === 0) return s;
      return {
        design: s.past[s.past.length - 1],
        rev: s.rev + 1,
        past: s.past.slice(0, -1),
        future: [s.design, ...s.future],
        selectedId: null,
      };
    }),

  redo: () =>
    set((s) => {
      if (s.future.length === 0) return s;
      return {
        design: s.future[0],
        rev: s.rev + 1,
        past: [...s.past, s.design],
        future: s.future.slice(1),
        selectedId: null,
      };
    }),
}));