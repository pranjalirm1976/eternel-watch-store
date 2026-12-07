'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api-client';

/** Loads data from the API in the browser, with a way to reload it after changes. */
export function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [problem, setProblem] = useState('');

  const showError = useCallback((err: Error) => setProblem(err.message), []);

  const reload = useCallback(
    () =>
      api<T>(path).then((res) => {
        setProblem('');
        setData(res.data);
      }, showError),
    [path, showError],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, setData, problem, showError, setProblem, reload };
}

export { AdminPage, card, section } from './styles';
