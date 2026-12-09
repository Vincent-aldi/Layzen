import { create } from 'zustand';
import type { Guide } from './snapMath';

export type Device = 'desktop' | 'tablet' | 'mobile';

export const DEVICE_WIDTH: Record<Device, number> = {
  desktop: 1440,
  tablet: 820,
  mobile: 390,
};

export const CANVAS_DROP_ID = 'canvas-paper';
export const LAYER_DROP_PREFIX = 'layer-drop:';

export interface DropHint {
  id: string;
  pos: 'before' | 'inside' | 'after';
}


interface UiState {
  leftTab: 'elements' | 'components' | 'assets' | 'templates' | 'ai';
  adminMode: boolean;
  rightTab: 'properties' | 'code';
  tool: 'select' | 'pen';
  device: Device;
  zoom: number;
  dragBlocked: string[];
  dropHint: DropHint | null;
  dragMode: 'none' | 'free' | 'reparent';
  snap: boolean;
  guides: Guide[];
  freeDelta: { x: number; y: number } | null;
  dragIds: string[];
  notice: string | null;
  notify: (msg: string) => void;
  setDragIds: (ids: string[]) => void;
  setLeftTab: (t: UiState['leftTab']) => void;
  setAdminMode: (v: boolean) => void;
  setRightTab: (t: UiState['rightTab']) => void;
  setTool: (t: UiState['tool']) => void;
  setDevice: (d: Device) => void;
  setZoom: (z: number) => void;
  canvasAvail: number;
  setCanvasAvail: (w: number) => void;
  fitZoom: () => void;
  setDragBlocked: (ids: string[]) => void;
  setDropHint: (h: DropHint | null) => void;
  setDragMode: (m: 'none' | 'free' | 'reparent') => void;
  setSnap: (v: boolean) => void;
  setGuides: (g: Guide[]) => void;
  setFreeDelta: (d: { x: number; y: number } | null) => void;
  projectName: string;
  setProjectName: (n: string) => void;
  editingId: string | null;
  setEditingId: (id: string | null) => void;
}

let noticeTimer: ReturnType<typeof setTimeout> | undefined;

export const useUi = create<UiState>((set, get) => ({
  leftTab: 'elements',
  adminMode: false,
  rightTab: 'properties',
  tool: 'select',
  device: 'desktop',
  zoom: 70,
  dragBlocked: [],
  dropHint: null,
  dragMode: 'none',
  snap: true,
  guides: [],
  freeDelta: null,
  dragIds: [],
  notice: null,
  setLeftTab: (leftTab) => set({ leftTab }),
  setAdminMode: (adminMode) => set({ adminMode }),
  setRightTab: (rightTab) => set({ rightTab }),
  setTool: (tool) => set({ tool }),
  setDevice: (device) => set({ device }),
  setZoom: (zoom) => set({ zoom: Math.min(200, Math.max(30, zoom)) }),
  canvasAvail: 0,
  setCanvasAvail: (canvasAvail) => set({ canvasAvail }),
  fitZoom: () => {
    const { canvasAvail, device } = get();
    if (canvasAvail <= 0) return;
    const z = Math.floor((canvasAvail / DEVICE_WIDTH[device]) * 100);
    set({ zoom: Math.min(100, Math.max(30, z)) });
  },
  setDragBlocked: (dragBlocked) => set({ dragBlocked }),
  setDropHint: (dropHint) => set({ dropHint }),
  setDragMode: (dragMode) => set({ dragMode }),
  setSnap: (snap) => set({ snap }),
  setGuides: (guides) => set({ guides }),
  setFreeDelta: (freeDelta) => set({ freeDelta }),
  setDragIds: (dragIds) => set({ dragIds }),
  notify: (msg) => {
    clearTimeout(noticeTimer);
    set({ notice: msg });
    noticeTimer = setTimeout(() => set({ notice: null }), 4000);
  },
  projectName: '',
  setProjectName: (projectName) => set({ projectName }),
  editingId: null,
  setEditingId: (editingId) => set({ editingId }),
}));