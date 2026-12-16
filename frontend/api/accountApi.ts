// api/accountApi.ts
// The signed-in user's own account, for every role (header menu: My Profile,
// Change Password, Settings). The server takes the user from the login
// session; no user id is ever sent from the browser.
import apiClient from "./apiClient";

type ApiResponse<T> = { success: boolean; message?: string; data: T };

export type MyAccount = {
  id: string;
  username: string;
  full_name: string;
  email: string;
  phone: string | null;
  created_at: string;
  last_login_at: string | null;
  password_changed_at: string | null;
  campus: { id: string; name: string } | null;
  school: { id: string; name: string; school_code: string };
  roles: { code: string; name: string }[];
  preferences: { session_timeout_mins: number | null };
  active_sessions: number;
};

export type MyAccountUpdate = Partial<{ full_name: string; email: string; phone: string | null }>;

// Same rule as the server (account.validation.ts)
export const MIN_PASSWORD_LENGTH = 12;
export const SESSION_TIMEOUT_CHOICES = [15, 30, 60, 120] as const;

// Fired after the auto-logout setting changes, so the idle timer picks it up.
export const ACCOUNT_PREFERENCES_CHANGED = "erp:account-preferences-changed";

export async function getMyAccount(signal?: AbortSignal) {
  return (await apiClient.get<ApiResponse<MyAccount>>("/auth/account", { signal })).data;
}

export async function updateMyAccount(data: MyAccountUpdate) {
  return (await apiClient.patch<ApiResponse<MyAccount>>("/auth/account", data)).data;
}

export async function changeMyPassword(currentPassword: string, newPassword: string) {
  return (await apiClient.post<ApiResponse<{ password_changed_at: string; other_sessions_signed_out: number }>>(
    "/auth/account/password",
    { current_password: currentPassword, new_password: newPassword }
  )).data;
}

export async function updateMyPreferences(sessionTimeoutMins: number | null) {
  const data = (await apiClient.put<ApiResponse<{ session_timeout_mins: number | null }>>(
    "/auth/account/preferences",
    { session_timeout_mins: sessionTimeoutMins }
  )).data;
  window.dispatchEvent(new Event(ACCOUNT_PREFERENCES_CHANGED));
  return data;
}

export async function signOutOtherDevices() {
  return (await apiClient.post<ApiResponse<{ signed_out: number }>>("/auth/account/sessions/revoke-others", {})).data;
}

export function formatDateTime(value: string | null) {
  if (!value) return "Never";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}
