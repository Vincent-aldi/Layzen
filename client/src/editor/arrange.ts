import { useEditor, findParent } from './store';
import { selectionOf } from './selection';

export function arrange(id: string, to: 'front' | 'back') {
  const st = useEditor.getState();
  const sel = selectionOf(st);
  if (sel.length > 1 && sel.includes(id)) {
    st.reorderSelected(to);
    return;
  }
  const loc = findParent(st.design, id);
  if (!loc) return;
  const count = loc.parent.children?.length ?? 0;
  st.moveNode(id, loc.parent.id, to === 'front' ? count : 0);
}
