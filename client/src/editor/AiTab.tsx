// client/src/editor/AiTab.tsx
import { useCallback, useEffect, useState } from 'react';
import { Sparkles, Loader2, LayoutTemplate } from 'lucide-react';
import { api } from '../api';
import { useEditor, findNode } from './store';
import { useUi } from './uiStore';
import { autoResponsive } from './autoResponsive';
import type { Node } from './types';
import type { Usage } from '../aiApi';
import { $t, LOCALE } from '../i18n/index';

const IDEAS = [
  $t('Hero section dengan judul besar, deskripsi, dan dua tombol'),
  $t('Navbar dengan logo di kiri dan 4 menu di kanan'),
  $t('Tiga kartu fitur dengan ikon, judul, dan deskripsi'),
  $t('Footer gelap dengan 3 kolom tautan'),
];

const swap = (n: Node, id: string, repl: Node): Node =>
  n.id === id ? repl : { ...n, children: n.children?.map((c) => swap(c, id, repl)) };

function UsageMeter({ usage }: { usage: Usage }) {
  const pct = usage.limit > 0 ? Math.max(0, Math.min(100, (usage.remaining / usage.limit) * 100)) : 0;
  const low = usage.remaining <= 2;
  const reset = new Date(usage.resetAt).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="rounded-lg border border-edge bg-raised p-2.5">
      <div className="mb-1.5 flex items-baseline justify-between text-[11px]">
        <span className={usage.remaining === 0 ? 'font-medium text-red-400' : 'font-medium text-ink'}>
          {$t('Sisa')} {usage.remaining} dari {usage.limit} {$t('hari ini')}
        </span>
        <span className="text-muted">{$t('Reset')} {reset}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-edge">
        <div
          className={`h-full rounded-full transition-all ${usage.remaining === 0 ? 'bg-red-400' : low ? 'bg-amber-400' : 'bg-accent'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {usage.remaining === 0 && (
        <p className="mt-1.5 text-[11px] text-muted">{$t('Jatah habis. Kembali lagi setelah waktu reset.')}</p>
      )}
    </div>
  );
}

export default function AiTab() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const selectedId = useEditor((s) => s.selectedId);
  const selected = useEditor((s) => (s.selectedId ? findNode(s.design, s.selectedId) : null));
  const canEdit = !!selected && selectedId !== 'root';
  const exhausted = !!usage && usage.remaining <= 0;

  const loadStatus = useCallback(() => {
    api<{ enabled: boolean; usage: Usage }>('/ai/status')
      .then((r) => {
        setEnabled(r.enabled);
        setUsage(r.usage);
      })
      .catch(() => setEnabled(false));
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  // Lebar (px) elemen tujuan, supaya AI tahu ruang yang tersedia
  const widthOf = (id?: string | null) => {
    const el = id ? document.querySelector<HTMLElement>(`[data-node-id="${id}"]`) : null;
    return el ? Math.round(el.offsetWidth) : undefined;
  };

  async function run(mode: 'add' | 'edit') {
    setBusy(true);
    setError('');
    try {
      const ed0 = useEditor.getState();
      const isBoxSel = !!selected && (selected.type === 'container' || selected.type === 'navbar');
      const targetId = mode === 'edit' ? selectedId : isBoxSel ? selectedId : ed0.design.id;
      const res = await api<{ node: Node; usage: Usage }>('/ai/generate', {
        method: 'POST',
        body: {
          prompt,
          viewport: useUi.getState().device,
          parentWidth: widthOf(targetId),
          ...(mode === 'edit' && selected ? { context: selected } : {}),
        },
      });
      const ed = useEditor.getState();
      const node = autoResponsive(res.node);
      if (mode === 'edit' && selectedId) ed.setDesign(swap(ed.design, selectedId, node));
      else ed.addNode(node);
      setUsage(res.usage);
      setPrompt('');
    } catch (e) {
      setError(e instanceof Error ? e.message : $t('Gagal menghubungi AI'));
      loadStatus();
    } finally {
      setBusy(false);
    }
  }

  // Satu halaman utuh, sama seperti "Mulai dari ide" di dashboard
  async function runPage() {
    const root = useEditor.getState().design;
    if (
      (root.children?.length ?? 0) > 0 &&
      !window.confirm($t('Halaman sudah berisi elemen. Ganti seluruh isi halaman dengan hasil AI? Kamu bisa membatalkan dengan Ctrl+Z.'))
    ) {
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await api<{ title: string; node: Node; usage: Usage }>('/ai/page', { method: 'POST', body: { prompt } });
      const node = autoResponsive(res.node);
      const ed = useEditor.getState();
      ed.setDesign({
        ...ed.design,
        styles: { ...ed.design.styles, ...node.styles },
        ...(node.responsive ? { responsive: node.responsive } : {}),
        children: node.children,
      });
      setUsage(res.usage);
      setPrompt('');
    } catch (e) {
      setError(e instanceof Error ? e.message : $t('Gagal menghubungi AI'));
      loadStatus();
    } finally {
      setBusy(false);
    }
  }

  if (enabled === false) {
    return <p className="p-4 text-xs text-muted">{$t('Fitur AI belum aktif atau gagal dimuat. Hubungi administrator.')}</p>;
  }

  const blocked = busy || exhausted || prompt.trim().length < 3;

  return (
    <div className="space-y-3 p-3">
      <div className="flex items-center gap-2 text-[13px] font-medium text-ink">
        <Sparkles size={16} className="text-accent" /> {$t('Asisten Desain AI')}
      </div>

      {usage && <UsageMeter usage={usage} />}

      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        maxLength={1000}
        rows={5}
        placeholder={$t('Contoh: hero section untuk toko kopi dengan latar gelap…')}
        className="w-full rounded-lg border border-edge bg-raised p-2 text-xs text-ink outline-none focus:border-accent"
      />

      <div className="flex gap-2">
        <button
          disabled={blocked}
          onClick={() => run('add')}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
        >
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} {$t('Buat')}
        </button>
        <button
          disabled={blocked || !canEdit}
          onClick={() => run('edit')}
          title={canEdit ? $t('Ubah elemen terpilih') : $t('Pilih elemen di kanvas dulu')}
          className="flex-1 rounded-lg border border-edge px-3 py-2 text-xs font-medium text-ink disabled:opacity-40"
        >
          {$t('Ubah terpilih')}
        </button>
      </div>

      <button
        disabled={blocked}
        onClick={runPage}
        title={$t('Buat satu halaman website utuh (navbar sampai footer), seperti “Mulai dari ide” di dashboard')}
        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-accent/60 px-3 py-2 text-xs font-medium text-ink hover:bg-accent/10 disabled:opacity-40"
      >
        <LayoutTemplate size={14} /> {$t('Buat halaman penuh')}
      </button>

      {error && <p className="text-xs text-red-400">{error}</p>}

      <div className="space-y-1.5">
        <div className="text-[11px] text-muted">{$t('Ide cepat')}</div>
        {IDEAS.map((t) => (
          <button key={t} onClick={() => setPrompt(t)} className="block w-full rounded-md border border-edge px-2 py-1.5 text-left text-[11px] text-muted hover:border-accent hover:text-ink">
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}