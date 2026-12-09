import { useState } from 'react';
import {
  Building2, Clock, Database, Globe, LayoutPanelTop, Link as LinkIcon, Check, Undo2, ShieldCheck, SlidersHorizontal, Plug, Archive, Tag,
} from 'lucide-react';
import { formatBytes } from './format';
import { adm } from './adminApi';
import { useAdm } from './adminHooks';
import { useAdminUi } from './adminStore';
import { usePlatform } from '../platformStore';
import { BTN_LIGHT, BTN_PRIMARY, FOCUS, INPUT, MUTED, TEXT } from './adminStyles';
import { Card, ErrorBox, Field, IconBox, PageTitle, Skeleton } from './ui';
import { Row } from './settingsParts';
import SettingsSecurity from './SettingsSecurity';
import SettingsIntegrations from './SettingsIntegrations';
import SettingsBackup from './SettingsBackup';
import type { Settings, SettingsResponse } from './types';
import { $t } from '../i18n/index';

const TABS = [
  { id: 'umum', label: $t('Umum'), icon: SlidersHorizontal },
  { id: 'keamanan', label: $t('Keamanan & Akses'), icon: ShieldCheck },
  { id: 'integrasi', label: $t('Integrasi & Layanan'), icon: Plug },
  { id: 'cadangan', label: $t('Pencadangan'), icon: Archive },
] as const;

const TZ_LABEL: Record<string, string> = {
  'Asia/Jakarta': '(GMT+07:00) Waktu Indonesia Barat (WIB)',
  'Asia/Makassar': '(GMT+08:00) Waktu Indonesia Tengah (WITA)',
  'Asia/Jayapura': '(GMT+09:00) Waktu Indonesia Timur (WIT)',
};

export default function SettingsView() {
  const notify = useAdminUi((s) => s.notify);
  const { data, error, reload, mutate } = useAdm<SettingsResponse>('/settings');
  const [edits, setEdits] = useState<Partial<Settings>>({});
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('umum');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Skeleton className="h-96" />;

  const draft: Settings = { ...data.settings, ...edits };
  const changed = (Object.keys(edits) as (keyof Settings)[]).filter((k) => edits[k] !== data.settings[k]);
  const dirty = changed.length > 0;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => { setFormError(''); setEdits((e) => ({ ...e, [k]: v })); };
  const pending = (k: string) => !data.enforced.includes(k);

  const save = async () => {
    setBusy(true);
    setFormError('');
    try {
      const body = Object.fromEntries(changed.map((k) => [k, edits[k]]));
      const r = await adm<{ settings: Settings }>('/settings', { method: 'PUT', body });
      mutate((d) => ({ ...d, settings: r.settings }));
      void usePlatform.getState().load(); // nama platform, zona waktu, dll. langsung berlaku di konsol ini
      setEdits({});
      notify($t('Pengaturan disimpan'));
    } catch (e) {
      setFormError(e instanceof Error ? e.message : $t('Gagal menyimpan'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle title={$t('Pengaturan Sistem')} desc={$t('Kelola konfigurasi umum, preferensi visual builder, dan keamanan dasar platform Layzen.')}>
        <button onClick={() => { setEdits({}); setFormError(''); }} disabled={!dirty || busy} className={`${BTN_LIGHT} bg-[#e4e8f7]`}><Undo2 size={15} /> {$t('Batal / Reset')}</button>
        <button onClick={save} disabled={!dirty || busy} className={BTN_PRIMARY}><Check size={16} /> {busy ? $t('Menyimpan...') : $t('Simpan Perubahan')}</button>
      </PageTitle>

      {formError && <div className="mb-4"><ErrorBox message={formError} /></div>}

      <div role="tablist" className="mb-6 inline-flex flex-wrap gap-1 rounded-xl bg-[#e8ecf8] p-1">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-medium transition ${FOCUS} ${tab === t.id ? 'bg-white text-[#4f46e5] shadow-sm' : 'text-[#3b4660] hover:text-[#0f1a36]'}`}>
            <t.icon size={15} /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'keamanan' && <SettingsSecurity draft={draft} set={set} />}
      {tab === 'integrasi' && <SettingsIntegrations draft={draft} set={set} dbBytes={data.dbBytes} />}
      {tab === 'cadangan' && <SettingsBackup draft={draft} set={set} dbBytes={data.dbBytes} />}

      {tab === 'umum' && (
        <div className="grid gap-6">
          <Card className="p-6">
            <div className="mb-5 flex items-start gap-3"><IconBox icon={Building2} size="lg" />
              <div><h2 className={`text-lg font-bold ${TEXT}`}>{$t('Identitas Platform')}</h2><p className={`text-[13px] ${MUTED}`}>{$t('Detail branding dan domain instansi ruang kerja aktif.')}</p></div></div>
            <div className="grid gap-x-6 sm:grid-cols-2">
              <Field label={$t('Nama Platform')} hint={$t('Tampil sebagai judul tab browser dan di email.')}><span className="relative block"><Tag size={15} className="absolute left-3 top-3 text-[#6b7590]" />
                <input value={draft.platformName} maxLength={80} onChange={(e) => set('platformName', e.target.value)} className={`${INPUT} pl-9`} /></span></Field>
              <Field label={$t('URL Workspace')} hint={$t('Dipakai sebagai alamat dasar di tautan atur ulang kata sandi.')}><span className="relative block"><LinkIcon size={15} className="absolute left-3 top-3 text-[#6b7590]" />
                <input value={draft.workspaceUrl} maxLength={200} placeholder="https://studio.layzen.id" onChange={(e) => set('workspaceUrl', e.target.value)} className={`${INPUT} pl-9`} /></span></Field>
              <Field label={$t('Bahasa Bawaan')} hint={$t('Bahasa awal untuk pengunjung yang belum memilih bahasa. Pengguna bisa menggantinya sendiri.')}><span className="relative block"><Globe size={15} className="absolute left-3 top-3 text-[#6b7590]" />
                <select value={draft.language} onChange={(e) => set('language', e.target.value as Settings['language'])} className={`${INPUT} pl-9`}>
                  <option value="id">{$t('Bahasa Indonesia (ID)')}</option><option value="en">{$t('English (EN)')}</option></select></span></Field>
              <Field label={$t('Zona Waktu')} hint={$t('Menentukan tampilan tanggal dan jam di konsol admin.')}><span className="relative block"><Clock size={15} className="absolute left-3 top-3 text-[#6b7590]" />
                <select value={draft.timezone} onChange={(e) => set('timezone', e.target.value)} className={`${INPUT} pl-9`}>
                  {data.timezones.map((z) => <option key={z} value={z}>{TZ_LABEL[z] ?? z}</option>)}</select></span></Field>
            </div>
          </Card>

          <Card className="p-6">
            <div className="mb-5 flex items-start gap-3"><IconBox icon={LayoutPanelTop} size="lg" />
              <div><h2 className={`text-lg font-bold ${TEXT}`}>{$t('Visual Builder & Editor')}</h2><p className={`text-[13px] ${MUTED}`}>{$t('Konfigurasi alur rendering kanvas, optimasi kode, dan proteksi skrip.')}</p></div></div>
            <Row title={$t('Minifikasi CSS Otomatis')} desc={$t('CSS pada ekspor kode (HTML, React, Vue, dll.) dikompres: komentar dan spasi dibuang agar ukuran file minimal.')} checked={draft.tailwindPurge} onChange={(v) => set('tailwindPurge', v)} pending={pending('tailwindPurge')} />
            <Row title={$t('Penyimpanan Otomatis (Auto-Save)')} desc={$t('Jika dimatikan, simpan otomatis nonaktif untuk semua pengguna dan mereka menyimpan manual (tombol Simpan atau Ctrl+S).')} checked={draft.autoSave} onChange={(v) => set('autoSave', v)} pending={pending('autoSave')} />
            <Row title={$t('Izinkan Script Sandbox saat Impor HTML')} desc={$t('Impor HTML berbasis kelas Tailwind perlu menjalankan JavaScript di iframe terisolasi. Jika dimatikan, impor jenis ini ditolak.')} checked={draft.sandboxScripts} onChange={(v) => set('sandboxScripts', v)} pending={pending('sandboxScripts')} />
          </Card>

          <Card className="flex flex-wrap items-center gap-4 bg-[#eef1fb] p-4 shadow-none">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#4f46e5]"><Database size={20} /></span>
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-semibold ${TEXT}`}>{$t('Penyimpanan Database')}</p>
              <p className={`text-[13px] ${MUTED}`}>{$t('Ukuran database saat ini:')} <b className={TEXT}>{formatBytes(data.dbBytes)}</b>. Kelola cadangan di tab Pencadangan.</p>
            </div>
            <button onClick={() => setTab('cadangan')} className={BTN_LIGHT}><Archive size={15} /> {$t('Buka Pencadangan')}</button>
          </Card>
        </div>
      )}
    </div>
  );
}
