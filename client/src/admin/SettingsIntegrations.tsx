import { useState } from 'react';
import type { ReactNode } from 'react';
import { Bot, Database, Mail, Plug, Send, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { adm, adminInfo } from './adminApi';
import { useAdm } from './adminHooks';
import { useAdminUi } from './adminStore';
import { BTN_LIGHT, INPUT, MUTED, TEXT } from './adminStyles';
import { formatBytes } from './format';
import { Card, ErrorBox, IconBox, Pill, Skeleton } from './ui';
import { ControlRow, NumberInput, Row, SectionHead } from './settingsParts';
import type { TabProps } from './settingsParts';
import type { Integrations } from './types';
import { $t } from '../i18n/index';

const errMsg = (e: unknown, fb: string) => (e instanceof Error ? e.message : fb);

function ServiceCard({ icon, title, ok, okLabel = 'Terhubung', offLabel = $t('Belum diatur'), rows, children }: {
  icon: LucideIcon; title: string; ok: boolean; okLabel?: string; offLabel?: string;
  rows: [string, ReactNode][]; children?: ReactNode;
}) {
  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3"><IconBox icon={icon} /><h3 className={`text-[15px] font-bold ${TEXT}`}>{title}</h3></div>
        <Pill tone={ok ? 'green' : 'amber'} dot>{ok ? okLabel : offLabel}</Pill>
      </div>
      <dl className="grid gap-1.5 text-[13px]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4"><dt className={MUTED}>{k}</dt><dd className={`min-w-0 truncate text-right font-medium ${TEXT}`}>{v}</dd></div>
        ))}
      </dl>
      {children && <div className="mt-4 border-t border-[#edf0f8] pt-4">{children}</div>}
    </Card>
  );
}

export default function SettingsIntegrations({ draft, set, dbBytes }: TabProps & { dbBytes: number }) {
  const notify = useAdminUi((s) => s.notify);
  const { data, error, reload } = useAdm<Integrations>('/integrations');
  const [to, setTo] = useState(adminInfo().email);
  const [busy, setBusy] = useState<'' | 'mail' | 'ai'>('');
  const [mailMsg, setMailMsg] = useState('');
  const [aiMsg, setAiMsg] = useState('');

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Skeleton className="h-96" />;
  const { smtp, google, ai, database } = data;

  const testMail = async () => {
    setBusy('mail'); setMailMsg('');
    try {
      const r = await adm<{ dev: boolean }>('/integrations/test-email', { method: 'POST', body: { to } });
      setMailMsg(r.dev ? $t('SMTP belum diatur: isi email dicetak di terminal server (mode dev).') : $t('Email uji terkirim ke {0}.', to));
      if (!r.dev) notify($t('Email uji terkirim'));
    } catch (e) { setMailMsg(errMsg(e, $t('Gagal mengirim'))); } finally { setBusy(''); }
  };
  const testAi = async () => {
    setBusy('ai'); setAiMsg('');
    try {
      const r = await adm<{ ms: number }>('/integrations/test-ai', { method: 'POST', body: {} });
      setAiMsg($t('Terhubung, respons {0} ms.', r.ms));
    } catch (e) { setAiMsg(errMsg(e, $t('Gagal terhubung'))); } finally { setBusy(''); }
  };

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 md:grid-cols-2">
        <ServiceCard icon={Database} title={$t('Database PostgreSQL')} ok={database.connected} offLabel={$t('Terputus')}
          rows={[[$t('Ukuran saat ini'), formatBytes(dbBytes)]]} />

        <ServiceCard icon={Mail} title={$t('Email (SMTP)')} ok={smtp.configured} okLabel={$t('Aktif')} offLabel={$t('Mode dev')}
          rows={[['Server', smtp.host ? `${smtp.host}:${smtp.port}` : '—'], ['Pengirim', smtp.from ?? '—'], [$t('Dipakai untuk'), $t('Atur ulang kata sandi')]]}>
          <div className="flex gap-2">
            <input type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder={$t('Email tujuan uji')} aria-label={$t('Email tujuan uji')} className={INPUT} />
            <button onClick={testMail} disabled={busy === 'mail' || !to} className={`${BTN_LIGHT} shrink-0 border border-[#dfe4f0]`}><Send size={14} /> {busy === 'mail' ? $t('Mengirim...') : $t('Kirim uji')}</button>
          </div>
          {mailMsg && <p role="status" className={`mt-2 text-xs ${MUTED}`}>{mailMsg}</p>}
        </ServiceCard>

        <ServiceCard icon={Plug} title={$t('Login dengan Google')} ok={google.configured} okLabel={$t('Aktif')}
          rows={[['Client ID', google.clientId ?? '—'], ['Pendaftaran Google', draft.openRegistration ? 'Diizinkan' : 'Ditutup']]} />

        <ServiceCard icon={Bot} title={$t('Layanan AI')} ok={ai.active} okLabel={$t('Aktif')} offLabel={ai.configured ? $t('Dimatikan') : $t('Belum diatur')}
          rows={[
            ['Model', ai.model ?? '—'], ['Penyedia', ai.host ?? '—'],
            [$t('Terpakai hari ini'), $t('{0} permintaan ({1} pengguna)', ai.usedToday, ai.usersToday)],
          ]}>
          <button onClick={testAi} disabled={busy === 'ai' || !ai.configured} className={`${BTN_LIGHT} border border-[#dfe4f0]`}><Zap size={14} /> {busy === 'ai' ? $t('Menguji...') : $t('Uji koneksi')}</button>
          {aiMsg && <p role="status" className={`mt-2 text-xs ${MUTED}`}>{aiMsg}</p>}
        </ServiceCard>
      </div>

      <Card className="p-6">
        <SectionHead icon={Bot} title={$t('Pengaturan AI')} desc={$t('Kontrol pemakaian AI di editor dan dashboard pengguna. Kunci API tetap diatur di file .env server.')} />
        <Row title={$t('Aktifkan fitur AI')} desc={$t('Jika dimatikan, tab AI di editor dan kartu “Mulai dari ide” berhenti bekerja untuk semua pengguna.')}
          checked={draft.aiEnabled} onChange={(v) => set('aiEnabled', v)} />
        <ControlRow title={$t('Jatah per pengguna')} desc={$t('Permintaan AI per pengguna per hari (reset 00.00 WIB).')}>
          <NumberInput value={draft.aiDailyPerUser} min={1} max={1000} label={$t('Jatah AI per pengguna per hari')} onChange={(v) => set('aiDailyPerUser', v)} />
        </ControlRow>
        <ControlRow title={$t('Jatah total harian')} desc={$t('Batas gabungan semua pengguna. Samakan dengan kuota gratis dari penyedia AI agar tidak kena 429.')}>
          <NumberInput value={draft.aiDailyGlobal} min={1} max={100000} label={$t('Jatah AI total per hari')} onChange={(v) => set('aiDailyGlobal', v)} />
        </ControlRow>
      </Card>

      <p className={`text-xs ${MUTED}`}>{$t('Kredensial (SMTP, Google, kunci AI) sengaja tidak bisa dilihat atau diubah dari panel ini; ubah lewat file')} <code>.env</code> {$t('di server lalu mulai ulang server.')}</p>
    </div>
  );
}
