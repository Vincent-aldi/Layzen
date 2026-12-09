import { useEditor } from './store';
import { useUi } from './uiStore';

export function doGroup() {
  const r = useEditor.getState().groupSelected();
  if (r.message) useUi.getState().notify(r.message);
}

export function doUngroup() {
  const r = useEditor.getState().ungroupSelected();
  if (r.message) useUi.getState().notify(r.message);
}

export function doToggleLock() {
  useEditor.getState().toggleLock();
}
