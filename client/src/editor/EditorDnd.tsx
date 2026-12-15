import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { DndContext, DragOverlay, PointerSensor, pointerWithin, useSensor, useSensors } from "@dnd-kit/core";
import type { CollisionDetection, DragEndEvent, DragMoveEvent, DragStartEvent, Modifier, Over } from "@dnd-kit/core";
import { Image as ImageIcon, Move, Package } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEditor, findNode, findParent, cloneWithNewIds, canFreeParent } from "./store";
import { selectionOf } from "./selection";
import { useLibrary } from "./libraryStore";
import { componentNode, useComponentLibrary } from "./componentsStore";
import { insertFree } from "./freeLayout";
import { assetNode, getAsset } from "./assetsStore";
import { useUi, CANVAS_DROP_ID, LAYER_DROP_PREFIX } from "./uiStore";
import type { DropHint } from "./uiStore";
import { makeElement } from "./presets";
import { generate } from "./generator";
import type { ElementKey } from "./presets";
import { getItem } from "./elementsCatalog";
import { candidateRects } from "./snap";
import { resolveAt } from "./responsive";
import { snapMove, SNAP_PX } from "./snapMath";
import type { SnapRect } from "./snapMath";
import type { Node } from "./types";
import { $t } from "../i18n/index";

type DragData =
  | { kind: "new"; key: ElementKey }
  | { kind: "move"; id: string }
  | { kind: "saved"; id: string }
  | { kind: "library"; id: number }
  | { kind: "asset"; id: string };

interface Line {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Resolved {
  parentId: string;
  index: number;
  hint: DropHint | null;
  line: Line | null;
}

interface DragClone {
  html: string;
  width?: number;
  height?: number;
  scale: number;
  inherit: CSSProperties;
  anchor: "source" | "cursor";
}

const GHOST_MAX_W = 240;
const GHOST_MAX_H = 160;

const followCursor: Modifier = ({
  transform,
  activatorEvent,
  draggingNodeRect,
}) => {
  if (!activatorEvent || !draggingNodeRect) return transform;
  const ev = activatorEvent as PointerEvent;
  return {
    ...transform,
    x: transform.x + ev.clientX - draggingNodeRect.left + 12,
    y: transform.y + ev.clientY - draggingNodeRect.top + 12,
  };
};

function snapshotElement(
  id: string,
  anchor: DragClone["anchor"],
): DragClone | null {
  const el = document.querySelector<HTMLElement>(`[data-node-id="${id}"]`);
  if (!el) return null;

  const width = el.offsetWidth;
  const height = el.offsetHeight;

  const clone = el.cloneNode(true) as HTMLElement;
  clone.removeAttribute("data-node-id");
  clone
    .querySelectorAll("[data-node-id]")
    .forEach((n) => n.removeAttribute("data-node-id"));
  Object.assign(clone.style, {
    width: width + "px",
    height: height + "px",
    margin: "0",
    opacity: "1",
    outline: "none",
    transform: "none",
    flex: "none",
    cursor: "grabbing",
  });

  const cs = el.parentElement ? getComputedStyle(el.parentElement) : null;
  const inherit: CSSProperties = cs
    ? {
        color: cs.color,
        fontFamily: cs.fontFamily,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        fontStyle: cs.fontStyle,
        lineHeight: cs.lineHeight,
        letterSpacing: cs.letterSpacing,
        textAlign: cs.textAlign as CSSProperties["textAlign"],
        textTransform: cs.textTransform as CSSProperties["textTransform"],
      }
    : {};

  let scale = useUi.getState().zoom / 100;
  if (anchor === "cursor") {
    scale = Math.min(
      scale,
      GHOST_MAX_W / Math.max(width, 1),
      GHOST_MAX_H / Math.max(height, 1),
    );
  }
  return { html: clone.outerHTML, width, height, scale, inherit, anchor };
}

function previewOf(build: () => Node): DragClone | undefined {
  try {
    const { html, css } = generate({ ...build(), free: undefined });
    return {
      html: `<style>${css}</style>${html}`,
      scale: Math.min(useUi.getState().zoom / 100, 0.6),
      inherit: {},
      anchor: "cursor",
    };
  } catch {
    return undefined;
  }
}

const isBox = (n: Node) => n.type === "container" || n.type === "navbar";
const area = (r?: { width: number; height: number }) =>
  r ? r.width * r.height : Infinity;

const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  if (hits.length < 2) return hits;
  return [...hits].sort(
    (a, b) =>
      area(args.droppableRects.get(a.id)) - area(args.droppableRects.get(b.id)),
  );
};

function pointerOf(e: {
  activatorEvent: Event;
  delta: { x: number; y: number };
}) {
  const ev = e.activatorEvent as PointerEvent;
  return { x: ev.clientX + e.delta.x, y: ev.clientY + e.delta.y };
}

function collectIds(node: Node, out: string[] = []): string[] {
  out.push(node.id);
  node.children?.forEach((c) => collectIds(c, out));
  return out;
}

function computeDrop(
  parent: Node,
  x: number,
  y: number,
): { index: number; line: Line | null } {
  const kids = parent.children ?? [];
  const display = parent.styles?.display;
  const horizontal =
    display === "grid" ||
    (display === "flex" && parent.styles?.flexDirection !== "column");
  let last: DOMRect | null = null;

  for (let i = 0; i < kids.length; i++) {
    const el = document.querySelector<HTMLElement>(
      `[data-node-id="${kids[i].id}"]`,
    );
    if (!el) continue;
    const r = el.getBoundingClientRect();
    last = r;
    const before = horizontal
      ? y < r.top || (y <= r.bottom && x < r.left + r.width / 2)
      : y < r.top + r.height / 2;
    if (before) {
      return {
        index: i,
        line: horizontal
          ? { x: r.left - 1, y: r.top, w: 2, h: r.height }
          : { x: r.left, y: r.top - 1, w: r.width, h: 2 },
      };
    }
  }

  if (!last) return { index: kids.length, line: null };
  return {
    index: kids.length,
    line: horizontal
      ? { x: last.right - 1, y: last.top, w: 2, h: last.height }
      : { x: last.left, y: last.bottom - 1, w: last.width, h: 2 },
  };
}

function resolve(
  over: Over,
  p: { x: number; y: number },
  design: Node,
): Resolved | null {
  const id = String(over.id);
  if (id.startsWith(LAYER_DROP_PREFIX)) {
    const nodeId = id.slice(LAYER_DROP_PREFIX.length);
    const node = findNode(design, nodeId);
    if (!node) return null;
    const loc = findParent(design, nodeId);
    const ratio = (p.y - over.rect.top) / over.rect.height;

    let pos: DropHint["pos"];
    if (!loc) pos = "inside";
    else if (isBox(node))
      pos = ratio < 0.25 ? "before" : ratio > 0.75 ? "after" : "inside";
    else pos = ratio < 0.5 ? "before" : "after";

    if (pos === "inside") {
      if (!isBox(node)) return null;
      return {
        parentId: node.id,
        index: node.children?.length ?? 0,
        hint: { id: nodeId, pos },
        line: null,
      };
    }
    if (!loc) return null;
    return {
      parentId: loc.parent.id,
      index: pos === "before" ? loc.index : loc.index + 1,
      hint: { id: nodeId, pos },
      line: null,
    };
  }

  const parentId = id === CANVAS_DROP_ID ? design.id : id;
  const parent = findNode(design, parentId);
  if (!parent) return null;
  if (canFreeParent(parent, useUi.getState().device)) {
    return {
      parentId,
      index: parent.children?.length ?? 0,
      hint: null,
      line: null,
    };
  }
  const { index, line } = computeDrop(parent, p.x, p.y);
  return { parentId, index, hint: null, line };
}

function dropPoint(
  parentId: string,
  p: { x: number; y: number },
): { x: number; y: number } | undefined {
  const el = document.querySelector<HTMLElement>(
    `[data-node-id="${parentId}"]`,
  );
  if (!el) return undefined;
  const s = useUi.getState().zoom / 100;
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const x = (p.x - r.left) / s - (parseFloat(cs.borderLeftWidth) || 0);
  const y = (p.y - r.top) / s - (parseFloat(cs.borderTopWidth) || 0);
  return { x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)) };
}

const sameLine = (a: Line | null, b: Line | null) =>
  a === b ||
  (!!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h);

export default function EditorDnd({ children }: { children: ReactNode }) {
  const moveNode = useEditor((s) => s.moveNode);
  const [overlay, setOverlay] = useState<{
    label: string;
    icon: LucideIcon;
    clone?: DragClone;
  } | null>(null);
  const [line, setLine] = useState<Line | null>(null);
  const freeStart = useRef<{ rect: SnapRect; cands: SnapRect[] } | null>(null);
  const ctrlHeld = useRef(false);

  useEffect(() => {
    const sync = (e: KeyboardEvent) => {
      ctrlHeld.current = e.ctrlKey || e.metaKey;
    };
    window.addEventListener("keydown", sync);
    window.addEventListener("keyup", sync);
    return () => {
      window.removeEventListener("keydown", sync);
      window.removeEventListener("keyup", sync);
    };
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const reset = () => {
    const ui = useUi.getState();
    ui.setDropHint(null);
    ui.setDragBlocked([]);
    ui.setDragMode("none");
    ui.setFreeDelta(null);
    ui.setDragIds([]);
    ui.setGuides([]);
    freeStart.current = null;
    setLine(null);
    setOverlay(null);
  };

  const onDragStart = (e: DragStartEvent) => {
    const data = e.active.data.current as DragData | undefined;
    if (!data) return;

    if (data.kind === "new") {
      const item = getItem(data.key);
      if (item) {
        setOverlay({
          label: item.label,
          icon: item.icon,
          clone: previewOf(() => makeElement(data.key)),
        });
      }
      return;
    }

    if (data.kind === "saved") {
      const saved = useLibrary.getState().items.find((i) => i.id === data.id);
      if (saved) {
        setOverlay({
          label: saved.name,
          icon: Package,
          clone: previewOf(() => saved.node),
        });
      }
      return;
    }

    if (data.kind === "library") {
      const comp = useComponentLibrary
        .getState()
        .items.find((i) => i.id === data.id);
      if (comp) {
        setOverlay({
          label: comp.name,
          icon: Package,
          clone: previewOf(() => componentNode(comp)),
        });
      }
      return;
    }

    if (data.kind === "asset") {
      const asset = getAsset(data.id);
      if (asset) {
        setOverlay({
          label: asset.name,
          icon: ImageIcon,
          clone: previewOf(() => assetNode(asset)),
        });
      }
      return;
    }

    const node = findNode(useEditor.getState().design, data.id);
    if (!node) return;
    if (resolveAt(node, useUi.getState().device).free) {
      useUi.getState().setDragMode("free");
      const stNow = useEditor.getState();
      const sel = selectionOf(stNow);
      if (!sel.includes(node.id)) stNow.select(node.id);
      const dev = useUi.getState().device;
      useUi.getState().setDragIds(
        sel.length > 1 && sel.includes(node.id)
          ? sel.filter((id) => {
              const n = id === node.id ? null : findNode(stNow.design, id);
              return !!n && !!resolveAt(n, dev).free;
            })
          : [],
      );
      const el = document.querySelector<HTMLElement>(
        `[data-node-id="${node.id}"]`,
      );
      if (el) {
        const b = el.getBoundingClientRect();
        freeStart.current = {
          rect: { left: b.left, top: b.top, right: b.right, bottom: b.bottom },
          cands: candidateRects(node.id),
        };
      }
      return;
    }

    useUi.getState().setDragMode("reparent");
    const fromCanvas = String(e.active.id).startsWith("node:");
    const clone = snapshotElement(node.id, fromCanvas ? "source" : "cursor");
    setOverlay({
      label: node.name ?? node.type,
      icon: Move,
      clone: clone ?? undefined,
    });
    useUi.getState().setDragBlocked(collectIds(node));
  };

  const onDragMove = (e: DragMoveEvent) => {
    const ui = useUi.getState();
    if (ui.dragMode === "free") {
      const fs = freeStart.current;
      if (!fs) return;
      const scale = ui.zoom / 100;

      if (!ui.snap || ctrlHeld.current) {
        ui.setFreeDelta({
          x: Math.round(e.delta.x / scale),
          y: Math.round(e.delta.y / scale),
        });
        if (ui.guides.length) ui.setGuides([]);
        return;
      }

      const r = snapMove(
        fs.rect,
        e.delta.x,
        e.delta.y,
        fs.cands,
        SNAP_PX,
        scale,
      );
      ui.setFreeDelta({ x: r.dx, y: r.dy });
      ui.setGuides(r.guides);
      return;
    }
    if (!e.over) {
      if (ui.dropHint) ui.setDropHint(null);
      setLine((prev) => (prev ? null : prev));
      return;
    }

    const r = resolve(e.over, pointerOf(e), useEditor.getState().design);
    const hint = r?.hint ?? null;
    const cur = ui.dropHint;
    if (cur?.id !== hint?.id || cur?.pos !== hint?.pos) ui.setDropHint(hint);

    const next = r?.line ?? null;
    setLine((prev) => (sameLine(prev, next) ? prev : next));
  };

  const onDragEnd = (e: DragEndEvent) => {
    const data = e.active.data.current as DragData | undefined;
    const design = useEditor.getState().design;
    const wasFree = useUi.getState().dragMode === "free";
    const freeDelta = useUi.getState().freeDelta;
    const dragIds = useUi.getState().dragIds;
    const r =
      !wasFree && e.over && data ? resolve(e.over, pointerOf(e), design) : null;
    reset();
    if (!data) return;
    if (wasFree && data.kind === "move") {
      const scale = useUi.getState().zoom / 100;
      const dx = freeDelta ? freeDelta.x : Math.round(e.delta.x / scale);
      const dy = freeDelta ? freeDelta.y : Math.round(e.delta.y / scale);
      if (dragIds.length) useEditor.getState().nudgeMany([data.id, ...dragIds], dx, dy);
      else useEditor.getState().nudgeFree(data.id, dx, dy);
      return;
    }
    // Elemen yang ditata Flex/Grid induknya tidak bisa diletakkan bebas: beri tahu alasannya
    const flowHint = () => {
      if (data.kind !== "move") return;
      const loc = findParent(design, data.id);
      const dev = useUi.getState().device;
      if (loc && !canFreeParent(loc.parent, dev)) {
        useUi
          .getState()
          .notify(
            $t("Elemen ini ditata Flex/Grid induknya, jadi menggeser hanya mengubah urutan. Pilih elemen lalu klik “Lepas layout” di panel Position untuk posisi bebas."),
          );
      }
    };
    if (!r) {
      flowHint();
      return;
    }
    const at = r.hint ? undefined : dropPoint(r.parentId, pointerOf(e));

    if (data.kind === "new") {
      insertFree(makeElement(data.key), r.parentId, r.index, at);
    } else if (data.kind === "saved") {
      const saved = useLibrary.getState().items.find((i) => i.id === data.id);
      if (saved)
        insertFree(cloneWithNewIds(saved.node), r.parentId, r.index, at);
    } else if (data.kind === "library") {
      const comp = useComponentLibrary
        .getState()
        .items.find((i) => i.id === data.id);
      if (comp)
        insertFree(
          cloneWithNewIds(componentNode(comp)),
          r.parentId,
          r.index,
          at,
        );
    } else if (data.kind === "asset") {
      const asset = getAsset(data.id);
      if (asset) insertFree(assetNode(asset), r.parentId, r.index, at);
    } else {
      moveNode(data.id, r.parentId, r.index);
      if (useEditor.getState().design === design) flowHint();
    }
  };

  const Icon = overlay?.icon;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={onDragStart}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onDragCancel={reset}
    >
      {children}

      {line && (
        <div
          aria-hidden
          style={{
            position: "fixed",
            left: line.x,
            top: line.y,
            width: line.w,
            height: line.h,
            background: "#7c5cff",
            borderRadius: 2,
            pointerEvents: "none",
            zIndex: 50,
          }}
        />
      )}

      <DragOverlay
        dropAnimation={null}
        modifiers={
          overlay?.clone?.anchor === "cursor" ? [followCursor] : undefined
        }
      >
        {overlay?.clone ? (
          <div
            style={{
              ...overlay.clone.inherit,
              width: overlay.clone.width ?? "max-content",
              height: overlay.clone.height,
              ...(overlay.clone.width === undefined
                ? {
                    maxWidth: 360,
                    maxHeight: 220,
                    overflow: "hidden",
                    background: "#fff",
                    color: "#000",
                    padding: 8,
                    borderRadius: 6,
                  }
                : {}),
              transform: `scale(${overlay.clone.scale})`,
              transformOrigin: "top left",
              pointerEvents: "none",
              opacity: 0.92,
              boxShadow: "0 10px 28px rgba(0,0,0,.28), 0 0 0 1.5px #3b82f6",
            }}
            dangerouslySetInnerHTML={{ __html: overlay.clone.html }}
          />
        ) : overlay && Icon ? (
          <div className="chrome flex items-center gap-2 rounded-lg border border-accent bg-raised px-3 py-2 text-[13px] text-ink shadow-xl">
            <Icon size={16} className="text-accent" />
            {overlay.label}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}