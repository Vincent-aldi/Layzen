import { Undo2, Redo2, Monitor, Tablet, Smartphone, Minus, Plus, Magnet, Maximize, Sparkles, PenTool, Save, Check, Loader2, TriangleAlert } from 'lucide-react';
import { useEditor } from './store';
import { useUi, DEVICE_WIDTH } from './uiStore';
import type { Device } from './uiStore';
import { IconBtn } from './ui';
import { $t, LOCALE } from '../i18n/index';

const DEVICES: { key: Device; icon: typeof Monitor; label: string }[] = [
  { key: 'desktop', icon: Monitor, label: $t('Desktop') },
  { key: 'tablet', icon: Tablet, label: $t('Tablet (≤ 1024 px)') },
  { key: 'mobile', icon: Smartphone, label: $t('Mobile (≤ 640 px)') },
];

export type SaveState = 'saved' | 'dirty' | 'saving' | 'error';

export interface SaveControl {
  state: SaveState;
  savedAt: Date | null;
  onSave: () => void;
}

const jam = (d: Date) => d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });

function SaveButton({ state, savedAt, onSave }: SaveControl) {
  const base = 'flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-medium transition';
  const title =
    state === 'saved'
      ? savedAt ? $t('Semua perubahan tersimpan (pukul {0})', jam(savedAt)) : $t('Semua perubahan sudah tersimpan')
      : state === 'error'
        ? $t('Gagal menyimpan. Klik untuk mencoba lagi (Ctrl+S)')
        : $t('Simpan (Ctrl+S)');

  return (
    <button
      type="button"
      onClick={onSave}
      disabled={state === 'saved' || state === 'saving'}
      title={title}
      aria-live="polite"
      className={`${base} ${
        state === 'dirty'
          ? 'bg-accent text-white hover:bg-[#6d4df2]'
          : state === 'error'
            ? 'border border-red-400/60 bg-red-500/10 text-red-300 hover:bg-red-500/20'
            : 'text-muted disabled:cursor-default'
      }`}
    >
      {state === 'saving' ? (
        <><Loader2 size={14} className="animate-spin" /> {$t('Menyimpan...')}</>
      ) : state === 'saved' ? (
        <><Check size={14} className="text-emerald-400" /> {$t('Tersimpan')}</>
      ) : state === 'error' ? (
        <><TriangleAlert size={14} /> {$t('Simpan ulang')}</>
      ) : (
        <><Save size={14} /> {$t('Simpan')}</>
      )}
    </button>
  );
}

export default function CanvasToolbar({ save }: { save: SaveControl }) {
  const undo = useEditor((s) => s.undo);
  const redo = useEditor((s) => s.redo);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const { device, setDevice, zoom, setZoom, fitZoom, snap, setSnap, tool, setTool } = useUi();
  const applyAutoResponsive = useEditor((s) => s.applyAutoResponsive);

  return (
    <div className="chrome relative flex h-12 shrink-0 items-center justify-center gap-5 border-b border-edge bg-panel text-ink">
      <div className="flex gap-1">
        <IconBtn onClick={undo} disabled={!canUndo} title={$t('Undo (Ctrl+Z)')}>
          <Undo2 size={16} />
        </IconBtn>
        <IconBtn onClick={redo} disabled={!canRedo} title={$t('Redo (Ctrl+Shift+Z)')}>
          <Redo2 size={16} />
        </IconBtn>
      </div>

      <div className="flex gap-1 rounded-lg bg-app p-0.5">
        {DEVICES.map(({ key, icon: Icon, label }) => (
          <IconBtn key={key} active={device === key} onClick={() => setDevice(key)} title={label}>
            <Icon size={16} />
          </IconBtn>
        ))}
      </div>

      <span className="text-xs text-muted">{DEVICE_WIDTH[device]} px</span>

      <div className="flex items-center gap-1 text-xs">
        <IconBtn onClick={() => setZoom(zoom - 10)} title={$t('Perkecil')}>
          <Minus size={14} />
        </IconBtn>
        <span className="w-10 text-center">{zoom}%</span>
        <IconBtn onClick={() => setZoom(zoom + 10)} title={$t('Perbesar')}>
          <Plus size={14} />
        </IconBtn>
        <IconBtn onClick={fitZoom} title={$t('Pas-kan ke lebar layar kerja')}>
          <Maximize size={14} />
        </IconBtn>
      </div>

      <IconBtn
        active={tool === 'pen'}
        onClick={() => setTool(tool === 'pen' ? 'select' : 'pen')}
        title={$t('Pen tool: gambar bentuk bebas (klik = titik, seret = kurva, Enter = selesai)')}
      >
        <PenTool size={16} />
      </IconBtn>

      <IconBtn
        onClick={applyAutoResponsive}
        title="Auto-responsif: isi aturan Tablet/Mobile (grid, font, padding, posisi bebas). Pengaturan manual tidak ditimpa. Bisa di-undo."
      >
        <Sparkles size={16} />
      </IconBtn>

      <IconBtn
        active={snap}
        onClick={() => setSnap(!snap)}
        title={$t('Snap dan garis bantu (tahan Ctrl untuk menonaktifkan sementara)')}
      >
        <Magnet size={16} />
      </IconBtn>

      <div className="absolute right-3 top-1/2 -translate-y-1/2">
        <SaveButton {...save} />
      </div>
    </div>
  );
}
