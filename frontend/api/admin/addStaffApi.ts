// ======================================================================
// ADD STAFF feature (non-teaching staff: accountant, librarian, driver...)
// All files of this feature:
//   Frontend page : frontend/src/pages/admin/addStaff.tsx      (route /admin/add-staff)
//   Frontend API  : frontend/api/addStaffApi.ts
//   Backend route : backend/src/routes/addStaff.routes.ts (API /api/admin/add-staff)
//   Controller    : backend/src/controllers/admin/addStaff.controller.ts
//   Service       : backend/src/services/addStaff.service.ts
//   Validation    : backend/src/validations/addStaff.validation.ts
// ======================================================================

// api/addStaffApi.ts
// Admin > Staff backend calls (/api/admin/add-staff).
// Non-teaching staff: accountant, librarian, driver, peon, ...
// Saved in: staff (record) + users / user_roles (login, only for roles with a dashboard).

import apiClient from "../common/apiClient";
import { schoolAuthFetch } from "../../src/utils/schoolAuth";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type StaffStatus = "active" | "inactive" | "on_leave";
export type StaffGender = "male" | "female" | "other";
// "accountant" / "librarian" (fixed, with dashboard login), or the name of one
// of the school's own roles from the database, e.g. "Driver"
export type StaffRole = string;

export type ApiStaff = {
  id: string;
  employee_id: string;
  staff_role: StaffRole;
  staff_role_label: string;
  has_dashboard: boolean;
  first_name: string;
  last_name: string;
  gender: StaffGender | null;
  date_of_birth: string | null;
  blood_group: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  designation: string | null;
  department: string | null;
  qualification: string | null;
  joining_date: string | null;
  status: StaffStatus;
  photo_id: string | null;
  login: {
    user_id: string;
    username: string;
    status: string;
    last_login_at: string | null;
  } | null;
};

export type StaffInput = {
  first_name: string;
  last_name: string | null;
  gender: StaffGender;
  date_of_birth: string;
  blood_group: string | null;
  phone: string;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  emergency_contact_phone: string | null;
  department: string | null;
  qualification: string | null;
  joining_date: string;
  status: StaffStatus;
  // undefined = keep, null = remove, data URL = new photo
  photo?: string | null;
};

export type StaffCredentials = {
  username: string;
  password: string | null;
  generated: boolean;
};

export type StaffFilters = {
  search?: string;
  status?: StaffStatus;
  staff_role?: StaffRole;
  gender?: StaffGender;
  page?: number;
  limit?: number;
};

export type StaffListResult = {
  staff: ApiStaff[];
  stats: { total: number; active: number; with_login: number; inactive: number };
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export type Option<T extends string = string> = { value: T; label: string };

export type StaffFormOptions = {
  // Accountant + Librarian first (id null, fixed), then the school's roles
  // from the database (staff_lookup_values) with their id
  staff_roles: (Option<StaffRole> & { id: string | null; has_dashboard: boolean })[];
  genders: Option<StaffGender>[];
  statuses: Option<StaffStatus>[];
  blood_groups: string[];
  // India's 28 states + 8 union territories (State dropdown)
  states: string[];
};

function toQuery(filters: StaffFilters): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}

export async function getStaffList(filters: StaffFilters = {}) {
  const res = await apiClient.get<ApiResponse<StaffListResult>>(
    `/admin/add-staff${toQuery(filters)}`
  );
  return res.data;
}

// All staff matching the filters (for Export CSV)
export async function getAllStaff(filters: StaffFilters = {}) {
  const all: ApiStaff[] = [];
  let page = 1;
  let totalPages: number;

  do {
    const data = await getStaffList({ ...filters, page, limit: 100 });
    all.push(...data.staff);
    totalPages = data.pagination.totalPages;
    page += 1;
  } while (page <= totalPages);

  return all;
}

export async function createStaff(input: StaffInput & { staff_role: StaffRole }) {
  const res = await apiClient.post<
    ApiResponse<{ staff: ApiStaff; credentials: StaffCredentials | null }>
  >("/admin/add-staff", input);
  return res.data;
}

export async function updateStaff(id: string, input: Partial<StaffInput>) {
  const res = await apiClient.patch<ApiResponse<ApiStaff>>(
    `/admin/add-staff/${id}`,
    input
  );
  return res.data;
}

export async function updateStaffStatus(id: string, status: StaffStatus) {
  const res = await apiClient.patch<ApiResponse<ApiStaff>>(
    `/admin/add-staff/${id}/status`,
    { status }
  );
  return res.data;
}

export async function resetStaffPassword(id: string) {
  const res = await apiClient.post<ApiResponse<StaffCredentials>>(
    `/admin/add-staff/${id}/reset-password`,
    {}
  );
  return res.data;
}

export async function deleteStaff(id: string) {
  await apiClient.delete<ApiResponse<null>>(`/admin/add-staff/${id}`);
}

// Photo needs the auth header, so it is loaded as a blob
export async function fetchStaffPhoto(id: string): Promise<Blob | null> {
  const res = await schoolAuthFetch(`${API_BASE_URL}/admin/add-staff/${id}/photo`);
  if (!res.ok) return null;
  return res.blob();
}

// Staff roles, genders, statuses and blood groups
export async function getStaffFormOptions() {
  const res = await apiClient.get<ApiResponse<StaffFormOptions>>(
    "/admin/add-staff/form-options"
  );
  return res.data;
}

// Adds a new staff role (e.g. "Driver") to the school's list in the database
export async function addStaffRole(name: string) {
  const res = await apiClient.post<ApiResponse<{ id: string; name: string }>>(
    "/admin/add-staff/roles",
    { name }
  );
  return res.data;
}
