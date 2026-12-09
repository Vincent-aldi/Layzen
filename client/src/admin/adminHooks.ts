import { useEffect, useState } from 'react';
import { adm } from './adminApi';
import { $t } from '../i18n/index';

export function useAdm<T>(path: string) {
  const [res, setRes] = useState<{ path: string; data: T | null; error: string }>({ path: '', data: null, error: '' });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    adm<T>(path)
      .then((data) => alive && setRes({ path, data, error: '' }))
      .catch((e: Error) => alive && setRes({ path, data: null, error: e.message || $t('Gagal memuat data') }));
    return () => { alive = false; };
  }, [path, tick]);

  const loading = res.path !== path;
  return {
    data: res.data,
    error: loading ? '' : res.error,
    loading,
    reload: () => setTick((n) => n + 1),
    mutate: (fn: (d: T) => T) => setRes((r) => (r.data ? { ...r, data: fn(r.data) } : r)),
  };
}

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
