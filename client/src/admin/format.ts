import { usePlatform } from '../platformStore';
import { $t, LOCALE } from '../i18n/index';

// Zona waktu mengikuti Pengaturan > Zona Waktu
const tz = () => usePlatform.getState().platform.timezone;

export function formatBytes(n: number): string {
  if (!n || n < 0) return '—';
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB'];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v >= 100 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

export function timeAgo(iso: string | number): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return $t('baru saja');
  if (diff < 3600) return `${Math.floor(diff / 60)} menit lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  if (diff < 172800) return 'kemarin';
  if (diff < 604800) return `${Math.floor(diff / 86400)} hari lalu`;
  if (diff < 2592000) return `${Math.floor(diff / 604800)} minggu lalu`;
  return formatDate(iso);
}

export function formatDate(iso: string | number): string {
  return new Date(iso).toLocaleDateString(LOCALE, { day: '2-digit', month: 'short', year: 'numeric', timeZone: tz() });
}

export function formatDateTime(iso: string | number): string {
  return new Date(iso).toLocaleString(LOCALE, {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: tz(),
  });
}
