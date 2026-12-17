import { trackRequest } from "../../src/utils/requestActivity";
const API_BASE = (
  import.meta.env.VITE_SUPER_ADMIN_API_URL ||
  (
    import.meta.env.DEV
      ? "http://localhost:5000/api/super-admin"
      : "/api/super-admin"
  )
).replace(/\/+$/, "");
export const SUPER_ADMIN_SESSION_EXPIRED =
  "erp:super-admin-session-expired";
export interface SuperAdminUser {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: "super_admin";
}
export class SuperAdminApiError extends Error {
  public readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "SuperAdminApiError";
    this.status = status;
  }
}
interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}
export function superAdminRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const result = sendRequest<T>(path, options);
  return path === "/profile" ? result : trackRequest(result);
}

async function sendRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (options.body) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(
    `${API_BASE}${path}`,
    {
      ...options,
      headers,
      credentials: "include",
      cache: "no-store",
    }
  );
  if (response.status === 401 && path !== "/login") {
    window.dispatchEvent(
      new Event(SUPER_ADMIN_SESSION_EXPIRED)
    );
  }
  const payload: ApiResponse<T> | null =
    await response.json().catch(() => null);
  if (!response.ok || payload?.success !== true) {
    throw new SuperAdminApiError(
      payload?.message || "Request failed",
      response.status
    );
  }
  return payload.data;
}
export const SUPER_ADMIN_AUTH_API = {
  LOGIN: "/login",
  PROFILE: "/profile",
  LOGOUT: "/logout",
  LOGOUT_ALL: "/logout-all",
} as const;
export function loginSuperAdmin(
  username: string,
  password: string
) {
  return superAdminRequest<{
    user: SuperAdminUser;
    expires_at: string;
  }>(
    SUPER_ADMIN_AUTH_API.LOGIN,
    {
      method: "POST",
      body: JSON.stringify({
        username: username.trim(),
        password,
      }),
    }
  );
}
export async function getSuperAdminProfile(
  signal?: AbortSignal
): Promise<SuperAdminUser> {
  const user =
    await superAdminRequest<SuperAdminUser>(
      SUPER_ADMIN_AUTH_API.PROFILE,
      signal ? { signal } : {}
    );
  if (!user?.id || user.role !== "super_admin") {
    throw new SuperAdminApiError(
      "Invalid Super Admin session",
      401
    );
  }
  return user;
}
export async function logoutSuperAdmin(
  allDevices = false
): Promise<void> {
  try {
    await superAdminRequest(
      allDevices
        ? SUPER_ADMIN_AUTH_API.LOGOUT_ALL
        : SUPER_ADMIN_AUTH_API.LOGOUT,
      { method: "POST" }
    );
  } catch (error) {
    if (
      error instanceof SuperAdminApiError &&
      error.status === 401
    ) {
      return;
    }
    throw error;
  }
}
