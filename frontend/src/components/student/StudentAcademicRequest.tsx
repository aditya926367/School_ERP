import { useEffect, useState, type ReactNode } from "react";
import DotsLoader from "../common/DotsLoader";
import { ApiError } from "../../../api/common/apiClient";
import { getAccessToken, SCHOOL_SESSION_CHANGED } from "../../utils/schoolAuth";

type Props<T> = { load: (signal: AbortSignal) => Promise<T>; children: (data: T) => ReactNode; label: string };
export default function StudentAcademicRequest<T>(props: Props<T>) {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const reset = () => setVersion(v => v + 1);
    const storage = (event: StorageEvent) => { if (event.key === null || event.key === "logged_in_user" || event.key === "role" || (event.key === "token" && !event.newValue)) reset(); };
    window.addEventListener(SCHOOL_SESSION_CHANGED, reset);
    window.addEventListener("storage", storage);
    return () => { window.removeEventListener(SCHOOL_SESSION_CHANGED, reset); window.removeEventListener("storage", storage); };
  }, []);
  return <RequestBody key={version} {...props} />;
}
function RequestBody<T>({ load, children, label }: Props<T>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; data?: T; error?: string }>();
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const session = localStorage.getItem("logged_in_user");
    const timer = window.setTimeout(() => { if (active) setResult({ attempt, error: "The server is taking too long. Please retry." }); active = false; controller.abort(); }, 30000);
    load(controller.signal).then(data => {
      if (!active) return;
      if (session === localStorage.getItem("logged_in_user") && getAccessToken()) setResult({ attempt, data });
      else setResult({ attempt, error: "Session changed. Please sign in again." });
    }).catch(error => {
      if (!active) return;
      const status = error instanceof ApiError ? error.status : undefined;
      setResult({ attempt, error: status === 401 ? "Please sign in again." : status === 403 ? "Access denied or feature unavailable." : status === 404 ? "No authorized active student profile found." : "Could not load this page. Please retry." });
    }).finally(() => window.clearTimeout(timer));
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [load, attempt]);
  if (!result || result.attempt !== attempt) return <DotsLoader block size="lg" label={label} />;
  if (result.data === undefined) return <div role="alert" className="m-6 rounded-xl border border-red-200 bg-white p-6"><p>{result.error}</p><button type="button" className="mt-4 rounded-lg bg-[#27348b] px-4 py-2 text-white" onClick={() => setAttempt(v => v + 1)}>Retry</button></div>;
  return <>{children(result.data)}</>;
}
