import { useEditor } from './store';
import { useUi } from './uiStore';
import type { AlignKind, DistributeAxis } from './align';

export function doAlign(kind: AlignKind) {
  const r = useEditor.getState().alignSelected(kind);
  if (r.message) useUi.getState().notify(r.message);
}

export function doDistribute(axis: DistributeAxis) {
  const r = useEditor.getState().distributeSelected(axis);
  if (r.message) useUi.getState().notify(r.message);
}

export const ALIGN_CODES: Record<string, AlignKind> = {
  KeyA: 'left', KeyH: 'hcenter', KeyD: 'right', KeyW: 'top', KeyV: 'vcenter', KeyS: 'bottom',
};
