export type SchoolAdminApiStatus =
  | "active"
  | "inactive";
export interface SchoolAdminApiRecord {
  id: string;
  school_id: string;
  campus_id: string | null;
  full_name: string;
  username: string;
  email: string | null;
  phone: string | null;
  status: string;
  created_at: string;
  updated_at: string | null;
  last_login_at: string | null;
  password_changed_at: string | null;
  schools: {
    id: string;
    name: string;
    school_code: string;
    status: string;
  };
  campuses: {
    id: string;
    name: string;
    campus_code: string;
  } | null;
}
export interface SchoolAdminListQuery {
  school_id?: string;
  search?: string;
  status?: SchoolAdminApiStatus;
  page?: number;
  limit?: number;
}
export interface SchoolAdminSummary {
  total_admins: number;
  active_admins: number;
  inactive_admins: number;
  assigned_schools: number;
}
export interface SchoolAdminPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
export interface SchoolAdminListResponse {
  records: SchoolAdminApiRecord[];
  summary: SchoolAdminSummary;
  pagination: SchoolAdminPagination;
}
export interface CreateSchoolAdminPayload {
  school_id: string;
  full_name: string;
  username: string;
  email: string;
  password: string;
  phone?: string | null;
  campus_id?: string | null;
}
export interface UpdateSchoolAdminPayload {
  full_name?: string;
  username?: string;
  email?: string;
  phone?: string | null;
  campus_id?: string | null;
}
export interface SchoolAdminStatusResponse {
  changed: boolean;
  administrator: SchoolAdminApiRecord;
  revoked_sessions: number;
}
export interface SchoolAdminPasswordResetResponse {
  administrator_id: string;
  password_reset: boolean;
  revoked_sessions: number;
}
export interface SchoolAdminSessionResponse {
  administrator_id: string;
  revoked_sessions: number;
}