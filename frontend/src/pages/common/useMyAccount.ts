// Loads the signed-in user's account (GET /api/auth/account) for the header
// menu pages. Nothing is read from or saved to the browser.
import { useCallback, useEffect, useState } from "react";
import { getMyAccount, type MyAccount } from "../../../api/common/accountApi";

export type AccountState = {
  data: MyAccount | null;
  error: string;
  loading: boolean;
  reload: () => void;
  replace: (data: MyAccount) => void;
};

export function useMyAccount(): AccountState {
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<MyAccount | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    getMyAccount(controller.signal).then(
      (account) => {
        if (controller.signal.aborted) return;
        setData(account);
        setError("");
        setLoading(false);
      },
      (err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Could not load your account.");
        setLoading(false);
      }
    );
    return () => controller.abort();
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const replace = useCallback((account: MyAccount) => setData(account), []);

  return { data, error, loading, reload, replace };
}

export function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function roleTitle(account: MyAccount) {
  return account.roles.map((r) => r.name).join(", ") || "User";
}
