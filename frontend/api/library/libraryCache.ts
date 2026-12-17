// Short-lived, in-memory cache for Library screens (this browser tab only).
//
// Purpose: moving between Library pages in the sidebar should not wait for
// the same data again. Rules that keep it safe:
// - Memory only: nothing is written to localStorage or sessionStorage.
// - Owned by one sign-in: the entries belong to the signed-in user, school,
//   roles and access token. Any change (logout, login as someone else,
//   another school, token refresh, session expiry, another tab signing
//   out) empties the cache before anything can be read from it.
// - Any Library change made from this tab (POST/PATCH through libraryApi:
//   book creation, order receipt, issue, renewal, return, fine payment,
//   waiver, penalty, stock approval, settings...) empties the cache, and a
//   reply to a request that started before the change is not stored.
// - Cached data is only shown while it is being checked again: screens
//   with money (fines, collections, outstanding totals) always load fresh
//   data in the background, and the backend stays the only authority for
//   balances when a payment or waiver is made.
// - Requests for the same data that are already running are shared.
import { SCHOOL_SESSION_CHANGED, SCHOOL_SESSION_EXPIRED } from "../../src/utils/schoolAuth";

type Entry = { data: unknown; at: number };

const MAX_ENTRIES = 60;
// Entries older than this are never shown; the screen loads normally.
export const LIBRARY_CACHE_MAX_AGE_MS = 5 * 60 * 1000;

const entries = new Map<string, Entry>();
const inFlight = new Map<string, Promise<unknown>>();
let owner = "";
let version = 0;

// Small non-reversible fingerprint, so the token itself is not kept here.
function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

function currentOwner(): string {
  try {
    const token = localStorage.getItem("token");
    if (!token) return "";
    const user = JSON.parse(localStorage.getItem("logged_in_user") || "{}") as {
      id?: string;
      schoolId?: string;
      roles?: string[];
    };
    if (!user.id || !user.schoolId) return "";
    const roles = [...(user.roles ?? [])].sort().join(",");
    return `${user.id}|${user.schoolId}|${roles}|${fingerprint(token)}`;
  } catch {
    return "";
  }
}

export function clearLibraryCache(): void {
  version += 1;
  entries.clear();
  inFlight.clear();
}

// Called after every Library change (and after an unclear reply to one).
export const invalidateLibraryCache = clearLibraryCache;

// Returns the owner the cache now belongs to, emptying it first if the
// signed-in session is not the one that filled it.
function syncOwner(): string {
  const now = currentOwner();
  if (now !== owner) {
    clearLibraryCache();
    owner = now;
  }
  return owner;
}

export function readLibraryCache<T>(key: string): { data: T; ageMs: number } | null {
  if (!syncOwner()) return null;
  const hit = entries.get(key);
  if (!hit) return null;
  const ageMs = Date.now() - hit.at;
  if (ageMs >= LIBRARY_CACHE_MAX_AGE_MS) {
    entries.delete(key);
    return null;
  }
  return { data: hit.data as T, ageMs };
}

export function dropLibraryCacheEntry(key: string): void {
  entries.delete(key);
  inFlight.delete(key);
}

// Runs `load` once for all callers asking for the same key at the same
// time, and stores the reply only if the session and Library data did not
// change while it was running.
export function loadThroughLibraryCache<T>(key: string, load: () => Promise<T>): Promise<T> {
  const startOwner = syncOwner();
  if (!startOwner) return load();
  const running = inFlight.get(key);
  if (running) return running as Promise<T>;

  const startVersion = version;
  const promise = load().then(
    (data) => {
      if (inFlight.get(key) === promise) inFlight.delete(key);
      if (version === startVersion && currentOwner() === startOwner) {
        entries.delete(key);
        entries.set(key, { data, at: Date.now() });
        while (entries.size > MAX_ENTRIES) {
          const oldest = entries.keys().next().value;
          if (oldest === undefined) break;
          entries.delete(oldest);
        }
      }
      return data;
    },
    (error: unknown) => {
      if (inFlight.get(key) === promise) inFlight.delete(key);
      throw error;
    }
  );
  inFlight.set(key, promise);
  return promise;
}

if (typeof window !== "undefined") {
  window.addEventListener(SCHOOL_SESSION_CHANGED, clearLibraryCache);
  window.addEventListener(SCHOOL_SESSION_EXPIRED, clearLibraryCache);
  window.addEventListener("storage", (event) => {
    if (event.key === null || event.key === "token" || event.key === "logged_in_user") {
      clearLibraryCache();
    }
  });
}
