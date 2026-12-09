import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import {
  Box, PanelTop, Heading1, Type, MousePointerClick, Image as ImageIcon, Shapes,
  ChevronRight, Check, Copy, Scissors, ClipboardPaste, CopyPlus, Layers, ArrowUpToLine,
  ArrowDownToLine, Eye, EyeOff, Trash2, LocateFixed, Group, Ungroup, Lock, LockOpen,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEditor, findNode, canFreeParent, cloneWithNewIds } from './store';
import { useUi } from './uiStore';
import { resolveAt } from './responsive';
import { insertFree } from './freeLayout';
import { idsAt, toParentCoords } from './canvasPick';
import { arrange } from './arrange';
import { selectionOf, lockedIds } from './selection';
import { doGroup, doUngroup } from './groupActions';
import type { Node as DesignNode } from './types';
import { $t } from '../i18n/index';

const ICONS: Record<DesignNode['type'], LucideIcon> = {
  container: Box, navbar: PanelTop, heading: Heading1, text: Type,
  button: MousePointerClick, image: ImageIcon, svg: Shapes,
};

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = IS_MAC ? '⌘' : 'Ctrl+';
const SHIFT = IS_MAC ? '⇧' : 'Shift+';
const BP_LABEL = { desktop: 'Desktop', tablet: 'Tablet', mobile: 'Mobile' } as const;

const layerLabel = (n: DesignNode, isRoot: boolean) =>
  isRoot ? 'Halaman' : n.name ?? (n.props?.text ? n.props.text.slice(0, 22) : n.type);

function pasteHere(x: number, y: number) {
  const st = useEditor.getState();
  if (!st.clipboard?.length) return;
  const bp = useUi.getState().device;

  let parentId = st.design.id;
  for (const id of idsAt(x, y)) {
    const n = findNode(st.design, id);
    if (n && canFreeParent(n, bp)) { parentId = n.id; break; }
  }
  const pel = document.querySelector<HTMLElement>(`[data-node-id="${parentId}"]`);
  if (!pel) { st.pasteClipboard(); return; }

  const at = toParentCoords(pel, x, y, useUi.getState().zoom);
  const first = st.clipboard[0].free;
  const base = useEditor.getState().past.length;
  const pasted: string[] = [];
  for (const n of st.clipboard) {
    const f = n.free;
    const rel = f && first && f.ax === first.ax && f.ay === first.ay ? { x: f.x - first.x, y: f.y - first.y } : { x: 0, y: 0 };
    const copy = { ...cloneWithNewIds(n), free: undefined };
    const parent = findNode(useEditor.getState().design, parentId);
    insertFree(copy, parentId, parent?.children?.length ?? 0, { x: at.x + rel.x, y: at.y + rel.y });
    pasted.push(copy.id);
  }
  useEditor.setState((s) => ({ past: s.past.slice(0, base + 1) }));
  useEditor.getState().selectMany(pasted);
}

interface MenuState { x: number; y: number; ids: string[]; cx: number; cy: number }

export default function CanvasContextMenu({ scrollRef }: { scrollRef: RefObject<HTMLDivElement | null> }) {
  const [menu, setMenu] = useState<MenuState | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onCtx = (e: MouseEvent) => {
      const ui = useUi.getState();
      if (ui.editingId) return;
      e.preventDefault();
      if (ui.tool === 'pen') return;

      const st = useEditor.getState();
      const ids = idsAt(e.clientX, e.clientY).filter((id) => findNode(st.design, id));
      const target = st.selectedId && ids.includes(st.selectedId) ? st.selectedId : ids[0] ?? null;
      if (target !== st.selectedId) st.select(target);
      setMenu({ x: e.clientX, y: e.clientY, ids, cx: e.clientX, cy: e.clientY });
    };
    el.addEventListener('contextmenu', onCtx);
    return () => el.removeEventListener('contextmenu', onCtx);
  }, [scrollRef]);

  if (!menu) return null;
  return createPortal(<Menu key={`${menu.x}:${menu.y}`} menu={menu} onClose={() => setMenu(null)} />, document.body);
}

function Row({
  icon: Icon, label, hint, onClick, disabled, danger, chevron, active, onEnter,
}: {
  icon?: LucideIcon; label: ReactNode; hint?: string; onClick?: () => void; disabled?: boolean;
  danger?: boolean; chevron?: boolean; active?: boolean; onEnter?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      onMouseEnter={onEnter}
      className={`flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] disabled:opacity-35 ${
        danger ? 'text-red-400 enabled:hover:bg-red-500/15' : 'text-ink enabled:hover:bg-accent/25'
      } ${active ? 'bg-accent/25' : ''}`}
    >
      {Icon ? <Icon size={14} className="shrink-0 text-muted" /> : <span className="w-3.5 shrink-0" />}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {hint && <span className="ml-4 shrink-0 text-[11px] text-muted">{hint}</span>}
      {chevron && <ChevronRight size={14} className="shrink-0 text-muted" />}
    </button>
  );
}

const Sep = () => <div className="my-1 h-px bg-edge" />;

function Menu({ menu, onClose }: { menu: MenuState; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: menu.x, top: menu.y, w: 240 });
  const [sub, setSub] = useState(false);
  const hl = useRef<{ el: HTMLElement; outline: string; offset: string } | null>(null);

  const design = useEditor((s) => s.design);
  const selectedId = useEditor((s) => s.selectedId);
  const clipboard = useEditor((s) => s.clipboard);
  const selCount = useEditor((s) => selectionOf(s).length);
  const many = selCount > 1 ? ` (${selCount})` : '';
  const device = useUi((s) => s.device);

  const node = selectedId ? findNode(design, selectedId) : null;
  const isRoot = !!node && node.id === design.id;
  const canAct = !!node && !isRoot;
  const lockedEff = useEditor((s) => !!s.selectedId && lockedIds(s.design).has(s.selectedId));
  const hasGroup = useEditor((s) => selectionOf(s).some((id) => !!findNode(s.design, id)?.group));
  const canEdit = canAct && !lockedEff;
  const hidden = node ? resolveAt(node, device).hidden : false;
  const layers = menu.ids;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({
      left: Math.max(8, Math.min(menu.x, window.innerWidth - r.width - 8)),
      top: Math.max(8, Math.min(menu.y, window.innerHeight - r.height - 8)),
      w: r.width,
    });
  }, [menu]);

  function clearHl() {
    if (hl.current) {
      hl.current.el.style.outline = hl.current.outline;
      hl.current.el.style.outlineOffset = hl.current.offset;
      hl.current = null;
    }
  }
  function highlight(id: string | null) {
    clearHl();
    if (!id) return;
    const el = document.querySelector<HTMLElement>(`[data-node-id="${id}"]`);
    if (!el) return;
    hl.current = { el, outline: el.style.outline, offset: el.style.outlineOffset };
    el.style.outline = '2px solid #7c5cff';
    el.style.outlineOffset = '-2px';
  }

  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
    };
    window.addEventListener('pointerdown', outside, true);
    window.addEventListener('keydown', key, true);
    window.addEventListener('resize', onClose);
    window.addEventListener('blur', onClose);
    window.addEventListener('scroll', onClose, true);
    return () => {
      window.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('resize', onClose);
      window.removeEventListener('blur', onClose);
      window.removeEventListener('scroll', onClose, true);
      clearHl();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = (fn: () => void) => () => { clearHl(); fn(); onClose(); };
  const st = () => useEditor.getState();

  const flip = pos.left + pos.w + 250 > window.innerWidth;

  return (
    <div
      ref={ref}
      role="menu"
      className="chrome fixed w-60 rounded-lg border border-edge bg-panel p-1 shadow-2xl"
      style={{ left: pos.left, top: pos.top, zIndex: 1000 }}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <Row icon={Copy} label={$t('Salin{0}', many)} hint={`${MOD}C`} disabled={!canAct} onClick={run(() => st().copySelected())} onEnter={() => setSub(false)} />
      <Row icon={Scissors} label={$t('Potong{0}', many)} hint={`${MOD}X`} disabled={!canEdit} onClick={run(() => st().cutSelected())} onEnter={() => setSub(false)} />
      <Row icon={ClipboardPaste} label={$t('Tempel')} hint={`${MOD}V`} disabled={!clipboard} onClick={run(() => st().pasteClipboard())} onEnter={() => setSub(false)} />
      <Row icon={LocateFixed} label={$t('Tempel di sini')} disabled={!clipboard} onClick={run(() => pasteHere(menu.cx, menu.cy))} onEnter={() => setSub(false)} />
      <Row icon={CopyPlus} label={$t('Duplikat{0}', many)} hint={`${MOD}D`} disabled={!canAct} onClick={run(() => node && st().duplicateNode(node.id))} onEnter={() => setSub(false)} />

      <Sep />

      <div className="relative">
        <Row
          icon={Layers}
          label={$t('Pilih layer')}
          chevron
          active={sub}
          disabled={layers.length === 0}
          onClick={() => setSub((v) => !v)}
          onEnter={() => setSub(layers.length > 0)}
        />
        {sub && layers.length > 0 && (
          <div
            className={`absolute top-0 max-h-[60vh] w-56 overflow-auto rounded-lg border border-edge bg-panel p-1 shadow-2xl ${
              flip ? 'right-full mr-1' : 'left-full ml-1'
            }`}
            onMouseLeave={() => highlight(null)}
          >
            {layers.map((id) => {
              const n = findNode(design, id);
              if (!n) return null;
              const root = id === design.id;
              const Icon = ICONS[n.type];
              return (
                <button
                  key={id}
                  type="button"
                  onMouseEnter={() => highlight(id)}
                  onClick={run(() => st().select(id))}
                  className={`flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] text-ink hover:bg-accent/25 ${
                    id === selectedId ? 'bg-accent/15' : ''
                  }`}
                >
                  <Icon size={14} className="shrink-0 text-muted" />
                  <span className="min-w-0 flex-1 truncate">{layerLabel(n, root)}</span>
                  {id === selectedId && <Check size={14} className="shrink-0 text-accent" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <Row icon={ArrowUpToLine} label={$t('Bawa ke depan')} hint="]" disabled={!canEdit} onClick={run(() => node && arrange(node.id, 'front'))} onEnter={() => setSub(false)} />
      <Row icon={ArrowDownToLine} label={$t('Kirim ke belakang')} hint="[" disabled={!canEdit} onClick={run(() => node && arrange(node.id, 'back'))} onEnter={() => setSub(false)} />

      <Sep />

      <Row icon={Group} label={$t('Kelompokkan')} hint={`${MOD}G`} disabled={!canEdit} onClick={run(doGroup)} onEnter={() => setSub(false)} />
      <Row icon={Ungroup} label={$t('Pisahkan grup')} hint={`${MOD}${SHIFT}G`} disabled={!canEdit || !hasGroup} onClick={run(doUngroup)} onEnter={() => setSub(false)} />

      <Sep />

      <Row
        icon={hidden ? Eye : EyeOff}
        label={hidden ? $t('Tampilkan di {0}', BP_LABEL[device]) : $t('Sembunyikan di {0}', BP_LABEL[device])}
        disabled={!canAct}
        onClick={run(() => node && st().toggleHidden(node.id))}
        onEnter={() => setSub(false)}
      />
      <Row
        icon={node?.locked ? LockOpen : Lock}
        label={node?.locked ? $t('Buka kunci') : $t('Kunci')}
        hint={`${MOD}${SHIFT}L`}
        disabled={!canAct}
        onClick={run(() => st().toggleLock())}
        onEnter={() => setSub(false)}
      />
      <Row icon={Trash2} label={$t('Hapus{0}', many)} hint={$t('Del')} danger disabled={!canEdit} onClick={run(() => node && st().removeNode(node.id))} onEnter={() => setSub(false)} />
    </div>
  );
}
