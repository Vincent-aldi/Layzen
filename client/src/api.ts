import { $t } from './i18n/index';
const TOKEN_KEY = 'token';
const ADMIN_TOKEN_KEY = 'admin_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

// Sesi admin disimpan terpisah agar tidak saling menimpa dengan sesi pengguna biasa
export const getAdminToken = () => localStorage.getItem(ADMIN_TOKEN_KEY);

export function setAdminToken(token: string | null) {
  if (token) localStorage.setItem(ADMIN_TOKEN_KEY, token);
  else localStorage.removeItem(ADMIN_TOKEN_KEY);
}

interface Options {
  method?: string;
  body?: unknown;
  admin?: boolean;
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const token = options.admin ? getAdminToken() : getToken();
  const res = await fetch('/api' + path, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  // Token kedaluwarsa atau tidak valid: paksa login ulang
  if (res.status === 401 && token) {
    if (options.admin) {
      setAdminToken(null);
      localStorage.removeItem('admin_user');
    } else {
      setToken(null);
      localStorage.removeItem('user');
    }
    window.location.reload();
  }

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ? $t(String(data.error)) : $t('Terjadi kesalahan'));
  return data as T;
}
