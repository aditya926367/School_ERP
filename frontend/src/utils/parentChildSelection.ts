// Parent portal: the children list and the selected child, shared by every
// Parent page (V1.1: built on the shared read cache, utils/parentDataCache.ts).
// - The list always comes from the server for the signed-in parent
//   (GET /api/parent/children); a cached copy is shown only while the server
//   is asked again (children are revalidated on every page). If that check
//   fails for a network or server reason, the cached list stays (until it
//   expires) with a "could not confirm" note; an authorization failure
//   (401/403/404) is never hidden: the list, the remembered child and the
//   children's cached data are dropped (see parentDataCache.ts).
// - The selected child id is remembered per school + user (LocalStorage holds
//   only that id). It is used only if the server list contains it; otherwise
//   the primary (first) child is used. A single child is selected
//   automatically. Logout clears it (see clearSchoolSession).
// - The choice is only a preference: every API call is checked on the
//   server against the parent's own guardian links.
// - The display campus in the header is not used to filter children.
import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  getParentCalendar,
  getParentChildren,
  type ParentCalendar,
  type ParentChildSummary,
} from "../../api/parent/parentPortalApi";
import {
  CHILD_KEY_PREFIX,
  PARENT_POLICIES,
  isParentAuthFailure,
  onParentAccessRevoked,
  parentAccountKey,
  useParentResource,
} from "./parentDataCache";

export { parentAccountKey } from "./parentDataCache";
export { useParentResource, PARENT_POLICIES } from "./parentDataCache";

export { CHILD_KEY_PREFIX } from "./parentDataCache";

// The child to show: the remembered one if the server list still has it,
// else the first (primary) child, else none.
export function resolveChild(children: ParentChildSummary[], stored: string | null) {
  if (stored && children.some((child) => child.id === stored)) return stored;
  return children[0]?.id ?? "";
}

// ---------- remembered selection (one id per account) ----------

const selectionListeners = new Set<() => void>();
// The cache removed the remembered child after an authorization failure
onParentAccessRevoked(() => selectionListeners.forEach((fn) => fn()));

function readStored(): string {
  const account = parentAccountKey();
  if (!account) return "";
  try {
    return localStorage.getItem(CHILD_KEY_PREFIX + account) ?? "";
  } catch {
    return "";
  }
}

function writeStored(childId: string) {
  const account = parentAccountKey();
  if (!account) return;
  try {
    localStorage.setItem(CHILD_KEY_PREFIX + account, childId);
  } catch {
    // storage blocked: the choice lasts until the page is closed
  }
  selectionListeners.forEach((fn) => fn());
}

function subscribeSelection(onChange: () => void) {
  selectionListeners.add(onChange);
  // Another tab changed the selection (or the signed-in account)
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith(CHILD_KEY_PREFIX) || event.key === "logged_in_user") onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    selectionListeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

const loadChildren = (signal: AbortSignal) => getParentChildren(signal);
const loadCalendar = (signal: AbortSignal) => getParentCalendar(signal);

export function useParentChildren() {
  const list = useParentResource<ParentChildSummary[]>("children", PARENT_POLICIES.children, [], loadChildren);
  const stored = useSyncExternalStore(subscribeSelection, readStored);
  // Never keep showing the list after an authorization failure
  const authFailure = isParentAuthFailure(list.error);
  const children = authFailure ? null : list.data;
  const selectedId = children ? resolveChild(children, stored) : "";

  // Remember the resolved child (first visit, or a remembered id that is no
  // longer linked)
  useEffect(() => {
    if (children && selectedId && selectedId !== stored) writeStored(selectedId);
  }, [children, selectedId, stored]);

  const select = useCallback(
    (childId: string) => {
      // Only a child from the server's list for this account can be chosen
      if (children?.some((child) => child.id === childId)) writeStored(childId);
    },
    [children]
  );

  return {
    loading: list.loading,
    // No list to show: the error replaces the page
    error: children ? null : list.error,
    // A list is shown but could not be confirmed now (network or server
    // error, never an authorization failure): shown as a note with Retry
    refreshError: children && list.error && !list.pending ? list.error : null,
    refreshing: list.refreshing,
    pending: list.pending,
    children,
    selectedId,
    selected: children?.find((child) => child.id === selectedId) ?? null,
    select,
    retry: list.retry,
  };
}

export function useParentCalendar() {
  const cal = useParentResource<ParentCalendar>("calendar", PARENT_POLICIES.calendar, [], loadCalendar);
  return { calendar: cal.data, error: cal.data ? null : cal.error, retry: cal.retry, pending: cal.pending };
}
