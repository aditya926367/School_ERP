// Header campus selection.
// - The list comes from the server for the signed-in user (never from storage).
// - The chosen campus is remembered per school + user, so a refresh keeps it,
//   and another account never sees it. It is used only if the server list
//   still contains it; otherwise the server's default is used.
// - Logout removes every remembered campus (see clearSchoolSession).
// The choice is a display preference: every API still scopes data on the
// server from the user's own records.
import { useEffect, useState } from "react";
import { getCampusScope, type CampusScope } from "../../api/common/campusScopeApi";
import { SCHOOL_SESSION_CHANGED } from "./schoolAuth";

export const CAMPUS_KEY_PREFIX = "erp:selected_campus:";

function signedInKey(): string | null {
  try {
    const user = JSON.parse(localStorage.getItem("logged_in_user") || "{}");
    if (!user.id || !user.schoolId || !localStorage.getItem("token")) return null;
    return `${CAMPUS_KEY_PREFIX}${user.schoolId}:${user.id}`;
  } catch {
    return null;
  }
}

function readStored(key: string | null) {
  if (!key) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string | null, value: string) {
  if (!key) return;
  try {
    localStorage.setItem(key, value);
  } catch {
    // storage blocked: the choice lasts until the page is closed
  }
}

// The campus to show: the remembered one if the server still allows it,
// else the server's default (main campus, or the user's only campus).
export function resolveCampus(scope: CampusScope, stored: string | null) {
  const allowed = new Set(scope.campuses.map((campus) => campus.id));
  if (stored && allowed.has(stored)) return stored;
  if (scope.default_campus_id && allowed.has(scope.default_campus_id)) return scope.default_campus_id;
  return "";
}

type State = {
  key: string | null;
  scope: CampusScope | null;
  selected: string;
  error: boolean;
};

export function useCampusSelection() {
  const [state, setState] = useState<State>({ key: null, scope: null, selected: "", error: false });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const key = signedInKey();

    getCampusScope()
      .then((scope) => {
        if (!active || signedInKey() !== key) return;
        const selected = resolveCampus(scope, readStored(key));
        if (selected) writeStored(key, selected);
        setState({ key, scope, selected, error: false });
      })
      .catch(() => {
        if (active) setState({ key, scope: null, selected: "", error: true });
      });

    const onSessionChanged = () => setReloadKey((value) => value + 1);
    window.addEventListener(SCHOOL_SESSION_CHANGED, onSessionChanged);
    return () => {
      active = false;
      window.removeEventListener(SCHOOL_SESSION_CHANGED, onSessionChanged);
    };
  }, [reloadKey]);

  function select(campusId: string) {
    // Only a campus from the server's list for this user can be chosen
    if (!state.scope?.campuses.some((campus) => campus.id === campusId)) return;
    writeStored(state.key, campusId);
    setState((prev) => ({ ...prev, selected: campusId }));
  }

  // A different account than the one the list was loaded for: show nothing
  const current = state.key === signedInKey() ? state : null;

  return {
    loading: !current?.scope && !state.error,
    error: state.error,
    campuses: current?.scope?.campuses ?? [],
    canSwitch: current?.scope?.can_switch ?? false,
    selected: current?.selected ?? "",
    select,
  };
}
