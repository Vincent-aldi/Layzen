import { useState } from 'react';
import { Archive, CalendarClock, Download, HardDriveDownload, Trash2 } from 'lucide-react';
import { adm, admDownload } from './adminApi';
import { useAdm } from './adminHooks';
import { useAdminUi } from './adminStore';
import { BTN_LIGHT, BTN_PRIMARY, MUTED, TEXT, TH, INPUT } from './adminStyles';
import { formatBytes, formatDateTime } from './format';
import { Card, ConfirmModal, EmptyBox, ErrorBox, Pill, Skeleton } from './ui';
import { ControlRow, NumberInput, SectionHead } from './settingsParts';
import type { TabProps } from './settingsParts';
import type { BackupItem, BackupList } from './types';
import { $t } from '../i18n/index';

const errMsg = (e: unknown, fb: string) => (e instanceof Error ? e.message : fb);

export default function SettingsBackup({ draft, set, dbBytes }: TabProps & { dbBytes: number }) {
  const notify = useAdminUi((s) => s.notify);
  const { data, error, reload } = useAdm<BackupList>('/backups');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [toDelete, setToDelete] = useState<BackupItem | null>(null);

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Skeleton className="h-96" />;

  const create = async () => {
    setBusy(true); setProblem('');
    try {
      await adm('/backups', { method: 'POST', body: {} });
      notify($t('Cadangan dibuat'));
      reload();
    } catch (e) { setProblem(errMsg(e, $t('Gagal membuat cadangan'))); } finally { setBusy(false); }
  };
  const download = async (b: BackupItem) => {
    setProblem('');
    try { await admDownload(`/backups/${encodeURIComponent(b.name)}/download`, b.name); } catch (e) { setProblem(errMsg(e, $t('Gagal mengunduh'))); }
  };
  const remove = async (b: BackupItem) => {
    try { await adm(`/backups/${encodeURIComponent(b.name)}`, { method: 'DELETE' }); notify($t('Cadangan dihapus')); } catch (e) { setProblem(errMsg(e, $t('Gagal menghapus'))); }
    reload();
  };

  return (
    <div className="grid gap-6">
      <Card className="p-6">
        <SectionHead icon={CalendarClock} title={$t('Jadwal Pencadangan')} desc={$t('Cadangan otomatis dibuat server di latar belakang. Perubahan berlaku setelah menekan Simpan Perubahan.')} />
        <ControlRow title={$t('Cadangan otomatis')} desc={$t('Server mengecek tiap jam dan membuat cadangan baru bila sudah waktunya.')}>
          <select value={draft.backupAuto} onChange={(e) => set('backupAuto', e.target.value as typeof draft.backupAuto)} aria-label={$t('Cadangan otomatis')} className={INPUT}>
            <option value="off">{$t('Mati')}</option><option value="daily">{$t('Harian')}</option><option value="weekly">{$t('Mingguan')}</option>
          </select>
        </ControlRow>
        <ControlRow title={$t('Jumlah cadangan otomatis disimpan')} desc={$t('Yang tertua dihapus otomatis. Cadangan manual tidak pernah dihapus sendiri.')}>
          <NumberInput value={draft.backupKeep} min={1} max={60} label={$t('Jumlah cadangan otomatis disimpan')} onChange={(v) => set('backupKeep', v)} />
        </ControlRow>
      </Card>

      <Card className="p-6">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <SectionHead icon={Archive} title={$t('Cadangan Database')} desc={$t('Ukuran database saat ini {0}. Berkas disimpan terkompresi (.sql.gz) di server.', formatBytes(dbBytes))} />
          <button onClick={create} disabled={busy} className={BTN_PRIMARY}><HardDriveDownload size={16} /> {busy ? $t('Membuat cadangan...') : $t('Cadangkan sekarang')}</button>
        </div>

        {problem && <div className="mb-4"><ErrorBox message={problem} /></div>}

        {data.items.length === 0 ? (
          <EmptyBox icon={Archive} title={$t('Belum ada cadangan')} desc={$t('Tekan “Cadangkan sekarang” atau nyalakan jadwal otomatis di atas.')} />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#edf0f8]">
            <table className="w-full min-w-130 text-sm">
              <thead className="bg-[#f4f6fc]"><tr><th className={TH}>{$t('Waktu')}</th><th className={TH}>{$t('Jenis')}</th><th className={TH}>{$t('Ukuran')}</th><th className={`${TH} text-right`}>{$t('Aksi')}</th></tr></thead>
              <tbody className="divide-y divide-[#edf0f8]">
                {data.items.map((b) => (
                  <tr key={b.name}>
                    <td className={`px-4 py-3 ${TEXT}`}>{formatDateTime(b.createdAt)}<span className={`block font-mono text-[11px] ${MUTED}`}>{b.name}</span></td>
                    <td className="px-4 py-3"><Pill tone={b.kind === 'auto' ? 'blue' : 'indigo'}>{b.kind === 'auto' ? $t('Otomatis') : $t('Manual')}</Pill></td>
                    <td className={`px-4 py-3 ${MUTED}`}>{formatBytes(b.size)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => void download(b)} aria-label={$t('Unduh {0}', b.name)} className={`${BTN_LIGHT} h-9 border border-[#dfe4f0] px-3`}><Download size={14} /> {$t('Unduh')}</button>
                        <button onClick={() => setToDelete(b)} aria-label={$t('Hapus {0}', b.name)} className={`${BTN_LIGHT} h-9 border border-[#dfe4f0] px-3 text-red-600`}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-5 rounded-xl bg-[#f4f6fc] p-4 text-[13px] leading-relaxed">
          <p className={`font-semibold ${TEXT}`}>{$t('Memulihkan cadangan')}</p>
          <p className={MUTED}>{$t('Pemulihan sengaja tidak tersedia di panel agar data tidak tertimpa tanpa sengaja. Unduh berkas, lalu jalankan di server:')}</p>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-[#0f1a36] p-3 font-mono text-xs text-[#dfe4f0]">{$t('gunzip -c layzen-YYYYMMDD-HHMMSS-manual.sql.gz | psql -U postgres -d webbuilder')}</pre>
          <p className={`mt-2 ${MUTED}`}>{$t('Butuh')} <code>pg_dump</code> {$t('terpasang di server (bagian dari PostgreSQL client). Lokasi berkas bisa diubah lewat')} <code>{$t('BACKUP_DIR')}</code> di <code>.env</code>.</p>
        </div>
      </Card>

      {toDelete && (
        <ConfirmModal title={$t('Hapus cadangan?')} message={$t('{0} akan dihapus permanen dari server.', toDelete.name)} confirmLabel={$t('Hapus')}
          onConfirm={() => remove(toDelete)} onClose={() => setToDelete(null)} />
      )}
    </div>
  );
}
