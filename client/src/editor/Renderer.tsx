import { useLayoutEffect, useRef } from 'react';
import type {
  ClipboardEvent as ReactClipboardEvent,
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import type { Node } from './types';
import { useEditor } from './store';
import { useUi } from './uiStore';
import { resolveTag } from './tags';
import { cleanSvg } from './svgSafe';
import { effectiveStyles } from './layoutStyles';
import { resolveAt } from './responsive';
import { isAncestor } from './selection';

interface Props {
  node: Node;
  selectedId: string | null;
  onSelect: (id: string) => void;
  depth?: number;
  groupTop?: string;
  lockedAbove?: boolean;
}

const canEditText = (n: Node) =>
  n.type !== 'container' &&
  n.type !== 'navbar' &&
  n.type !== 'image' &&
  n.type !== 'svg' &&
  !n.children?.length;

export default function Renderer(props: Props) {
  const device = useUi((s) => s.device);
  if (resolveAt(props.node, device).hidden) return null;
  return <NodeView {...props} />;
}

function NodeView({ node, selectedId, onSelect, depth = 0, groupTop, lockedAbove = false }: Props) {
  const isBox = node.type === 'container' || node.type === 'navbar';
  const locked = !!node.locked || lockedAbove;
  const groupTopId = groupTop ?? (node.group ? node.id : undefined);
  const entered = useEditor(
    (s) => !!groupTopId && !!s.selectedId && s.selectedId !== groupTopId && isAncestor(s.design, groupTopId, s.selectedId)
  );
  const inertChild = !!groupTopId && node.id !== groupTopId && !entered;
  const blocked = useUi((s) => s.dragBlocked.includes(node.id));
  const freeDragging = useUi((s) => s.dragMode === 'free');

  const editable = canEditText(node);
  const editing = useUi((s) => s.editingId === node.id) && editable;
  const elRef = useRef<HTMLElement | null>(null);

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: node.id,
    disabled: !isBox || blocked,
  });

  const {
    listeners,
    setNodeRef: setDragRef,
    isDragging,
    transform,
  } = useDraggable({
    id: 'node:' + node.id,
    data: { kind: 'move', id: node.id },
    disabled: depth === 0 || editing || locked || inertChild,
  });

  const ref = (el: HTMLElement | null) => {
    elRef.current = el;
    setDropRef(el);
    setDragRef(el);
  };

  useLayoutEffect(() => {
    if (!editing) return;
    const el = elRef.current;
    if (!el) return;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, [editing]);

  const empty = isBox && !node.children?.length;
  const freeDelta = useUi((s) => (isDragging ? s.freeDelta : null));
  const groupDelta = useUi((s) => (!isDragging && s.dragMode === 'free' && s.dragIds.includes(node.id) ? s.freeDelta : null));
  const device = useUi((s) => s.device);
  const res = resolveAt(node, device);
  const eff = effectiveStyles(node, device);
  const scale = useUi.getState().zoom / 100;
  const dragT =
    res.free && isDragging
      ? freeDelta
        ? `translate3d(${freeDelta.x}px, ${freeDelta.y}px, 0)`
        : transform
          ? `translate3d(${transform.x / scale}px, ${transform.y / scale}px, 0)`
          : ''
      : groupDelta
        ? `translate3d(${groupDelta.x}px, ${groupDelta.y}px, 0)`
        : '';

  const style: CSSProperties = {
    ...eff,
    minHeight: eff.minHeight ?? (empty ? '48px' : undefined),
    ...(dragT ? { transform: [dragT, eff.transform].filter(Boolean).join(' ') } : {}),
    outline: editing
      ? 'none'
      : isOver && !freeDragging
        ? '2px dashed #7c5cff'
        : undefined,
    outlineOffset: isOver && !freeDragging ? -2 : undefined,
    cursor: editing ? 'text' : depth === 0 || locked ? 'default' : res.free ? 'move' : 'pointer',
    userSelect: editing ? 'text' : 'none',
    ...(isDragging && !res.free ? { opacity: 0.4 } : {}),
  };

  const handleClick = (e: MouseEvent) => {
    if (locked) return;
    e.preventDefault();
    e.stopPropagation();
    const target = inertChild && groupTopId ? groupTopId : node.id;
    if (e.shiftKey || e.ctrlKey || e.metaKey) useEditor.getState().toggleSelect(target);
    else onSelect(target);
  };

  // Double-click pada elemen teks: masuk mode edit
  const startEdit = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onSelect(node.id);
    useUi.getState().setEditingId(node.id);
  };

  // Klik dua kali: teks masuk mode edit;
  const handleDoubleClick = (e: MouseEvent) => {
    if (locked) return;
    if (editable) {
      startEdit(e);
      return;
    }
    if (groupTopId) {
      e.preventDefault();
      e.stopPropagation();
      onSelect(node.id);
    }
  };

  // Selesai mengedit. save = false berarti batal.
  const finish = (save: boolean) => {
    const el = elRef.current;
    if (!el || useUi.getState().editingId !== node.id) return;
    const old = node.props?.text ?? '';
    const next = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    el.textContent = old;
    useUi.getState().setEditingId(null);
    if (save && next && next !== old) {
      useEditor.getState().updateProps(node.id, 'text', next);
    }
  };

  const editProps = {
    contentEditable: true,
    suppressContentEditableWarning: true,
    spellCheck: false,
    onBlur: () => finish(true),
    onKeyDown: (e: ReactKeyboardEvent) => {
      e.stopPropagation();
      if (e.nativeEvent.isComposing) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        finish(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        finish(false);
      }
    },
    onPaste: (e: ReactClipboardEvent) => {
      e.preventDefault();
      document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
    },
    onPointerDown: (e: ReactPointerEvent) => e.stopPropagation(),
  };

  if (node.type === 'svg') {
    return (
      <span
        ref={ref}
        {...listeners}
        data-node-id={node.id}
        style={style}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        dangerouslySetInnerHTML={{ __html: cleanSvg(node.props?.svg ?? '') }}
      />
    );
  }

  if (node.type === 'image') {
    return (
      <img
        ref={ref}
        {...listeners}
        data-node-id={node.id}
        src={node.props?.src}
        alt={node.props?.alt || ''}
        draggable={false}
        style={style}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
      />
    );
  }

  const Tag = resolveTag(node) as 'div';

  return (
    <Tag
      ref={ref}
      {...listeners}
      data-node-id={node.id}
      style={style}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      {...(editing ? editProps : {})}
    >
      {node.children?.length
        ? node.children.map((c) => (
            <Renderer
              key={c.id}
              node={c}
              selectedId={selectedId}
              onSelect={onSelect}
              depth={depth + 1}
              groupTop={groupTopId}
              lockedAbove={locked}
            />
          ))
        : node.props?.text}
    </Tag>
  );
}