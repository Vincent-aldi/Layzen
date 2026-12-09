import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useEditor } from './store';
import { inputCls } from './ui';
import {
  isSafeFamily, probeGoogle, familyValue, fontFormat, familyFromFileName,
  listFonts, uploadFont, type CustomFont, type LibFont,
} from './fonts';
import { $t } from '../i18n/index';

type Tab = 'google' | 'library' | 'upload';
const TAB_LABEL: Record<Tab, string> = { google: 'Google Fonts', library: 'Pustaka', upload: 'Unggah' };

export default function AddFontDialog({ onClose, onPicked }: { onClose: () => void; onPicked: (value: string) => void }) {
  const addFont = useEditor((s) => s.addFont);
  const [tab, setTab] = useState<Tab>('google');
  const [name, setName] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [lib, setLib] = useState<LibFont[]>([]);
  const [picked, setPicked] = useState<LibFont | null>(null);
  const [weight, setWeight] = useState('100 900');
  const [licensed, setLicensed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (tab !== 'library') return;
    listFonts().then(setLib).catch(() => setErr($t('Gagal memuat pustaka font')));
  }, [tab]);

  const submit = async () => {
    const family = name.trim();
    if (!isSafeFamily(family)) return setErr($t('Nama font hanya boleh huruf, angka, spasi, dan tanda -'));
    setBusy(true);
    setErr('');
    try {
      let font: CustomFont;
      if (tab === 'google') {
        const w = await probeGoogle(family);
        if (w === null) throw new Error($t('Font "{0}" tidak ditemukan di Google Fonts', family));
        font = { id: 'g-' + family.toLowerCase().replace(/ /g, '-'), family, source: 'google', weight: w };
      } else if (tab === 'library') {
        if (!picked) throw new Error($t('Pilih font dari daftar'));
        font = { id: 'u-' + picked.id.slice(0, 8), family, source: 'upload', assetId: picked.id, format: fontFormat(picked.name, picked.mime), weight };
      } else {
        if (!file) throw new Error($t('Pilih berkas font terlebih dahulu'));
        if (!licensed) throw new Error($t('Centang pernyataan lisensi font'));
        const up = await uploadFont(file);
        font = { id: 'u-' + up.id.slice(0, 8), family, source: 'upload', assetId: up.id, format: fontFormat(file.name, up.mime), weight };
      }
      addFont(font);
      onPicked(familyValue(font));
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const weightSelect = (
    <select className={inputCls} value={weight} onChange={(e) => setWeight(e.target.value)}>
      <option value="100 900">{$t('Variable (semua bobot)')}</option>
      <option value="400">{$t('Reguler (400)')}</option>
      <option value="500">{$t('Medium (500)')}</option>
      <option value="700">{$t('Bold (700)')}</option>
    </select>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="w-95 rounded-xl border border-edge bg-app p-4 text-ink" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold">{$t('Tambah font')}</h3>
          <button onClick={onClose} aria-label={$t('Tutup')}><X size={16} /></button>
        </div>

        <div className="mb-3 flex gap-3 text-[13px]">
          {(Object.keys(TAB_LABEL) as Tab[]).map((t) => (
            <button key={t} onClick={() => { setTab(t); setErr(''); }}
              className={tab === t ? 'font-semibold text-brand-500' : 'text-muted'}>
              {TAB_LABEL[t]}
            </button>
          ))}
        </div>

        {tab === 'library' && (
          <ul className="mb-2 max-h-40 overflow-auto rounded-md border border-edge text-[13px]">
            {lib.length === 0 && <li className="p-3 text-muted">{$t('Belum ada font di pustaka.')}</li>}
            {lib.map((f) => (
              <li key={f.id}>
                <button
                  className={`flex w-full justify-between px-3 py-2 text-left hover:bg-raised ${picked?.id === f.id ? 'bg-raised' : ''}`}
                  onClick={() => { setPicked(f); setName(familyFromFileName(f.name)); }}
                >
                  <span className="truncate">{f.name}</span>
                  {f.mine && <span className="ml-2 shrink-0 text-muted">{$t('milik saya')}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}

        <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)}
          placeholder={tab === 'google' ? $t('Nama font, mis. Lobster') : $t('Nama font di editor')} />

        {tab !== 'google' && <div className="mt-2">{weightSelect}</div>}

        {tab === 'upload' && (
          <div className="mt-2 flex flex-col gap-2 text-[12px]">
            <input type="file" accept=".woff2,.woff,.ttf,.otf" onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              if (f && !name) setName(familyFromFileName(f.name));
            }} />
            <p className="text-muted">{$t('Disarankan .woff2, maksimal 2 MB. Untuk font statis, unggah satu berkas per bobot dengan nama font yang sama.')}</p>
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={licensed} onChange={(e) => setLicensed(e.target.checked)} />
              <span>{$t('Saya memiliki lisensi untuk menggunakan font ini di website saya.')}</span>
            </label>
          </div>
        )}

        {err && <p className="mt-2 text-[12px] text-danger">{err}</p>}

        <button disabled={busy || !name.trim()} onClick={submit}
          className="mt-3 h-9 w-full rounded-lg bg-brand-500 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50">
          {busy ? $t('Memproses…') : $t('Tambah dan pakai')}
        </button>
      </div>
    </div>
  );
}