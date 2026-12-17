// api/userApi.ts
// Admin > Users backend calls (/api/admin/users, /api/admin/roles).
// Saved in: users, user_roles.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type UserStatus = "active" | "inactive";

export type Role = {
  id: string;
  role_code: string;
  role_name: string;
  description: string | null;
  is_system_role: boolean;
  created_at: string;
};

export type UserAccount = {
  id: string;
  campus_id: string | null;
  username: string;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  status: UserStatus | string;
  last_login_at: string | null;
  created_at: string;
  updated_at: string | null;
  user_roles: {
    assigned_at: string;
    roles: { id: string; role_code: string; role_name: string };
  }[];
};

export type UserFilters = {
  search?: string;
  status?: UserStatus;
  role_id?: string;
  page?: number;
  limit?: number;
};

export type UserList = {
  users: UserAccount[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export type UserInput = {
  username: string;
  full_name: string;
  email: string;
  phone?: string | null;
};

function toQuery(filters: UserFilters): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}

export async function getRoles() {
  const res = await apiClient.get<ApiResponse<Role[]>>("/admin/roles");
  return res.data;
}

export async function getUsers(filters: UserFilters = {}) {
  const res = await apiClient.get<ApiResponse<UserList>>(`/admin/users${toQuery(filters)}`);
  return res.data;
}

// Number of accounts matching the filters (one row fetched)
export async function countUsers(filters: Omit<UserFilters, "page" | "limit"> = {}) {
  const data = await getUsers({ ...filters, limit: 1 });
  return data.pagination.total;
}

export async function createUser(input: UserInput & { password: string; role_ids: string[] }) {
  const res = await apiClient.post<ApiResponse<UserAccount>>("/admin/users", input);
  return res.data;
}

export async function updateUser(id: string, input: Partial<UserInput>) {
  const res = await apiClient.patch<ApiResponse<UserAccount>>(`/admin/users/${id}`, input);
  return res.data;
}

export async function updateUserStatus(id: string, status: UserStatus) {
  const res = await apiClient.patch<ApiResponse<UserAccount>>(`/admin/users/${id}/status`, { status });
  return res.data;
}

export async function updateUserRoles(id: string, roleIds: string[]) {
  const res = await apiClient.patch<ApiResponse<UserAccount>>(`/admin/users/${id}/roles`, { role_ids: roleIds });
  return res.data;
}

export async function resetUserPassword(id: string, password: string) {
  const res = await apiClient.patch<ApiResponse<unknown>>(`/admin/users/${id}/reset-password`, { password });
  return res.data;
}
