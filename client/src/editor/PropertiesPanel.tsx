import type { ReactNode } from 'react';
import { CopyPlus, ArrowUp, ArrowDown, Trash2, Eye, EyeOff, Unlink, Ungroup } from 'lucide-react';
import { useEditor, findNode, findParent } from './store';
import { canFreeNode, freezeBlockReason, freezeLayout } from './freeLayout';
import { selectionOf, lockedIds } from './selection';
import { useUi } from './uiStore';
import { resolveAt, overrideOf, BREAKPOINT_MAX } from './responsive';
import { Section, Field, IconBtn, inputCls } from './ui';
import { useState } from 'react';
import { FONTS, familyValue, loadFont } from './fonts';
import AddFontDialog from './AddFontDialog';
import PositionSection from './PositionSection';
import AlignBar from './AlignBar';
import PaintSection from './PaintSection';
import { $t } from '../i18n/index';

const isHex = (v: string) => /^#[0-9a-f]{6}$/i.test(v);
const BP_LABEL = { desktop: 'Desktop', tablet: 'Tablet', mobile: 'Mobile' } as const;

export default function PropertiesPanel() {
  const design = useEditor((s) => s.design);
  const selectedId = useEditor((s) => s.selectedId);
  const multiCount = useEditor((s) => selectionOf(s).length);
  const projectPages = useEditor((s) => s.pages);
  const locked = useEditor((s) => !!s.selectedId && lockedIds(s.design).has(s.selectedId));
  const toggleLock = useEditor((s) => s.toggleLock);
  const updateStyle = useEditor((s) => s.updateStyle);
  const updateProps = useEditor((s) => s.updateProps);
  const renameNode = useEditor((s) => s.renameNode);
  const removeNode = useEditor((s) => s.removeNode);
  const duplicateNode = useEditor((s) => s.duplicateNode);
  const shiftNode = useEditor((s) => s.shiftNode);
  const toggleHidden = useEditor((s) => s.toggleHidden);
  const resetOverride = useEditor((s) => s.resetOverride);
  const device = useUi((s) => s.device);
  const customFonts = useEditor((s) => s.fonts);
  const [fontDialog, setFontDialog] = useState(false);

  if (!selectedId) {
    return (
      <p className="p-4 text-sm leading-6 text-muted">
        {$t('Pilih elemen di canvas atau di panel layer untuk mengedit propertinya.')}
      </p>
    );
  }
  const node = findNode(design, selectedId);
  if (!node) return null;
  const isRoot = node.id === design.id;
  const r = resolveAt(node, device);

  // Tombol "Lepas layout" selalu tampil; nonaktif dengan alasan bila tidak bisa dijalankan
  const parentId = findParent(design, node.id)?.parent.id;
  const flowLocked = !r.free && !canFreeNode(node.id);
  const selfReason = freezeBlockReason(node.id);
  const parentReason = !parentId
    ? $t('Elemen ini tidak punya induk')
    : !flowLocked
      ? $t('Elemen ini sudah bisa digeser bebas')
      : freezeBlockReason(parentId);
  const runFreeze = (id: string) => {
    const n = freezeLayout(id);
    if (n) useUi.getState().notify($t('{0} elemen kini berposisi bebas. Ctrl+Z untuk membatalkan.', n));
  };
  const ov = overrideOf(node, device);

  const val = (key: string) => r.styles[key] ?? '';
  const isOv = (key: string) => !!ov?.styles && key in ov.styles;

  const F = (label: string, key: string, content: ReactNode, wide?: boolean) => (
    <Field
      label={label}
      wide={wide}
      overridden={isOv(key)}
      onReset={() => resetOverride(node.id, 'style', key)}
    >
      {content}
    </Field>
  );

  const text = (key: string, placeholder?: string): ReactNode => (
    <input
      className={inputCls}
      value={val(key)}
      placeholder={placeholder}
      onChange={(e) => updateStyle(node.id, key, e.target.value)}
    />
  );

  const choice = (key: string, options: string[]): ReactNode => (
    <select
      className={inputCls}
      value={val(key)}
      onChange={(e) => updateStyle(node.id, key, e.target.value)}
    >
      <option value="">{$t('(Default)')}</option>
      {options.map((o) => (
        <option key={o} value={o}>{o}</option>
      ))}
    </select>
  );

  const color = (key: string, fallback: string): ReactNode => (
    <div className="flex items-center gap-2">
      <input
        type="color"
        value={isHex(val(key)) ? val(key) : fallback}
        onChange={(e) => updateStyle(node.id, key, e.target.value)}
        className="h-8 w-9 shrink-0 cursor-pointer rounded border border-edge bg-app p-0.5"
      />
      <input
        className={inputCls}
        value={val(key)}
        placeholder={fallback}
        onChange={(e) => updateStyle(node.id, key, e.target.value)}
      />
    </div>
  );

  const families = [...new Set(customFonts.map((f) => f.family))];
  const fontPicker = (): ReactNode => (
    <div className="flex flex-col gap-1">
      <select
        className={inputCls}
        value={val('fontFamily')}
        onChange={(e) => {
          loadFont(e.target.value);
          updateStyle(node.id, 'fontFamily', e.target.value);
        }}
      >
        <option value="">{$t('(Default)')}</option>
        {families.length > 0 && (
          <optgroup label={$t('Font Anda')}>
            {families.map((fam) => (
              <option key={fam} value={familyValue({ family: fam })}>{fam}</option>
            ))}
          </optgroup>
        )}
        <optgroup label={$t('Font bawaan Layzen')}>
          {FONTS.map((f) => <option key={f.name} value={f.value}>{f.name}</option>)}
        </optgroup>
      </select>
      <button type="button" className="text-left text-[12px] text-brand-500 hover:underline" onClick={() => setFontDialog(true)}>
        {$t('+ Tambah font')}
      </button>
    </div>
  );

  const sizeStepper = (): ReactNode => {
    const n = parseInt(val('fontSize')) || 16;
    const set = (v: number) => updateStyle(node.id, 'fontSize', `${Math.max(1, v)}px`);
    return (
      <div className="flex gap-1">
        <button type="button" className="h-8 w-8 shrink-0 rounded-md border border-edge text-muted hover:text-ink" onClick={() => set(n - 1)}>−</button>
        <input className={inputCls} value={val('fontSize')} placeholder="16px"
              onChange={(e) => updateStyle(node.id, 'fontSize', e.target.value)} />
        <button type="button" className="h-8 w-8 shrink-0 rounded-md border border-edge text-muted hover:text-ink" onClick={() => set(n + 1)}>+</button>
      </div>
    );
  };

  const hasText = node.type !== 'container' && node.type !== 'image' && node.type !== 'svg';
  const isBox = node.type === 'container' || node.type === 'navbar';

  return (
    <div>
      {multiCount > 1 && (
        <div className="border-b border-edge bg-accent/10 px-3 py-2 text-[12px] leading-4 text-ink">
          {multiCount} {$t('elemen dipilih. Perubahan gaya (warna, ukuran, font, jarak, dll.) berlaku untuk semuanya; nilai yang tampil milik elemen yang terakhir dipilih.')}
        </div>
      )}
      {locked && (
        <div className="flex items-center gap-2 border-b border-edge bg-amber-500/10 px-3 py-2 text-[12px] leading-4 text-ink">
          <span className="flex-1">
            {node.locked ? $t('Elemen terkunci. Buka kunci untuk mengedit.') : $t('Terkunci karena induknya terkunci.')}
          </span>
          {node.locked && (
            <button
              type="button"
              onClick={() => toggleLock(node.id)}
              className="shrink-0 rounded-md border border-edge px-2 py-1 text-[12px] hover:bg-raised"
            >
              {$t('Buka kunci')}
            </button>
          )}
        </div>
      )}
      {/* Elemen terkunci: seluruh kolom di bawah dinonaktifkan */}
      <fieldset disabled={locked} className="m-0 min-w-0 border-0 p-0">
      {!isRoot && <AlignBar />}
      <div className="border-b border-edge px-3 py-3">
        <div className="mb-2 text-[11px] uppercase tracking-wider text-muted">{node.type}</div>
        <input
          className={inputCls}
          value={node.name ?? ''}
          placeholder={$t('Nama layer')}
          onChange={(e) => renameNode(node.id, e.target.value)}
        />
        <div className="mt-3 flex gap-1">
          <IconBtn title={$t('Duplikat (Ctrl+D)')} disabled={isRoot} onClick={() => duplicateNode(node.id)}>
            <CopyPlus size={16} />
          </IconBtn>
          <IconBtn title={$t('Naikkan urutan (Alt+↑)')} disabled={isRoot} onClick={() => shiftNode(node.id, -1)}>
            <ArrowUp size={16} />
          </IconBtn>
          <IconBtn title={$t('Turunkan urutan (Alt+↓)')} disabled={isRoot} onClick={() => shiftNode(node.id, 1)}>
            <ArrowDown size={16} />
          </IconBtn>
          <IconBtn
            title={r.hidden ? $t('Tampilkan di {0}', BP_LABEL[device]) : $t('Sembunyikan di {0}', BP_LABEL[device])}
            disabled={isRoot}
            active={r.hidden}
            onClick={() => toggleHidden(node.id)}
          >
            {r.hidden ? <EyeOff size={16} /> : <Eye size={16} />}
          </IconBtn>
          <span className="inline-flex" title={parentReason ?? undefined}>
            <IconBtn
              title={parentReason ?? $t('Lepas layout induk (semua anak jadi bebas)')}
              disabled={!!parentReason}
              onClick={() => parentId && runFreeze(parentId)}
            >
              <Unlink size={16} />
            </IconBtn>
          </span>
          <span className="inline-flex" title={selfReason ?? undefined}>
            <IconBtn
              title={selfReason ?? $t('Lepas layout elemen ini (anak jadi bebas)')}
              disabled={!!selfReason}
              onClick={() => runFreeze(node.id)}
            >
              <Ungroup size={16} />
            </IconBtn>
          </span>
          <div className="flex-1" />
          <IconBtn title={$t('Hapus (Delete)')} disabled={isRoot} onClick={() => removeNode(node.id)}>
            <Trash2 size={16} />
          </IconBtn>
        </div>
      </div>

      {device !== 'desktop' && (
        <div className="border-b border-edge bg-accent/10 px-3 py-2 text-[11px] leading-4 text-ink">
          {$t('Mengedit tampilan')} <b>{BP_LABEL[device]}</b> {$t('(layar ≤')} {BREAKPOINT_MAX[device]} {$t('px). Perubahan berlaku di ukuran ini')}{device === 'tablet' ? $t(' dan Mobile') : ''}{$t(', tidak mengubah Desktop. Kolom berwarna ungu berbeda dari ukuran di atasnya; klik ↺ untuk mengembalikannya.')}
          {ov && (
            <button
              onClick={() => resetOverride(node.id, 'all')}
              className="mt-1 block text-accent hover:underline"
            >
              {$t('↺ Reset semua perubahan elemen ini di')} {BP_LABEL[device]}
            </button>
          )}
        </div>
      )}

      {(hasText || node.type === 'image' || node.tag === 'a') && (
        <Section title={$t('Konten')}>
          {hasText && (
            <Field label={$t('Teks')} wide>
              <input
                className={inputCls}
                value={node.props?.text ?? ''}
                onChange={(e) => updateProps(node.id, 'text', e.target.value)}
              />
            </Field>
          )}
          {node.tag === 'a' && (
            <Field label={$t('Tautan (href)')} wide>
              <input
                className={inputCls}
                value={node.props?.href ?? ''}
                placeholder={projectPages.length > 1 ? $t('https://... atau kontak.html') : 'https://...'}
                list="layzen-page-links"
                onChange={(e) => updateProps(node.id, 'href', e.target.value)}
              />
              {/* Saran tautan ke halaman lain di proyek ini (nama berkas hasil ekspor) */}
              <datalist id="layzen-page-links">
                {projectPages.map((p) => (
                  <option key={p.id} value={`${p.slug}.html`} label={p.name} />
                ))}
              </datalist>
            </Field>
          )}
          {node.type === 'image' && (
            <>
              <Field label={$t('Sumber gambar (URL)')} wide>
                <input
                  className={inputCls}
                  value={node.props?.src ?? ''}
                  onChange={(e) => updateProps(node.id, 'src', e.target.value)}
                />
              </Field>
              <Field label={$t('Teks alternatif')} wide>
                <input
                  className={inputCls}
                  value={node.props?.alt ?? ''}
                  onChange={(e) => updateProps(node.id, 'alt', e.target.value)}
                />
              </Field>
            </>
          )}
        </Section>
      )}

      {!isRoot && <PositionSection node={node} />}

      {node.type === 'svg' && <PaintSection node={node} />}

      <Section title={$t('Layout')}>
        {F('Lebar', 'width', text('width', 'mis. 320px'))}
        {F('Tinggi', 'height', text('height', 'auto'))}
        {isBox && (
          <>
            {F('Display', 'display', choice('display', ['block', 'flex', 'grid']))}
            {F('Arah', 'flexDirection', choice('flexDirection', ['row', 'column']))}
            {F('Gap', 'gap', text('gap', 'mis. 16px'))}
            {F('Rata', 'alignItems', choice('alignItems', ['flex-start', 'center', 'flex-end', 'stretch']))}
            {F('Wrap', 'flexWrap', choice('flexWrap', ['nowrap', 'wrap']))}
            {F('Kolom grid', 'gridTemplateColumns', text('gridTemplateColumns', 'mis. repeat(3, 1fr)'))}
          </>
        )}
      </Section>

      <Section title={$t('Spasi')}>
        {F('Padding', 'padding', text('padding', 'mis. 12px 24px'))}
        {F('Margin', 'margin', text('margin', 'mis. 0 auto'))}
      </Section>

    {(hasText || isBox) && (
      <Section title={$t('Tipografi')}>
        {F('Font', 'fontFamily', fontPicker(), true)}
        {F('Ukuran', 'fontSize', sizeStepper())}
        {F('Bobot', 'fontWeight', choice('fontWeight', ['400', '500', '600', '700', '800']))}
        {F('Gaya', 'fontStyle', choice('fontStyle', ['normal', 'italic']))}
        {F('Tinggi baris', 'lineHeight', text('lineHeight', 'mis. 1.5'))}
        {F('Jarak huruf', 'letterSpacing', text('letterSpacing', 'mis. -0.5px'))}
        {F($t('Rata teks'), 'textAlign', choice('textAlign', ['left', 'center', 'right', 'justify']))}
        {F('Huruf', 'textTransform', choice('textTransform', ['none', 'uppercase', 'lowercase', 'capitalize']))}
        {F('Dekorasi', 'textDecoration', choice('textDecoration', ['none', 'underline', 'line-through']))}
      </Section>
    )}

      <Section title={$t('Warna')}>
        {F('Teks', 'color', color('color', '#000000'), true)}
        {F('Latar', 'backgroundColor', color('backgroundColor', '#ffffff'), true)}
      </Section>

      <Section title={$t('Tampilan')}>
        {F('Opacity', 'opacity', text('opacity', '0 sampai 1'))}
        {F('Border radius', 'borderRadius', text('borderRadius', 'mis. 8px'))}
      </Section>

      </fieldset>

    {fontDialog && (
      <AddFontDialog
        onClose={() => setFontDialog(false)}
        onPicked={(v) => updateStyle(node.id, 'fontFamily', v)}
      />
    )}
    </div>
  );
}