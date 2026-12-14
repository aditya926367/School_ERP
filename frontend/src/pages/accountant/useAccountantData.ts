import { useEffect, useState } from "react";
import { todayISO } from "./feeFormat";

export function useMonthRange() {
  const today = todayISO();
  const [from, setFrom] = useState(today.slice(0, 7) + "-01");
  const [to, setTo] = useState(today);
  return { from, to, setFrom, setTo };
}
import type { DependencyList } from "react";

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "The request failed.";
}

export function useAccountantData<T>(load: () => Promise<T>, dependencies: DependencyList, enabled = true) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{
    dependencies: DependencyList;
    version: number;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    load().then(
      data => { if (active) setResult({ dependencies, version, data }); },
      error => { if (active) setResult({ dependencies, version, error: errorMessage(error) }); },
    );
    return () => { active = false; };
    // The caller supplies the inputs used by load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, version, ...dependencies]);

  const current = result?.version === version &&
    dependencies.length === result.dependencies.length &&
    dependencies.every((value, index) => Object.is(value, result.dependencies[index]));
  return {
    data: current ? result.data : undefined,
    error: current ? result.error : undefined,
    loading: enabled && !current,
    initialLoading: enabled && !result,
    reload: () => setVersion(value => value + 1),
  };
}
