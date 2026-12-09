import { useState } from 'react';
import {
  ChevronRight, ChevronDown, Eye, EyeOff, Box, PanelTop,
  Heading1, Type, MousePointerClick, Image as ImageIcon, Shapes, Group, Lock, LockOpen, Plus } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { useEditor } from './store';
import { selectionOf } from './selection';
import { useUi, LAYER_DROP_PREFIX } from './uiStore';
import { resolveAt } from './responsive';
import type { Node } from './types';
import { $t } from '../i18n/index';

const ICONS: Record<Node['type'], LucideIcon> = {
  container: Box,
  navbar: PanelTop,
  heading: Heading1,
  text: Type,
  button: MousePointerClick,
  image: ImageIcon,
  svg: Shapes,
};

function Item({ node, depth, lockedAbove = false }: { node: Node; depth: number; lockedAbove?: boolean }) {
  const selected = useEditor((s) => selectionOf(s).includes(node.id));
  const select = useEditor((s) => s.select);
  const toggleSelect = useEditor((s) => s.toggleSelect);
  const toggleHidden = useEditor((s) => s.toggleHidden);
  const toggleLock = useEditor((s) => s.toggleLock);
  const locked = !!node.locked || lockedAbove;
  const [open, setOpen] = useState(true);
  const device = useUi((s) => s.device);
  const hidden = resolveAt(node, device).hidden;

  const blocked = useUi((s) => s.dragBlocked.includes(node.id));
  const hint = useUi((s) => (s.dropHint?.id === node.id ? s.dropHint.pos : null));

  const { setNodeRef: setDropRef } = useDroppable({
    id: LAYER_DROP_PREFIX + node.id,
    disabled: blocked,
  });
  const { listeners, setNodeRef: setDragRef, isDragging } = useDraggable({
    id: 'layer:' + node.id,
    data: { kind: 'move', id: node.id },
    disabled: depth === 0 || locked,
  });

  const ref = (el: HTMLDivElement | null) => {
    setDropRef(el);
    setDragRef(el);
  };

  const Icon = node.group ? Group : ICONS[node.type];
  const hasKids = !!node.children?.length;
  const label = node.name ?? (node.props?.text ? node.props.text.slice(0, 18) : node.type);

  return (
    <>
      <div
        ref={ref}
        {...listeners}
        onClick={(e) => (e.shiftKey || e.ctrlKey || e.metaKey ? toggleSelect(node.id) : select(node.id))}
        className={`group relative flex h-7 items-center gap-1 rounded-md pr-2 text-[13px] ${
          depth === 0 ? 'cursor-default' : 'cursor-grab'
        } ${isDragging ? 'opacity-40' : ''} ${
          selected ? 'bg-accent/20 text-ink' : 'text-muted hover:bg-raised hover:text-ink'
        }`}
        style={{
          paddingLeft: depth * 14 + 4,
          boxShadow: hint === 'inside' ? 'inset 0 0 0 1px #7c5cff' : undefined,
          background: hint === 'inside' ? 'rgba(124,92,255,0.25)' : undefined,
        }}
      >
        {hint === 'before' && (
          <span className="pointer-events-none absolute inset-x-0 -top-px h-0.5 bg-accent" />
        )}
        {hint === 'after' && (
          <span className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 bg-accent" />
        )}

        <span
          className="flex h-4 w-4 items-center justify-center"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(!open);
          }}
        >
          {hasKids ? open ? <ChevronDown size={12} /> : <ChevronRight size={12} /> : null}
        </span>
        <Icon size={14} className="shrink-0" />
        <span className={`flex-1 select-none truncate ${hidden ? 'line-through opacity-50' : ''}`}>
          {label}
        </span>
        {depth > 0 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (!lockedAbove || node.locked) toggleLock(node.id);
            }}
            className={`hover:opacity-100 ${
              node.locked ? 'opacity-90' : lockedAbove ? 'opacity-40' : 'opacity-0 group-hover:opacity-60'
            }`}
            title={node.locked ? $t('Buka kunci') : lockedAbove ? $t('Terkunci oleh induknya') : $t('Kunci')}
          >
            {locked ? <Lock size={13} /> : <LockOpen size={13} />}
          </button>
        )}
        {depth > 0 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleHidden(node.id);
            }}
            className="opacity-60 hover:opacity-100"
            title={hidden ? $t('Tampilkan') : $t('Sembunyikan')}
          >
            {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        )}
      </div>
      {open && node.children?.map((c) => <Item key={c.id} node={c} depth={depth + 1} lockedAbove={locked} />)}
    </>
  );
}

export default function LayerTree() {
  const design = useEditor((s) => s.design);
  const addLayer = useEditor((s) => s.addLayer);
  return (
    <section className="flex h-72 shrink-0 flex-col border-t border-edge">
      <div className="flex items-center px-3 py-2">
        <span className="flex-1 text-[11px] font-semibold tracking-wider text-muted">{$t('LAYERS')}</span>
        <button
          type="button"
          title={$t('Tambah layer kosong (di dalam container kosong terpilih, atau setelah elemen terpilih)')}
          onClick={addLayer}
          className="flex h-6 w-6 items-center justify-center rounded text-muted hover:bg-raised hover:text-ink"
        >
          <Plus size={15} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-2 pb-2">
        <Item node={design} depth={0} />
      </div>
    </section>
  );
}
