import {
  AlignStartVertical, AlignCenterVertical, AlignEndVertical,
  AlignStartHorizontal, AlignCenterHorizontal, AlignEndHorizontal,
  AlignHorizontalSpaceBetween, AlignVerticalSpaceBetween,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEditor } from './store';
import { selectionOf } from './selection';
import { doAlign, doDistribute } from './alignActions';
import type { AlignKind, DistributeAxis } from './align';
import { $t } from '../i18n/index';

const ALIGN: { kind: AlignKind; icon: LucideIcon; title: string }[] = [
  { kind: 'left', icon: AlignStartVertical, title: $t('Rata kiri (Alt+A)') },
  { kind: 'hcenter', icon: AlignCenterVertical, title: $t('Tengah horizontal (Alt+H)') },
  { kind: 'right', icon: AlignEndVertical, title: $t('Rata kanan (Alt+D)') },
  { kind: 'top', icon: AlignStartHorizontal, title: $t('Rata atas (Alt+W)') },
  { kind: 'vcenter', icon: AlignCenterHorizontal, title: $t('Tengah vertikal (Alt+V)') },
  { kind: 'bottom', icon: AlignEndHorizontal, title: $t('Rata bawah (Alt+S)') },
];

const DISTRIBUTE: { axis: DistributeAxis; icon: LucideIcon; title: string }[] = [
  { axis: 'h', icon: AlignHorizontalSpaceBetween, title: $t('Bagi jarak horizontal merata (Alt+Shift+H), minimal 3 elemen') },
  { axis: 'v', icon: AlignVerticalSpaceBetween, title: $t('Bagi jarak vertikal merata (Alt+Shift+V), minimal 3 elemen') },
];

const btn = 'flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-raised hover:text-ink disabled:opacity-35 disabled:hover:bg-transparent';

// Ratakan dan distribusikan elemen berposisi bebas. Satu elemen rata terhadap induknya;
// dua elemen atau lebih rata terhadap kotak gabungan pilihan.
export default function AlignBar() {
  const count = useEditor((s) => selectionOf(s).length);
  return (
    <div className="flex items-center gap-0.5 border-b border-edge px-3 py-2" role="toolbar" aria-label={$t('Ratakan dan distribusikan')}>
      {ALIGN.map(({ kind, icon: Icon, title }) => (
        <button
          key={kind}
          type="button"
          title={count === 1 ? $t('{0}, relatif ke induk', title) : title}
          className={btn}
          onClick={() => doAlign(kind)}
        >
          <Icon size={15} />
        </button>
      ))}
      <span className="mx-1.5 h-4 w-px bg-edge" />
      {DISTRIBUTE.map(({ axis, icon: Icon, title }) => (
        <button key={axis} type="button" title={title} disabled={count < 3} className={btn} onClick={() => doDistribute(axis)}>
          <Icon size={15} />
        </button>
      ))}
    </div>
  );
}
