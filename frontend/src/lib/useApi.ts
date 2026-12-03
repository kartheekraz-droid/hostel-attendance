import { useCallback, useEffect, useState } from 'react';
import { get } from './api';

interface Result<T> {
  key: string;
  data: T | null;
  error: string | null;
}

/** Fetches `path` (GET) and re-fetches when `path` changes or `reload()` is called. Keeps old data while reloading. */
export function useApi<T>(path: string | null) {
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);
  const key = `${path}#${tick}`;

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    get<T>(path).then(
      (data) => !cancelled && setResult({ key, data, error: null }),
      (err: unknown) =>
        !cancelled &&
        setResult((prev) => ({ key, data: prev?.data ?? null, error: err instanceof Error ? err.message : String(err) })),
    );
    return () => {
      cancelled = true;
    };
  }, [path, key]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const setData = useCallback((fn: (prev: T) => T) => {
    setResult((r) => (r && r.data !== null ? { ...r, data: fn(r.data) } : r));
  }, []);

  const loading = path !== null && result?.key !== key;
  return { data: result?.data ?? null, error: loading ? null : (result?.error ?? null), loading, reload, setData };
}
