export type SchoolApiStatus =
  | "active"
  | "inactive";
export interface SchoolApiRecord {
  id: string;
  organization_id: string | null;
  school_code: string;
  name: string;
  legal_name: string | null;
  school_type_id: string | null;
  education_board_id: string | null;
  affiliation_number: string | null;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string;
  timezone: string;
  currency: string;
  status: SchoolApiStatus;
  created_at: string;
  updated_at: string;
  organization_name?: string | null;
  school_type_name?: string | null;
  education_board_name?: string | null;
  total_students?: number;
  total_teachers?: number;
}
export interface SchoolProfilePayload {
  name: string;
  school_type_id: string;
  education_board_id: string;
  legal_name?: string | null;
  affiliation_number?: string | null;
  contact_person: string;
  email: string;
  phone: string;
  website?: string | null;
  address: string;
  city: string;
  state: string;
  postal_code: string;
}
export interface SchoolAdminPayload {
  full_name: string;
  username: string;
  email: string;
  password: string;
}
export interface CreateSchoolPayload
  extends SchoolProfilePayload {
  organization_id: string;
  school_code?: string;
  admin: SchoolAdminPayload;
}
export type UpdateSchoolPayload =
  Partial<SchoolProfilePayload>;
export interface SchoolAdministrator {
  id: string;
  username: string;
  full_name: string;
  email: string;
  status?: string;
}
export interface SchoolCampus {
  id: string;
  campus_code?: string;
  name: string;
  address?: string | null;
  is_main?: boolean;
}
export interface SchoolAcademicYear {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  status: string;
}
export interface CreateSchoolResponse {
  school: SchoolApiRecord;
  administrator: SchoolAdministrator;
  main_campus: SchoolCampus;
  roles_initialized: number;
  features_initialized?: number;
  enabled_features?: number;
  setup_required: boolean;
  next_setup: string[];
}
export interface SchoolDetailsResponse {
  school: SchoolApiRecord;
  administrators: SchoolAdministrator[];
  campuses: SchoolCampus[];
  academic_years: SchoolAcademicYear[];
}
export interface SchoolListResponse {
  records: SchoolApiRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
export interface SchoolListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: SchoolApiStatus;
  organization_id?: string;
}
export interface SchoolStatusResponse {
  changed: boolean;
  school: SchoolApiRecord;
  revoked_sessions?: number;
}