// src/utils/schoolAuth.ts
// School login against the backend (POST /api/auth/login).
// Credentials are the ones the super admin created (stored in the `users` table).

import type { UserRole } from "./currentUser";
import { API_BASE_URL } from "../config/api";

const LAST_SCHOOL_CODE_KEY = "last_school_code";

export type SchoolUser = {
  id: string;
  username: string;
  fullName: string;
  email: string;
  roles: string[];
  schoolId: string;
  schoolCode: string;
  schoolName: string;
};

type LoginResponse = {
  success: boolean;
  message: string;
  data?: {
    accessToken: string;
    user: SchoolUser;
  };
};

// Backend role codes -> frontend dashboard roles.
const ROLE_MAP: Record<string, UserRole> = {
  admin: "admin",
  teacher: "teacher",
  student: "student",
  parent: "parent",
  accountant: "accountant",
  librarian: "library",
  library: "library",
};

// If a user has several roles, open the most privileged dashboard.
const ROLE_PRIORITY: UserRole[] = [
  "admin",
  "accountant",
  "library",
  "teacher",
  "parent",
  "student",
];

export const DASHBOARD_ROUTES: Record<UserRole, string> = {
  admin: "/admindashboard",
  teacher: "/teacherdashboard",
  student: "/studentdashboard",
  parent: "/parentdashboard",
  library: "/librarydashboard",
  accountant: "/accountantDashboard",
  certificate: "/admindashboard",
};

export function pickPrimaryRole(roles: string[]): UserRole | null {
  const mapped = roles
    .map((r) => ROLE_MAP[r.toLowerCase()])
    .filter((r): r is UserRole => Boolean(r));

  return ROLE_PRIORITY.find((r) => mapped.includes(r)) ?? null;
}

export function getLastSchoolCode(): string {
  return localStorage.getItem(LAST_SCHOOL_CODE_KEY) || "";
}

export function getAccessToken(): string | null {
  return localStorage.getItem("token");
}

export async function schoolLogin(
  schoolCode: string,
  username: string,
  password: string
): Promise<{ user: SchoolUser; role: UserRole }> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include", // receive the HTTP-only refresh token cookie
      body: JSON.stringify({
        schoolCode: schoolCode.trim(),
        username: username.trim(),
        password,
      }),
    });
  } catch {
    throw new Error("Unable to reach the server. Please try again.");
  }

  const body = (await response.json().catch(() => null)) as LoginResponse | null;

  if (!response.ok || !body?.success || !body.data) {
    throw new Error(
      body?.message ||
        (response.status === 429
          ? "Too many login attempts. Please try again later."
          : "Login failed. Please try again.")
    );
  }

  const { accessToken, user } = body.data;
  const role = pickPrimaryRole(user.roles);

  if (!role) {
    throw new Error("Your account has no role assigned. Contact your administrator.");
  }

  // Clear any old demo session and old browser-only page data first.
  localStorage.removeItem("demoLoggedIn");
  removeOldBrowserOnlyData();

  localStorage.setItem("token", accessToken);
  localStorage.setItem("role", role);
  localStorage.setItem("username", user.username);
  localStorage.setItem(LAST_SCHOOL_CODE_KEY, user.schoolCode);
  localStorage.setItem(
    "logged_in_user",
    JSON.stringify({
      id: user.id,
      role,
      roles: user.roles,
      name: user.fullName,
      username: user.username,
      email: user.email,
      schoolId: user.schoolId,
      schoolCode: user.schoolCode,
      schoolName: user.schoolName,
    })
  );
  window.dispatchEvent(new Event(SCHOOL_SESSION_CHANGED));

  return { user, role };
}

/* ------------------------------------------------------------------ */
/* Session handling (same idea as the super admin session)             */
/*  - access token (15m) lives in localStorage                         */
/*  - refresh token lives in an HTTP-only cookie (user_sessions table) */
/*  - when the access token expires we silently refresh it once        */
/* ------------------------------------------------------------------ */

// Fired when the server session is gone (expired, revoked, user/school disabled).
export const SCHOOL_SESSION_EXPIRED = "erp:school-session-expired";

// Fired in this tab whenever the stored session is set or cleared (login,
// logout, expiry). The browser "storage" event only reaches other tabs, so
// pages that hold protected data listen to this one for same-tab changes.
export const SCHOOL_SESSION_CHANGED = "erp:school-session-changed";

export class SchoolAuthError extends Error {
  public readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "SchoolAuthError";
    this.status = status;
  }
}

export function clearSchoolSession(): void {
  localStorage.removeItem("token");
  localStorage.removeItem("role");
  localStorage.removeItem("username");
  localStorage.removeItem("logged_in_user");
  localStorage.removeItem("demoLoggedIn");
  // Remembered header campus and Parent selected child of any account
  // (see utils/campusSelection.ts and utils/parentChildSelection.ts)
  for (let i = localStorage.length - 1; i >= 0; i -= 1) {
    const key = localStorage.key(i);
    if (key?.startsWith("erp:selected_campus:") || key?.startsWith("erp:parent_selected_child:")) {
      localStorage.removeItem(key);
    }
  }
  removeOldBrowserOnlyData();
  window.dispatchEvent(new Event(SCHOOL_SESSION_CHANGED));
}

// Data the old Parent / Student pages kept only in this browser (not scoped
// to an account). Those pages now read the server, so it is dropped.
const OLD_BROWSER_ONLY_KEYS = [
  "schoolerp:pages_parent_messages_tsx:conversations",
  "schoolerp:pages_student_messages_tsx:messages",
  "schoolerp:pages_student_announcements_tsx:announcements",
];

// Profile and settings used to be kept only in this browser
// ("profile_<role>:...", "settings_<role>"); they now live on the server.
const OLD_BROWSER_ONLY_PREFIXES = ["profile_", "settings_"];

function removeOldBrowserOnlyData(): void {
  for (const key of OLD_BROWSER_ONLY_KEYS) localStorage.removeItem(key);
  for (const key of Object.keys(localStorage)) {
    if (OLD_BROWSER_ONLY_PREFIXES.some((prefix) => key.startsWith(prefix))) localStorage.removeItem(key);
  }
}

function expireSession(): void {
  clearSchoolSession();
  window.dispatchEvent(new Event(SCHOOL_SESSION_EXPIRED));
}

let refreshInFlight: Promise<string | null> | null = null;

// Gets a new access token using the refresh cookie.
// Returns null when the session is no longer valid; throws on network/server errors.
export function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  const tokenBefore = getAccessToken();

  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        cache: "no-store",
      });

      if (response.status === 401) {
        // Another tab may have rotated the refresh token a moment ago.
        const tokenNow = getAccessToken();
        return tokenNow && tokenNow !== tokenBefore ? tokenNow : null;
      }

      const body = await response.json().catch(() => null);
      const accessToken: unknown = body?.data?.accessToken;

      if (!response.ok || typeof accessToken !== "string") {
        throw new SchoolAuthError(
          body?.message || "Unable to refresh session",
          response.status
        );
      }

      localStorage.setItem("token", accessToken);
      return accessToken;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

// fetch() with the access token attached. On 401 it refreshes the token once
// and retries; if the session cannot be refreshed it logs the user out.
export async function schoolAuthFetch(
  url: string,
  init: RequestInit = {}
): Promise<Response> {
  const send = (token: string | null) => {
    const headers = new Headers(init.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return fetch(url, { ...init, headers, credentials: "include" });
  };

  let token = getAccessToken();

  // No access token yet (e.g. new tab): try the refresh cookie first.
  if (!token) {
    token = await refreshAccessToken();
    if (!token) {
      expireSession();
      return send(null);
    }
  }

  const response = await send(token);
  if (response.status !== 401) return response;

  const newToken = await refreshAccessToken();
  if (!newToken) {
    expireSession();
    return response;
  }

  const retried = await send(newToken);
  if (retried.status === 401) expireSession();
  return retried;
}

// Checks the session with the server (GET /auth/me) and refreshes local user data.
export async function getSchoolProfile(signal?: AbortSignal): Promise<SchoolUser> {
  const response = await schoolAuthFetch(`${API_BASE_URL}/auth/me`, {
    cache: "no-store",
    signal,
  });

  const body = await response.json().catch(() => null);

  if (!response.ok || !body?.success || !body.data) {
    throw new SchoolAuthError(body?.message || "Session check failed", response.status);
  }

  const user = body.data as SchoolUser;
  const role = pickPrimaryRole(user.roles);

  if (!role) {
    expireSession();
    throw new SchoolAuthError("No role assigned", 401);
  }

  localStorage.setItem("role", role);
  localStorage.setItem("username", user.username);
  localStorage.setItem(
    "logged_in_user",
    JSON.stringify({
      id: user.id,
      role,
      roles: user.roles,
      name: user.fullName,
      username: user.username,
      email: user.email,
      schoolId: user.schoolId,
      schoolCode: user.schoolCode,
      schoolName: user.schoolName,
    })
  );

  return user;
}

// Revokes the server session (refresh cookie) and clears local data.
export async function schoolLogout(): Promise<void> {
  try {
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
  } catch {
    // Ignore network errors: local data is cleared anyway.
  }

  clearSchoolSession();
}
