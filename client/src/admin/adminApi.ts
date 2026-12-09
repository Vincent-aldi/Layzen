import { api, getAdminToken } from '../api';
import { $t } from '../i18n/index';

export function adm<T>(path: string, o: { method?: string; body?: unknown } = {}): Promise<T> {
  return api<T>('/admin' + path, { ...o, admin: true });
}

export function adminInfo(): { username: string; email: string } {
  try {
    const u = JSON.parse(localStorage.getItem('admin_user') ?? 'null');
    return { username: u?.username ?? 'Admin', email: u?.email ?? '' };
  } catch {
    return { username: 'Admin', email: '' };
  }
}

const cell = (v: unknown) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

export function downloadCsv(filename: string, rows: unknown[][]) {
  const csv = '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Unduh berkas dari rute admin (butuh header Authorization, jadi tidak bisa memakai tautan biasa)
export async function admDownload(path: string, filename: string): Promise<void> {
  const res = await fetch('/api/admin' + path, { headers: { Authorization: 'Bearer ' + (getAdminToken() ?? '') } });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || $t('Gagal mengunduh berkas'));
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
