import { useEditor } from './store';
import { Section, Field, inputCls } from './ui';
import { DEFAULT_FILL, DEFAULT_STROKE, readPaint, writePaint } from './svgPaint';
import type { Dash, Join, Paint } from './svgPaint';
import type { Node } from './types';
import { $t } from '../i18n/index';

const isHex = (v: string) => /^#[0-9a-f]{6}$/i.test(v);

function PaintRow({
  label, value, fallback, onChange,
}: { label: string; value: string; fallback: string; onChange: (v: string) => void }) {
  const off = value === 'none';
  return (
    <Field label={label} wide>
      {off ? (
        <button
          type="button"
          className={`${inputCls} text-left text-muted hover:text-ink`}
          onClick={(e) => { e.preventDefault(); onChange(fallback); }}
        >
          {$t('+ Tambah')} {label.toLowerCase()}
        </button>
      ) : (
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={isHex(value) ? value : fallback}
            onChange={(e) => onChange(e.target.value)}
            className="h-8 w-9 shrink-0 cursor-pointer rounded border border-edge bg-app p-0.5"
          />
          <input
            className={inputCls}
            value={value}
            onChange={(e) => { if (e.target.value.trim()) onChange(e.target.value.trim()); }}
          />
          <button
            type="button"
            title={$t('Hapus {0}', label.toLowerCase())}
            onClick={(e) => { e.preventDefault(); onChange('none'); }}
            className="h-8 w-8 shrink-0 rounded-md border border-edge text-muted hover:text-ink"
          >
            −
          </button>
        </div>
      )}
    </Field>
  );
}

export default function PaintSection({ node }: { node: Node }) {
  const updateProps = useEditor((s) => s.updateProps);
  const markup = node.props?.svg ?? '';
  const p = readPaint(markup); 
  if (!p) return null;

  const set = (patch: Partial<Paint>) => updateProps(node.id, 'svg', writePaint(markup, patch));
  const hasStroke = p.stroke !== 'none';

  return (
    <Section title={$t('Isi & Garis')}>
      <PaintRow label={$t('Isi')} value={p.fill} fallback={DEFAULT_FILL} onChange={(v) => set({ fill: v })} />
      <PaintRow label={$t('Garis')} value={p.stroke} fallback={DEFAULT_STROKE} onChange={(v) => set({ stroke: v, ...(v !== 'none' && p.strokeWidth < 1 ? { strokeWidth: 2 } : {}) })} />
      {hasStroke && (
        <>
          <Field label={$t('Tebal garis')}>
            <input
              type="number"
              min={0}
              step={0.5}
              className={inputCls}
              value={p.strokeWidth}
              onChange={(e) => set({ strokeWidth: Number(e.target.value) || 0 })}
            />
          </Field>
          <Field label={$t('Gaya garis')}>
            <select className={inputCls} value={p.dash} onChange={(e) => set({ dash: e.target.value as Dash })}>
              <option value="solid">{$t('Solid')}</option>
              <option value="dashed">Putus-putus</option>
              <option value="dotted">Titik-titik</option>
            </select>
          </Field>
          <Field label={$t('Sudut')} wide>
            <select className={inputCls} value={p.join} onChange={(e) => set({ join: e.target.value as Join })}>
              <option value="miter">{$t('Lancip')}</option>
              <option value="round">{$t('Membulat')}</option>
              <option value="bevel">{$t('Terpotong')}</option>
            </select>
          </Field>
        </>
      )}
    </Section>
  );
}
