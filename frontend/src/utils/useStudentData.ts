// Loads data for a Student portal page: loading / error / retry, and an
// AbortSignal so a request from a previous filter never overwrites a newer one.
// Pass load = null to wait (e.g. until the academic year is known).
import { useEffect, useState } from "react";
import type { DependencyList } from "react";

export type StudentResource<T> = {
  data: T | null;
  error: unknown;
  loading: boolean;
  pending: boolean;
  retry: () => void;
};

export function useStudentData<T>(load: ((signal: AbortSignal) => Promise<T>) | null, deps: DependencyList): StudentResource<T> {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{ key: string; data: T | null; error: unknown }>({ key: "", data: null, error: null });
  const key = JSON.stringify([version, ...deps]);
  const enabled = load !== null;

  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => { if (!controller.signal.aborted) setState({ key, data, error: null }); },
      (error) => { if (!controller.signal.aborted) setState({ key, data: null, error }); },
    );
    return () => controller.abort();
    // `key` covers version and the caller's deps; load is recreated every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);

  const current = state.key === key;
  return {
    data: current ? state.data : null,
    error: current ? state.error : null,
    loading: enabled && !current,
    pending: enabled && !current,
    retry: () => setVersion((v) => v + 1),
  };
}
