'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { asApiError, type ApiError } from './api';

interface ILoaded<T> {
  data: T | null;
  error: ApiError | null;
  retry: () => void;
}

/** Loads once when shown. `load` must be stable, so wrap it in useCallback. */
export const useLoad = <T>({ load }: { load: () => Promise<T> }): ILoaded<T> => {
  const [state, setState] = useState<{ data: T | null; error: ApiError | null }>({ data: null, error: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    load().then(
      (data) => current && setState({ data, error: null }),
      (err: unknown) => current && setState({ data: null, error: asApiError({ err }) }),
    );
    return () => {
      current = false;
    };
  }, [load, attempt]);
  const retry = useCallback(() => {
    setState({ data: null, error: null });
    setAttempt((n) => n + 1);
  }, []);
  return { ...state, retry };
};

const PHONE = '(max-width:900px)';

/** Matches the width where the case screen becomes one column. */
export const useIsPhone = (): boolean =>
  useSyncExternalStore(
    (onChange) => {
      const query = matchMedia(PHONE);
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    },
    () => matchMedia(PHONE).matches,
    () => false,
  );

/** True once something has been waiting longer than `afterMs`, so the page can explain the delay. */
export const useSlow = ({ isWaiting, afterMs = 4000 }: { isWaiting: boolean; afterMs?: number }): boolean => {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    if (!isWaiting) return;
    const timer = setTimeout(() => setIsSlow(true), afterMs);
    return () => {
      clearTimeout(timer);
      setIsSlow(false);
    };
  }, [isWaiting, afterMs]);
  return isSlow;
};
