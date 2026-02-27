import { useState, useEffect, useCallback } from 'react';

const API_BASE = '/api';

export interface ApiState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useApi<T>(endpoint: string): ApiState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    // Only show loading spinner on first fetch (when no data yet)
    if (data === null) setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}${endpoint}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(body.error || res.statusText);
      }
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [endpoint]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Auto-refetch when background scan completes or stats change (lazy update, no spinner)
  useEffect(() => {
    const handler = () => { fetchData(); };
    window.addEventListener('vc2gut:scan-complete', handler);
    window.addEventListener('vc2gut:stats-changed', handler);
    return () => {
      window.removeEventListener('vc2gut:scan-complete', handler);
      window.removeEventListener('vc2gut:stats-changed', handler);
    };
  }, [fetchData]);

  return { data, loading, error, refetch: fetchData };
}

export async function postApi<T>(endpoint: string, data?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || res.statusText);
  }
  return res.json();
}

/** Notify all useApi('/stats') consumers to refetch after a mutation */
export function dispatchStatsChanged() {
  window.dispatchEvent(new CustomEvent('vc2gut:stats-changed'));
}

export async function patchApi<T>(endpoint: string, data: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || res.statusText);
  }
  return res.json();
}
