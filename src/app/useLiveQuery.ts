import { useCallback, useEffect, useState } from 'react';
import type { Subscribe } from '../firestore/subscribe';

export interface LiveQuery<T> {
  data: T[];
  status: 'loading' | 'ready' | 'error';
  retry: () => void;
}

const TIMEOUT_MS = 12_000;

/** Pass null to skip (yields an empty, ready result). `source` must be stable. */
export function useLiveQuery<T>(source: Subscribe<T> | null): LiveQuery<T> {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    source: Subscribe<T> | null;
    data: T[];
    status: 'loading' | 'ready' | 'error';
  }>({ source: null, data: [], status: 'loading' });

  useEffect(() => {
    if (!source) return;
    let confirmed = false;
    setState({ source, data: [], status: 'loading' });
    const timer = setTimeout(() => {
      if (!confirmed) setState((s) => ({ ...s, status: 'error' }));
    }, TIMEOUT_MS);
    const unsubscribe = source(
      (snapshot) => {
        confirmed ||= snapshot.confirmed;
        setState({ source, data: snapshot.docs, status: confirmed ? 'ready' : 'loading' });
      },
      (error) => {
        console.error(error);
        setState({ source, data: [], status: 'error' });
      },
    );
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [source, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  if (!source) return { data: [], status: 'ready', retry };
  // Never hand out data that belongs to a previous source (e.g. another user).
  if (state.source !== source) return { data: [], status: 'loading', retry };
  return { data: state.data, status: state.status, retry };
}
