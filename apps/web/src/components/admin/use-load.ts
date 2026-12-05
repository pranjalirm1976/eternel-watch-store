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

export const AdminPage = 'mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-10';
export const card = 'rounded-lg border border-black/10 p-4 text-sm dark:border-white/15';
export const section = 'flex flex-col gap-3 border-t border-black/10 pt-6 dark:border-white/15';
