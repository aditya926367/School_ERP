// Shared helpers for the Library pages: loading data from the API,
// session scope, roles, styles and small formatters.
// Shared components are in libraryUi.tsx.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ApiError } from "../../../../api/common/apiClient";
import {
  dropLibraryCacheEntry,
  loadThroughLibraryCache,
  readLibraryCache,
} from "../../../../api/library/libraryCache";
import { SCHOOL_SESSION_CHANGED, SCHOOL_SESSION_EXPIRED } from "../../../utils/schoolAuth";

export const PAGE_SIZES = [5, 10, 25, 50];

export const inputStyle =
  "h-10 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#27348b]";
export const labelStyle = "mb-1 block text-xs font-semibold uppercase text-gray-500";
export const primaryBtn =
  "h-10 rounded-lg bg-[#27348b] px-4 text-sm font-semibold text-white hover:bg-[#1f2a73] disabled:cursor-not-allowed disabled:opacity-60";
export const secondaryBtn =
  "h-10 rounded-lg border border-gray-300 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60";
export const smallBtn =
  "rounded-lg border border-[#27348b] px-3 py-1 text-xs font-semibold text-[#27348b] hover:bg-[#27348b] hover:text-white disabled:cursor-not-allowed disabled:opacity-50";

// Highest borrowing limit per member type. Same values as the backend
// (BORROW_LIMIT_MAX in backend/src/services/library-policy.ts).
export const BORROW_LIMIT_MAX = { student: 50, staff: 100 } as const;

// New book/copy codes typed by users. Same rule as the backend
// (NEW_CODE_PATTERN in backend/src/validations/book.validation.ts).
// Existing codes are never re-checked; lookups accept any stored code.
export const NEW_CODE_PATTERN = /^[A-Z0-9](?:[A-Z0-9./-]*[A-Z0-9])?$/;
export const NEW_CODE_MESSAGE =
  "Book code: use capital letters, digits and - . / only, starting and ending with a letter or digit.";

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

// True when we cannot know whether the server saved the request:
// the network failed, or the server failed (5xx). A 4xx means it was refused.
export function isUncertain(error: unknown): boolean {
  return !(error instanceof ApiError) || error.status >= 500;
}

// 409 replies about the idempotency key or a duplicate submission (e.g.
// "Idempotency key already used", "Delivery already submitted. Retry with
// the original request.", "Payment reference or idempotency key already
// exists") do NOT prove the first attempt failed, so they stay unresolved.
const UNRESOLVED_CONFLICT = /idempotency|already submitted|original request|already exists/i;

// True only when the server definitively refused this exact request body:
// a 400 (validation, e.g. "Payment exceeds outstanding amount") or a 409
// business rule (e.g. "Fine is already settled", "Order cannot receive
// additional books"). The library payment and receipt services lock the
// record and check for a replayed idempotency key BEFORE these rules, so
// if the first attempt had been saved the server would have replayed it
// instead. Anything else (network, 5xx, 401, 403, 404, 429, or a 409 about
// the key) is unresolved and the saved request must be kept.
export function isRefusedRequest(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.status === 400) return true;
  return error.status === 409 && !UNRESOLVED_CONFLICT.test(error.message);
}

function isAccessDenied(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

// ---------- Session scope ----------
// "<user id>|<school id>" of the signed-in user, or "" when signed out.
// Loaded data is tied to this value, so data from one session or school
// is never shown in another.

type StoredUser = { id?: string; schoolId?: string; schoolName?: string; roles?: string[] };

function readStoredUser(): StoredUser {
  try {
    return JSON.parse(localStorage.getItem("logged_in_user") || "{}") as StoredUser;
  } catch {
    return {};
  }
}

function sessionScope(): string {
  const user = readStoredUser();
  return user.id && user.schoolId && localStorage.getItem("token") ? `${user.id}|${user.schoolId}` : "";
}

// Re-reads the session on: another tab's change ("storage"), this tab's
// login/logout/expiry (SCHOOL_SESSION_CHANGED / EXPIRED), and once a second
// as a fallback for any code that edits the stored session directly.
// Reading two localStorage keys is cheap; React re-renders only on a change.
function subscribeSession(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(SCHOOL_SESSION_CHANGED, onChange);
  window.addEventListener(SCHOOL_SESSION_EXPIRED, onChange);
  const timer = window.setInterval(onChange, 1000);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SCHOOL_SESSION_CHANGED, onChange);
    window.removeEventListener(SCHOOL_SESSION_EXPIRED, onChange);
  };
}

export function useSessionScope(): string {
  return useSyncExternalStore(subscribeSession, sessionScope);
}

// Roles of the signed-in user (backend role codes, e.g. "admin", "librarian").
// Used only to hide buttons the backend would refuse; the backend still checks.
// Name of the signed-in user's school (printed on library labels).
export function useSchoolName(): string {
  const scope = useSessionScope();
  return scope ? readStoredUser().schoolName ?? "" : "";
}

export function useIsAdmin(): boolean {
  const scope = useSessionScope();
  return scope !== "" && (readStoredUser().roles ?? []).includes("admin");
}

// ---------- Loading data ----------

// Loads data with `load` whenever `deps` or the signed-in session change;
// `reload()` loads again. Replies to out-of-date requests are ignored, and
// data loaded for another session is never returned. A 401/403 reply
// clears the data instead of leaving old records on screen.
//
// Optional `options.cache` (a name such as "library:fines"): the reply is
// kept in the in-memory Library cache (see api/libraryCache.ts) so going
// back to the page shows it at once instead of waiting again.
// - Within `freshMs` of loading, the cached data is shown with no request.
// - After that (or always, with freshMs 0, used for money screens) it is
//   shown while fresh data loads in the background (`refreshing` = true),
//   then replaced by the server's answer.
// - `reload()` and any Library change always load from the server.
// - A failed refresh keeps the last data and shows the error; it is never
//   replaced by empty or zero values.
export type RemoteOptions = { cache?: string; freshMs?: number };

export function useRemote<T>(
  load: () => Promise<T>,
  deps: readonly unknown[],
  options: RemoteOptions = {}
) {
  const scope = useSessionScope();
  const [nonce, setNonce] = useState(0);
  const key = JSON.stringify([scope, ...deps, nonce]);
  const cacheKey = options.cache ? JSON.stringify([options.cache, scope, ...deps]) : "";
  const freshMs = Math.max(0, options.freshMs ?? 30_000);
  const [state, setState] = useState<{
    key: string;
    scope: string;
    data: T | null;
    error: string;
    refreshing: boolean;
  }>({
    key: "",
    scope: "",
    data: null,
    error: "",
    refreshing: false,
  });

  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });
  // A reload() (nonce change) must go to the server, not to the cache.
  const lastNonce = useRef(nonce);

  useEffect(() => {
    if (!scope) return;
    let current = true;
    const forced = lastNonce.current !== nonce;
    lastNonce.current = nonce;

    if (cacheKey && !forced) {
      const hit = readLibraryCache<T>(cacheKey);
      if (hit && sessionScope() === scope) {
        const fresh = hit.ageMs < freshMs;
        // Shown from a callback (not during the effect run itself).
        void Promise.resolve().then(() => {
          if (current && sessionScope() === scope) {
            setState((prev) =>
              prev.key === key ? prev : { key, scope, data: hit.data, error: "", refreshing: !fresh }
            );
          }
        });
        if (fresh) {
          return () => {
            current = false;
          };
        }
      }
    }

    const request = cacheKey
      ? loadThroughLibraryCache(cacheKey, () => loadRef.current())
      : loadRef.current();
    request.then(
      (data) => {
        // Drop a reply that arrives after the user or school changed.
        if (current && sessionScope() === scope) {
          setState({ key, scope, data, error: "", refreshing: false });
        }
      },
      (err: unknown) => {
        if (cacheKey && isAccessDenied(err)) dropLibraryCacheEntry(cacheKey);
        if (!current || sessionScope() !== scope) return;
        setState((prev) => ({
          key,
          scope,
          data: isAccessDenied(err) || prev.scope !== scope ? null : prev.data,
          error: errorText(err),
          refreshing: false,
        }));
      }
    );
    return () => {
      current = false;
    };
    // cacheKey and freshMs follow from deps/options; key covers deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, scope]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  if (!scope) {
    return {
      data: null,
      loading: false,
      refreshing: false,
      error: "Your session has ended. Please sign in again.",
      reload,
    };
  }

  return {
    data: state.scope === scope ? state.data : null,
    loading: state.key !== key,
    refreshing: state.key === key && state.refreshing,
    error: state.key === key ? state.error : "",
    reload,
  };
}

// ---------- Unconfirmed money / stock requests ----------
// When a fine payment or an order receipt gets no clear answer (network
// failure or 5xx), we keep its idempotency key AND the exact request body
// in localStorage, so it survives a page refresh or navigation. The only
// way forward is to send that same body with the same key again: the
// backend then returns the first result if it was saved (replayed) or
// saves it once if it was not. The amount or quantity cannot be changed
// while a request is unconfirmed. Entries belong to one user and school
// (session scope) and hold no names, only ids, the key and the body.

export type PendingRequest<P> = { key: string; payload: P; label: string; at: string };
type PendingKind = "fine-payment" | "order-receipt";

const pendingStorageKey = (kind: PendingKind, scope: string) => `library_pending:${kind}:${scope}`;
const PENDING_CHANGED = "library-pending-changed";

function readPendingRaw(kind: PendingKind, scope: string): string {
  return scope ? localStorage.getItem(pendingStorageKey(kind, scope)) ?? "{}" : "{}";
}

function parsePending<P>(raw: string): Record<string, PendingRequest<P>> {
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" ? (value as Record<string, PendingRequest<P>>) : {};
  } catch {
    return {};
  }
}

function subscribePending(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(PENDING_CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(PENDING_CHANGED, onChange);
  };
}

export function usePendingRequests<P>(kind: PendingKind) {
  const scope = useSessionScope();
  const raw = useSyncExternalStore(subscribePending, () => readPendingRaw(kind, scope));
  const entries = parsePending<P>(raw);

  const write = useCallback(
    (update: (all: Record<string, PendingRequest<P>>) => void) => {
      if (!scope) return;
      const all = parsePending<P>(readPendingRaw(kind, scope));
      update(all);
      const storageKey = pendingStorageKey(kind, scope);
      if (Object.keys(all).length) localStorage.setItem(storageKey, JSON.stringify(all));
      else localStorage.removeItem(storageKey);
      window.dispatchEvent(new Event(PENDING_CHANGED));
    },
    [kind, scope]
  );

  const save = useCallback(
    (id: string, entry: PendingRequest<P>) => write((all) => void (all[id] = entry)),
    [write]
  );
  const clear = useCallback((id: string) => write((all) => void delete all[id]), [write]);

  return { entries, save, clear };
}

// Delays a search box value so the API is not called on every key press.
export function useDebounced<T>(value: T, ms = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

// ---------- Formatting ----------

export function money(value: string | number | null | undefined): string {
  const n = Number(value ?? 0);
  return `₹${(Number.isFinite(n) ? n : 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export function shortDate(value: string | null | undefined): string {
  if (!value) return "-";
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

// Library members are Students and Teachers only. Teachers are stored
// with member_type "staff" (teaching staff); the backend never returns
// non-teaching staff memberships.
export function memberTypeLabel(memberType: unknown): string {
  if (memberType === "student") return "Student";
  if (memberType === "staff") return "Teacher";
  return "-";
}

export function titleCase(value: string | null | undefined): string {
  if (!value) return "-";
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

// One CSV cell, protected against spreadsheet formula injection
// (same rule as the Audit Logs export: a leading = + - @ gets a ').
export function csvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value);
  const safe = /^\s*[=+\-@]/.test(text) ? "'" + text : text;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export function downloadCsv(fileName: string, rows: (string | number | null | undefined)[][]) {
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob(["﻿", csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
