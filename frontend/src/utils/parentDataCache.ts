// Parent portal: shared, in-memory read cache with request de-duplication,
// timeouts and stale-while-revalidate (Parent V1.1, hardened in V1.1.1).
//
// Scope and safety
// - Entries live only in memory, never in LocalStorage. Each key contains the
//   signed-in account (school id + user id), the portal ("parent"), a session
//   generation number, the resource name and its exact parameters (child,
//   academic year, month/date range, filters, page). No token is stored.
// - The generation changes on login, logout, session expiry and when another
//   tab changes the signed-in account: every entry is dropped and every
//   request in flight is aborted, so nothing crosses accounts or sessions.
// - Authorization failures discard data at once (see handleAuthFailure):
//   - 401 drops everything.
//   - 403/404 for the children list (the guardian link itself is gone)
//     drops everything and the remembered child.
//   - Any other 403/404 re-checks the children list. When it is an
//     ownership denial ("Student not found", or a 403 that is not a disabled
//     module) it also drops everything cached for that child at once.
//   - When the children list comes back without a child, that child's data
//     is dropped and the family dashboard is loaded again.
//   Pages that are still open show the error (with Retry), not the old data.
// - Data older than its policy's maxAgeMs is never shown, also on a page
//   that stays open: it is hidden at render time and fetched again (once,
//   when the tab is visible). A failed or cancelled refresh never counts as
//   a new authorization: the data keeps its old fetch time and still expires.
// - Financial and message resources are never shown from the cache (policy
//   showCached: false): identical requests in flight are shared, nothing more.
// - The server still checks every request; the cache never decides access.
//
// Requests
// - Identical GETs in flight are shared by every component that asks.
// - A request is aborted only when no component needs it any more (checked
//   a moment after the last one goes away, so React StrictMode's
//   mount-unmount-mount does not cancel and repeat it).
// - Each request has a timeout (PARENT_READ_TIMEOUT_MS). Reads are never
//   retried automatically; mutations never go through this module.
// - No polling: an open page asks again only when its data expires, after
//   an authorization change (children list; the dashboard after a child was
//   unlinked) or when the tab becomes visible again (children list only, at
//   most every 30 s).
import { useCallback, useEffect, useReducer, useRef, useSyncExternalStore } from "react";
import { ApiError } from "../../api/common/apiClient";
import { SCHOOL_SESSION_CHANGED, SCHOOL_SESSION_EXPIRED, SchoolAuthError } from "./schoolAuth";

// Simulated remote round trips made the slowest Parent page take about 7 s
// before V1.1 (dashboard, 226 ms per database round trip). 30 s leaves room
// for a slow connection without leaving a page waiting forever.
export const PARENT_READ_TIMEOUT_MS = 30_000;

export class ParentTimeoutError extends Error {
  constructor() {
    super("The server took too long to answer.");
    this.name = "ParentTimeoutError";
  }
}

// Shown instead of data dropped because a child is no longer in the
// parent's children list
export class ParentAccessChangedError extends Error {
  constructor() {
    super("This child is no longer linked to your account.");
    this.name = "ParentAccessChangedError";
  }
}

export type CachePolicy = {
  // Data younger than this is used without asking the server again
  freshMs: number;
  // Data older than this is never shown (also on a page that stays open)
  maxAgeMs: number;
  // Show cached data while the new answer is loading
  showCached: boolean;
};

const S = 1000;
const MIN = 60 * S;
export const PARENT_POLICIES = {
  calendar: { freshMs: 120 * S, maxAgeMs: 15 * MIN, showCached: true },
  children: { freshMs: 0, maxAgeMs: 10 * MIN, showCached: true },
  profile: { freshMs: 30 * S, maxAgeMs: 5 * MIN, showCached: true },
  dashboard: { freshMs: 0, maxAgeMs: 5 * MIN, showCached: true },
  timetable: { freshMs: 60 * S, maxAgeMs: 10 * MIN, showCached: true },
  academic: { freshMs: 30 * S, maxAgeMs: 5 * MIN, showCached: true },
  announcements: { freshMs: 30 * S, maxAgeMs: 5 * MIN, showCached: true },
  // Never shown from the cache; an open page shows them for at most 5 min
  // before asking again
  finance: { freshMs: 0, maxAgeMs: 5 * MIN, showCached: false },
  messages: { freshMs: 0, maxAgeMs: 5 * MIN, showCached: false },
} satisfies Record<string, CachePolicy>;

// Resource whose 403/404 means the parent's access as a whole has changed
const CHILDREN = "children";
// Remembered selected child (one id per account; see parentChildSelection.ts)
export const CHILD_KEY_PREFIX = "erp:parent_selected_child:";

type Inflight = { promise: Promise<unknown>; controller: AbortController; users: number; startedAt: number; abortTimer?: number };
// What components read (a new object on every change)
type Snapshot = {
  data?: unknown;
  fetchedAt?: number;
  error?: unknown;
  pending: boolean;
  // Set when the server must be asked again for this key (children list)
  invalidatedAt?: number;
};
type Entry = {
  snap: Snapshot;
  inflight?: Inflight;
  lastUsed: number;
  resource: string;
  childIds: string[];
  keepData: boolean;
  // Data dropped because of another answer's authorization failure (not this
  // entry's own answer); reloaded once when the children list confirms access
  revoked?: boolean;
  autoReloads: number;
  // Cached view of snap with expired data hidden
  expired?: { from: Snapshot; view: Snapshot };
};

const EMPTY: Snapshot = { pending: false };
const MAX_ENTRIES = 80;
let generation = 0;
const entries = new Map<string, Entry>();
const listeners = new Map<string, Set<() => void>>();
const revokeListeners = new Set<() => void>();

function notify(key: string) {
  listeners.get(key)?.forEach((fn) => fn());
}

function watched(key: string) {
  return (listeners.get(key)?.size ?? 0) > 0;
}

function setSnap(key: string, entry: Entry, patch: Partial<Snapshot>) {
  entry.snap = { ...entry.snap, ...patch };
  notify(key);
}

export function clearParentCache() {
  generation += 1;
  const keys = [...entries.keys()];
  for (const entry of entries.values()) entry.inflight?.controller.abort();
  entries.clear();
  keys.forEach(notify);
}

// Drops matching entries and their requests. An entry that a mounted page
// still shows keeps only the error (the page shows it with Retry); the rest
// are deleted. Nothing is fetched again here.
// With refetch, a mounted page asks the server again instead of showing the
// error (used for the family dashboard after a child was unlinked).
function discard(match: (entry: Entry) => boolean, error: unknown, refetch = false, exceptKey = "") {
  const now = Date.now();
  for (const [key, entry] of [...entries]) {
    if (key === exceptKey || !match(entry)) continue;
    const inflight = entry.inflight;
    entry.inflight = undefined;
    inflight?.controller.abort();
    if (!watched(key)) entries.delete(key);
    else if (refetch) setSnap(key, entry, { data: undefined, fetchedAt: undefined, error: undefined, pending: false, invalidatedAt: now });
    else {
      entry.revoked = true;
      setSnap(key, entry, { data: undefined, fetchedAt: undefined, error, pending: false });
    }
  }
}

// Drop everything cached for a child
export function forgetParentChild(childId: string, error: unknown = new ParentAccessChangedError(), exceptKey = "") {
  discard((entry) => entry.childIds.includes(childId), error, false, exceptKey);
}

// Ask the server for the children list again: open pages fetch it at once;
// otherwise the cached list is dropped so the next page waits for the server.
function revalidateChildren() {
  const now = Date.now();
  for (const [key, entry] of [...entries]) {
    if (entry.resource !== CHILDREN) continue;
    if (watched(key)) setSnap(key, entry, { invalidatedAt: now });
    else {
      entry.inflight?.controller.abort();
      entries.delete(key);
    }
  }
}

// Runs fn whenever the parent's access as a whole was revoked
export function onParentAccessRevoked(fn: () => void) {
  revokeListeners.add(fn);
  return () => revokeListeners.delete(fn);
}

function forgetSelectedChild(account: string) {
  try {
    localStorage.removeItem(CHILD_KEY_PREFIX + account);
  } catch {
    // storage blocked: nothing was remembered
  }
  revokeListeners.forEach((fn) => fn());
}

export function parentErrorStatus(error: unknown): number | null {
  if (error instanceof ApiError || error instanceof SchoolAuthError) return error.status;
  return null;
}

// True when the error means the data may no longer be shown to this account
export function isParentAuthFailure(error: unknown) {
  if (error instanceof ParentAccessChangedError) return true;
  const status = parentErrorStatus(error);
  return status === 401 || status === 403 || status === 404;
}

// 403/404 answers that mean "not your child" (the Parent API's ownership
// denials), as opposed to "this record does not exist or is not published
// yet" or "this module is not enabled for the school"
const FEATURE_DENIAL = /feature|module|disabled|not enabled/i;
const OWNERSHIP_404 = /^(student not found|child not found|parent profile is not linked)/i;
function isOwnershipDenial(failure: unknown) {
  const status = parentErrorStatus(failure);
  const message = failure instanceof Error ? failure.message : "";
  if (status === 403) return !FEATURE_DENIAL.test(message);
  return status === 404 && OWNERSHIP_404.test(message);
}

function handleAuthFailure(key: string, account: string, resource: string, childIds: string[], failure: unknown) {
  const status = parentErrorStatus(failure);
  if (status === 401) {
    // Session gone (schoolAuthFetch also signs out): drop everything
    discard(() => true, failure);
  } else if (status === 403 || status === 404) {
    if (resource === CHILDREN) {
      // The parent's access itself is gone: no data, no remembered child
      discard(() => true, failure);
      forgetSelectedChild(account);
    } else {
      // A denial for a child drops everything cached for that child at once
      // (other answers for it may no longer be allowed either)
      if (isOwnershipDenial(failure)) childIds.forEach((id) => forgetParentChild(id, failure, key));
      // Any 403/404 may follow a removed guardian link: check the list again.
      // If the child is gone, pruneChildren drops the rest.
      revalidateChildren();
    }
  }
}

// After a successful children list: drop data of children not in it, and
// let open pages whose data was dropped because of another answer's
// authorization failure load again, since access is confirmed now
function pruneChildren(data: unknown) {
  if (!Array.isArray(data)) return;
  const linked = new Set(data.map((child: { id?: unknown }) => String(child?.id)));
  const now = Date.now();
  for (const [key, entry] of entries) {
    // Once per entry until it loads successfully, so two answers that
    // disagree with the children list cannot make requests in a loop
    if (entry.revoked && entry.autoReloads < 1 && watched(key) && !entry.inflight && entry.childIds.every((id) => !id || linked.has(id))) {
      entry.revoked = false;
      entry.autoReloads += 1;
      setSnap(key, entry, { error: undefined, invalidatedAt: now });
    }
  }
  let removed = false;
  for (const entry of entries.values()) {
    if (entry.childIds.some((id) => id && !linked.has(id))) removed = true;
  }
  if (!removed) return;
  const unlinked = (entry: Entry) => entry.childIds.some((id) => id && !linked.has(id));
  discard(unlinked, new ParentAccessChangedError());
  // The dashboard also holds family totals that may include the removed
  // child: drop it, and let an open dashboard load it again
  discard((entry) => entry.resource === "dashboard" && !unlinked(entry), null, true);
}

if (typeof window !== "undefined") {
  window.addEventListener(SCHOOL_SESSION_CHANGED, clearParentCache);
  window.addEventListener(SCHOOL_SESSION_EXPIRED, clearParentCache);
  window.addEventListener("storage", (event) => {
    if (event.key === null || event.key === "token" || event.key === "logged_in_user") clearParentCache();
  });
  // Re-check the children list when the tab comes back (not more than every
  // 30 s), so a removed guardian link is noticed on an open page
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    for (const [key, entry] of entries) {
      if (entry.resource === CHILDREN && watched(key) && !entry.inflight && Date.now() - (entry.snap.fetchedAt ?? 0) >= 30 * S) {
        setSnap(key, entry, { invalidatedAt: Date.now() });
      }
    }
  });
}

// "<schoolId>:<userId>" of the signed-in account, or null when signed out
export function parentAccountKey(): string | null {
  try {
    const user = JSON.parse(localStorage.getItem("logged_in_user") || "{}");
    if (!user.id || !user.schoolId || !localStorage.getItem("token")) return null;
    return `${user.schoolId}:${user.id}`;
  } catch {
    return null;
  }
}

function trim() {
  if (entries.size <= MAX_ENTRIES) return;
  const idle = [...entries.entries()]
    .filter(([key, e]) => !e.inflight && !watched(key))
    .sort((a, b) => a[1].lastUsed - b[1].lastUsed);
  for (const [key] of idle.slice(0, entries.size - MAX_ENTRIES)) entries.delete(key);
}

function isAbort(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

function isExpired(snap: Snapshot, maxAgeMs: number, now: number) {
  return snap.data !== undefined && (snap.fetchedAt === undefined || now - snap.fetchedAt >= maxAgeMs);
}

// The snapshot a page may show: expired data is hidden at render time
function visibleSnap(entry: Entry, maxAgeMs: number): Snapshot {
  if (!isExpired(entry.snap, maxAgeMs, Date.now())) return entry.snap;
  if (entry.expired?.from !== entry.snap) {
    entry.expired = { from: entry.snap, view: { ...entry.snap, data: undefined, fetchedAt: undefined } };
  }
  return entry.expired.view;
}

// Starts (or joins) the request for key. The caller must later call release().
// A request started before notBefore is not joined (it may predate an
// authorization change).
function fetchEntry(
  key: string,
  account: string,
  resource: string,
  childIds: string[],
  keepData: boolean,
  loader: (signal: AbortSignal) => Promise<unknown>,
  force: boolean,
  notBefore: number
): Inflight {
  let entry = entries.get(key);
  if (!entry) {
    entry = { snap: EMPTY, lastUsed: Date.now(), resource, childIds, keepData, autoReloads: 0 };
    entries.set(key, entry);
  }
  entry.lastUsed = Date.now();
  if (entry.inflight && !force && entry.inflight.startedAt >= notBefore) {
    entry.inflight.users += 1;
    if (entry.inflight.abortTimer !== undefined) {
      window.clearTimeout(entry.inflight.abortTimer);
      entry.inflight.abortTimer = undefined;
    }
    return entry.inflight;
  }
  entry.inflight?.controller.abort();
  const gen = generation;
  const controller = new AbortController();
  let timedOut = false;
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, PARENT_READ_TIMEOUT_MS);
  const own = () => {
    const current = entries.get(key);
    return gen === generation && current && current.inflight?.controller === controller ? current : null;
  };
  const promise = loader(controller.signal).then(
    (data) => {
      window.clearTimeout(timer);
      const current = own();
      if (current) {
        current.inflight = undefined;
        current.revoked = false;
        current.autoReloads = 0;
        setSnap(key, current, { data, fetchedAt: Date.now(), error: undefined, pending: false });
        if (resource === CHILDREN) pruneChildren(data);
      }
      trim();
      return data;
    },
    (error: unknown) => {
      window.clearTimeout(timer);
      const failure = timedOut ? new ParentTimeoutError() : error;
      const current = own();
      if (current) {
        current.inflight = undefined;
        // An abort because nobody needs the answer is not an error to show.
        // A failed or cancelled request keeps the old fetch time, so the old
        // data still expires on time.
        if (isAbort(failure)) setSnap(key, current, { pending: false });
        else setSnap(key, current, { error: failure, pending: false, ...(keepData ? {} : { data: undefined }) });
      }
      if (gen === generation && isParentAuthFailure(failure)) handleAuthFailure(key, account, resource, childIds, failure);
      throw failure;
    }
  );
  promise.catch(() => undefined);
  entry.inflight = { promise, controller, users: 1, startedAt: Date.now() };
  // Resources never shown from the cache: a new request hides the old answer
  const hide = !keepData && !force ? { data: undefined, fetchedAt: undefined } : {};
  setSnap(key, entry, { pending: true, error: undefined, ...hide });
  return entry.inflight;
}

function release(key: string, inflight: Inflight | undefined, keepData: boolean) {
  if (inflight) {
    inflight.users -= 1;
    if (inflight.users <= 0) {
      // Wait a moment: StrictMode (or a fast re-render) may ask again at once
      inflight.abortTimer = window.setTimeout(() => {
        if (inflight.users <= 0) inflight.controller.abort();
      }, 100);
    }
  }
  // Resources that must not be shown from the cache keep nothing once unused
  if (!keepData) {
    window.setTimeout(() => {
      const entry = entries.get(key);
      if (entry && !entry.inflight && !watched(key)) entries.delete(key);
    }, 150);
  }
}

export type ParentResource<T> = {
  // Data for the current request scope (never another child's or account's)
  data: T | null;
  // No data to show yet and a request is running
  loading: boolean;
  // Showing cached data while a newer answer is loading
  refreshing: boolean;
  error: unknown;
  // A request for this scope is running (disable Retry while true)
  pending: boolean;
  retry: () => void;
};

// One resource for the signed-in Parent account. loader === null means
// "not ready" (for example no child selected yet): nothing is requested.
export function useParentResource<T>(
  resource: string,
  policy: CachePolicy,
  scope: readonly unknown[],
  loader: ((signal: AbortSignal) => Promise<T>) | null,
  childIds: readonly string[] = []
): ParentResource<T> {
  const account = parentAccountKey();
  const enabled = Boolean(account && loader);
  const key = enabled ? `${account}|parent|g${generation}|${resource}|${JSON.stringify(scope)}` : "";
  const [retryToken, bumpRetry] = useReducer((n: number) => n + 1, 0);
  // Changes when shown data expires and should be fetched again
  const [expiryToken, bumpExpiry] = useReducer((n: number) => n + 1, 0);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const lastRetry = useRef(0);
  const maxAgeMs = policy.maxAgeMs;

  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!key) return () => undefined;
      let set = listeners.get(key);
      if (!set) listeners.set(key, (set = new Set()));
      set.add(onChange);
      return () => {
        set?.delete(onChange);
        if (set && set.size === 0) listeners.delete(key);
      };
    },
    [key]
  );
  const getSnapshot = useCallback(() => {
    const entry = key ? entries.get(key) : undefined;
    return entry ? visibleSnap(entry, maxAgeMs) : EMPTY;
  }, [key, maxAgeMs]);
  const snap = useSyncExternalStore(subscribe, getSnapshot);
  const raw = key ? entries.get(key)?.snap : undefined;
  const fetchedAt = raw?.data !== undefined ? raw.fetchedAt : undefined;
  const invalidatedAt = raw?.invalidatedAt ?? 0;

  useEffect(() => {
    if (!key || !loader || !account) return;
    const force = retryToken !== lastRetry.current;
    lastRetry.current = retryToken;
    const entry = entries.get(key);
    const now = Date.now();
    const age = entry?.snap.fetchedAt !== undefined ? now - entry.snap.fetchedAt : Infinity;
    if (entry && isExpired(entry.snap, maxAgeMs, now)) {
      setSnap(key, entry, { data: undefined, fetchedAt: undefined });
    }
    const invalidated = invalidatedAt > 0 && (entry?.snap.fetchedAt ?? 0) < invalidatedAt;
    if (!force && !invalidated && age < policy.freshMs && entry?.snap.data !== undefined && !entry.inflight) {
      entry.lastUsed = now;
      return;
    }
    const inflight = fetchEntry(key, account, resource, [...childIds], policy.showCached, loader, force, invalidated ? invalidatedAt : 0);
    return () => release(key, inflight, policy.showCached);
    // key covers account, session, resource and scope; loader, policy and
    // childIds belong to that key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, retryToken, expiryToken, invalidatedAt]);

  // Expire shown data on time, also when the page stays open. A hidden tab
  // only hides it; the new request waits until the tab is visible.
  useEffect(() => {
    if (!key || fetchedAt === undefined) return;
    let onVisible: (() => void) | undefined;
    const timer = window.setTimeout(() => {
      if (!document.hidden) return bumpExpiry();
      rerender();
      onVisible = () => {
        if (document.hidden) return;
        document.removeEventListener("visibilitychange", onVisible!);
        onVisible = undefined;
        bumpExpiry();
      };
      document.addEventListener("visibilitychange", onVisible);
    }, Math.max(0, fetchedAt + maxAgeMs - Date.now()) + 50);
    return () => {
      window.clearTimeout(timer);
      if (onVisible) document.removeEventListener("visibilitychange", onVisible);
    };
  }, [key, fetchedAt, maxAgeMs]);

  const retry = useCallback(() => {
    if (key && entries.get(key)?.inflight) return;
    bumpRetry();
  }, [key]);

  const error = snap.error ?? null;
  // An authorization failure never leaves data on screen
  const data = isParentAuthFailure(error) ? null : ((snap.data as T | undefined) ?? null);
  return {
    data,
    loading: enabled && data === null && !error,
    refreshing: data !== null && snap.pending,
    error,
    pending: snap.pending,
    retry,
  };
}
