import type { ReactNode } from 'react';
import {
  AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical,
  AlignStartHorizontal, AlignStartVertical, FlipHorizontal2, FlipVertical2, RotateCw,
} from 'lucide-react';
import { useEditor, findParent } from './store';
import { useUi } from './uiStore';
import { Section } from './ui';
import { alignTo, canFreeNode, canFreezeLayout, freezeLayout, measuredPosition, reanchor, setPosition } from './freeLayout';
import type { AlignH, AlignV } from './freeLayout';
import { resolveAt, overrideOf } from './responsive';
import { flipOf, rotateValue, rotationOf, scaleValue } from './transformStyles';
import type { Node } from './types';
import { $t } from '../i18n/index';

const H_NAME = { left: 'kiri', right: 'kanan', center: 'tengah' } as const;
const V_NAME = { top: 'atas', bottom: 'bawah', center: 'tengah' } as const;

const box = 'flex h-8 items-center rounded-md bg-raised';
const iconBtn =
  'flex h-8 flex-1 items-center justify-center text-muted transition hover:text-ink disabled:cursor-not-allowed disabled:opacity-40';
const numberCls =
  'h-8 w-full min-w-0 bg-transparent pr-2 text-[13px] text-ink outline-none disabled:opacity-40 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';

function Group({ label, children, reset }: { label: string; children: ReactNode; reset?: () => void }) {
  return (
    <div className="col-span-2">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[11px] text-muted">{label}</span>
        {reset && (
          <button type="button" onClick={reset} title={$t('Kembalikan ke nilai dari ukuran di atasnya')} className="text-[11px] text-accent hover:underline">
            {$t('↺ Reset')}
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function IconButton({
  label, onClick, disabled, active, children,
}: { label: string; onClick: () => void; disabled?: boolean; active?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`${iconBtn} ${active ? 'text-accent' : ''}`}
    >
      {children}
    </button>
  );
}

export default function PositionSection({ node }: { node: Node }) {
  const device = useUi((s) => s.device);
  useUi((s) => s.zoom);
  const design = useEditor((s) => s.design);
  const updateStyle = useEditor((s) => s.updateStyle);
  const resetOverride = useEditor((s) => s.resetOverride);
  const flowSubtree = useEditor((s) => s.flowSubtree);

  const res = resolveAt(node, device);
  const ov = overrideOf(node, device);
  const free = res.free;

  const canFree = canFreeNode(node.id);
  const measured = !free && canFree ? measuredPosition(node.id) : null;
  const locked = !free && !canFree;
  const x = free ? free.x : (measured?.x ?? 0);
  const y = free ? free.y : (measured?.y ?? 0);

  // Tombol "Lepas layout": untuk elemen flex/grid ini sendiri, atau untuk induk flex/grid dari elemen terkunci
  const parentId = findParent(design, node.id)?.parent.id;
  const freezeSelf = canFreezeLayout(node.id) ? node.id : null;
  const freezeParent = locked && parentId && canFreezeLayout(parentId) ? parentId : null;
  const runFreeze = (id: string) => {
    const n = freezeLayout(id);
    if (n) useUi.getState().notify($t('{0} elemen kini berposisi bebas. Ctrl+Z untuk membatalkan.', n));
  };

  const angle = rotationOf(res.styles);
  const flip = flipOf(res.styles);

  const alignH = (h: AlignH) => alignTo(node.id, { h });
  const alignV = (v: AlignV) => alignTo(node.id, { v });
  const atH = (h: AlignH) => !!free && free.ax === h && free.x === 0;
  const atV = (v: AlignV) => !!free && free.ay === v && free.y === 0;

  const setAngle = (deg: number) => updateStyle(node.id, 'rotate', rotateValue(deg));
  const rotate90 = () => {
    const next = angle + 90;
    setAngle(next > 180 ? next - 360 : next);
  };

  const num = (raw: string) => {
    const n = Number(raw);
    return Number.isFinite(n) ? Math.round(n) : 0;
  };

  return (
    <Section title={$t('Position')}>
      <Group label={$t('Alignment')}>
        <div className="flex gap-2">
          <div className={`${box} flex-1`}>
            <IconButton label={$t('Rata kiri')} disabled={locked} active={atH('left')} onClick={() => alignH('left')}><AlignStartVertical size={16} /></IconButton>
            <IconButton label={$t('Rata tengah horizontal')} disabled={locked} active={atH('center')} onClick={() => alignH('center')}><AlignCenterVertical size={16} /></IconButton>
            <IconButton label={$t('Rata kanan')} disabled={locked} active={atH('right')} onClick={() => alignH('right')}><AlignEndVertical size={16} /></IconButton>
          </div>
          <div className={`${box} flex-1`}>
            <IconButton label={$t('Rata atas')} disabled={locked} active={atV('top')} onClick={() => alignV('top')}><AlignStartHorizontal size={16} /></IconButton>
            <IconButton label={$t('Rata tengah vertikal')} disabled={locked} active={atV('center')} onClick={() => alignV('center')}><AlignCenterHorizontal size={16} /></IconButton>
            <IconButton label={$t('Rata bawah')} disabled={locked} active={atV('bottom')} onClick={() => alignV('bottom')}><AlignEndHorizontal size={16} /></IconButton>
          </div>
        </div>
      </Group>

      <Group label={$t('Position')} reset={ov?.free !== undefined ? () => resetOverride(node.id, 'free') : undefined}>
        <div className="grid grid-cols-2 gap-2">
          <label className={`${box} gap-2 pl-2.5`}>
            <span className="text-[13px] text-muted">X</span>
            <input
              type="number"
              aria-label={$t('Posisi X')}
              className={numberCls}
              disabled={locked}
              value={x}
              onChange={(e) => setPosition(node.id, 'x', num(e.target.value))}
            />
          </label>
          <label className={`${box} gap-2 pl-2.5`}>
            <span className="text-[13px] text-muted">Y</span>
            <input
              type="number"
              aria-label={$t('Posisi Y')}
              className={numberCls}
              disabled={locked}
              value={y}
              onChange={(e) => setPosition(node.id, 'y', num(e.target.value))}
            />
          </label>
        </div>
        {device !== 'desktop' && (free || node.children?.some((c) => resolveAt(c, device).free)) && (
          <button
            type="button"
            onClick={() => flowSubtree(node.id)}
            className="mt-2 text-[11px] text-accent hover:underline"
            title={$t('Lepaskan posisi bebas elemen ini dan turunannya di ukuran layar ini')}
          >
            {$t('⇣ Ikuti alur di')} {device === 'tablet' ? $t('Tablet & Mobile') : $t('Mobile')}
          </button>
        )}
        {locked && (
          <p className="mt-2 text-[11px] leading-4 text-muted">
            {$t('Elemen ini ditata oleh layout Flex/Grid induknya, jadi posisinya mengikuti induk.')}
          </p>
        )}
        {freezeParent && (
          <button
            type="button"
            onClick={() => runFreeze(freezeParent)}
            className="mt-2 block text-[11px] text-accent hover:underline"
            title={$t('Ubah induk menjadi block dan jadikan semua anaknya berposisi bebas, tampilan tetap sama')}
          >
            {$t('⇲ Lepas layout induk (semua anak jadi bebas)')}
          </button>
        )}
        {freezeSelf && (
          <button
            type="button"
            onClick={() => runFreeze(freezeSelf)}
            className="mt-2 block text-[11px] text-accent hover:underline"
            title={$t('Ubah elemen ini menjadi block dan jadikan semua anaknya berposisi bebas, tampilan tetap sama')}
          >
            {$t('⇲ Lepas layout elemen ini (anak jadi bebas)')}
          </button>
        )}
        {!free && !freezeSelf && !freezeParent && device !== 'desktop' && (locked || node.children?.length) && (
          <p className="mt-2 text-[11px] leading-4 text-muted">
            {$t('Melepas layout Flex/Grid hanya tersedia di tampilan Desktop.')}
          </p>
        )}
        {free && (free.ax !== 'left' || free.ay !== 'top') && (
          <p className="mt-2 text-[11px] leading-4 text-muted">
            {$t('X diukur dari')} {H_NAME[free.ax]}{$t(', Y dari')} {V_NAME[free.ay]}.{' '}
            <button type="button" className="text-accent hover:underline" onClick={() => reanchor(node.id, 'left', 'top')}>
              {$t('Ukur dari kiri atas')}
            </button>
          </p>
        )}
      </Group>

      <Group label={$t('Rotation')} reset={ov?.styles && 'rotate' in ov.styles ? () => resetOverride(node.id, 'style', 'rotate') : undefined}>
        <div className="grid grid-cols-2 gap-2">
          <label className={`${box} gap-2 pl-2.5`}>
            <span className="text-[14px] leading-none text-muted" aria-hidden>∠</span>
            <input
              type="number"
              aria-label={$t('Rotasi (derajat)')}
              className={numberCls}
              min={-360}
              max={360}
              value={angle}
              onChange={(e) => setAngle(Math.max(-360, Math.min(360, num(e.target.value))))}
            />
            <span className="pr-2 text-[13px] text-muted" aria-hidden>°</span>
          </label>
          <div className={box}>
            <IconButton label={$t('Putar 90°')} onClick={rotate90}><RotateCw size={16} /></IconButton>
            <IconButton label={$t('Balik horizontal')} active={flip.x} onClick={() => updateStyle(node.id, 'scale', scaleValue(!flip.x, flip.y))}><FlipHorizontal2 size={16} /></IconButton>
            <IconButton label={$t('Balik vertikal')} active={flip.y} onClick={() => updateStyle(node.id, 'scale', scaleValue(flip.x, !flip.y))}><FlipVertical2 size={16} /></IconButton>
          </div>
        </div>
      </Group>
    </Section>
  );
}