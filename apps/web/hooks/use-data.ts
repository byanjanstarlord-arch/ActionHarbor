'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
export function useData<T>(path: string | null, pollMs = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    if (!path) {
      setLoading(false);
      return;
    }
    try {
      const result = await api<T>(path);
      if (current === generation.current) {
        setData(result);
        setError('');
      }
    } catch (error) {
      if (current === generation.current)
        setError(error instanceof Error ? error.message : 'Could not load this view.');
    } finally {
      if (current === generation.current) setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    const requestGeneration = generation;
    setData(null);
    setLoading(true);
    void refresh();
    const interval = pollMs ? setInterval(() => void refresh(), pollMs) : null;
    return () => {
      requestGeneration.current++;
      if (interval) clearInterval(interval);
    };
  }, [refresh, pollMs]);
  return { data, error, loading, refresh };
}
