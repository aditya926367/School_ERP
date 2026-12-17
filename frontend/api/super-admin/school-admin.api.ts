import {
  superAdminRequest,
} from "./auth.api";
import type {
  SchoolAdminApiRecord,
  SchoolAdminApiStatus,
  SchoolAdminListQuery,
  SchoolAdminListResponse,
  CreateSchoolAdminPayload,
  UpdateSchoolAdminPayload,
  SchoolAdminStatusResponse,
  SchoolAdminPasswordResetResponse,
  SchoolAdminSessionResponse,
} from "../../src/superadminportal/super-admin/types/school-admin-api.types";
const BASE = "/school-admins";
function adminPath(id: string): string {
  return `${BASE}/${encodeURIComponent(id)}`;
}
// ==========================================
// 1. GET SCHOOL ADMINISTRATORS
// ==========================================
export function getSchoolAdmins(
  query: SchoolAdminListQuery = {},
  signal?: AbortSignal
): Promise<SchoolAdminListResponse> {
  const params = new URLSearchParams();
  if (query.school_id) {
    params.set("school_id", query.school_id);
  }
  if (query.search?.trim()) {
    params.set("search", query.search.trim());
  }
  if (query.status) {
    params.set("status", query.status);
  }
  params.set(
    "page",
    String(query.page ?? 1)
  );
  params.set(
    "limit",
    String(query.limit ?? 20)
  );
  return superAdminRequest<SchoolAdminListResponse>(
    `${BASE}?${params.toString()}`,
    {
      method: "GET",
      signal,
    }
  );
}
// ==========================================
// 2. CREATE SCHOOL ADMINISTRATOR
// ==========================================
export function createSchoolAdmin(
  payload: CreateSchoolAdminPayload
): Promise<SchoolAdminApiRecord> {
  return superAdminRequest<SchoolAdminApiRecord>(
    BASE,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}
// ==========================================
// 3. GET ADMINISTRATOR DETAILS
// ==========================================
export function getSchoolAdminById(
  id: string,
  signal?: AbortSignal
): Promise<SchoolAdminApiRecord> {
  return superAdminRequest<SchoolAdminApiRecord>(
    adminPath(id),
    {
      method: "GET",
      signal,
    }
  );
}
// ==========================================
// 4. UPDATE ADMINISTRATOR
// ==========================================
export function updateSchoolAdmin(
  id: string,
  payload: UpdateSchoolAdminPayload
): Promise<SchoolAdminApiRecord> {
  return superAdminRequest<SchoolAdminApiRecord>(
    adminPath(id),
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}
// ==========================================
// 5. UPDATE ADMINISTRATOR STATUS
// ==========================================
export function updateSchoolAdminStatus(
  id: string,
  status: SchoolAdminApiStatus
): Promise<SchoolAdminStatusResponse> {
  return superAdminRequest<SchoolAdminStatusResponse>(
    `${adminPath(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
}
// ==========================================
// 6. RESET ADMINISTRATOR PASSWORD
// ==========================================
export function resetSchoolAdminPassword(
  id: string,
  password: string
): Promise<SchoolAdminPasswordResetResponse> {
  return superAdminRequest<SchoolAdminPasswordResetResponse>(
    `${adminPath(id)}/reset-password`,
    {
      method: "POST",
      body: JSON.stringify({ password }),
    }
  );
}
// ==========================================
// 7. REVOKE ADMINISTRATOR SESSIONS
// ==========================================
export function revokeSchoolAdminSessions(
  id: string
): Promise<SchoolAdminSessionResponse> {
  return superAdminRequest<SchoolAdminSessionResponse>(
    `${adminPath(id)}/revoke-sessions`,
    {
      method: "POST",
    }
  );
}