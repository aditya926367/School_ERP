// api/teacherApi.ts
// Admin > Teachers backend calls (/api/admin/teachers).
// Saved in: users + user_roles (login), staff + teacher_profiles (teacher record).

import apiClient from "../common/apiClient";
import { schoolAuthFetch } from "../../src/utils/schoolAuth";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type TeacherStatus = "active" | "inactive" | "on_leave";
export type TeacherGender = "male" | "female" | "other";
export type EmploymentType = "full_time" | "part_time" | "contract";

export type ApiTeacher = {
  id: string;
  employee_id: string;
  first_name: string;
  last_name: string;
  gender: TeacherGender | null;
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
  subjects: string[];
  experience_years: number | null;
  joining_date: string | null;
  employment_type: EmploymentType | null;
  class_teacher: {
    section_id: string;
    section_name: string;
    class_id: string;
    class_name: string;
  } | null;
  status: TeacherStatus;
  photo_id: string | null;
  login: {
    user_id: string;
    username: string;
    status: string;
    last_login_at: string | null;
  } | null;
};

export type TeacherInput = {
  first_name: string;
  last_name: string;
  gender: TeacherGender;
  date_of_birth: string;
  blood_group: string | null;
  phone: string;
  email: string;
  address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone: string | null;
  designation: string;
  department: string;
  subjects: string[];
  qualification: string;
  experience_years: number;
  joining_date: string;
  employment_type: EmploymentType;
  class_teacher_section_id: string | null;
  status: TeacherStatus;
  // undefined = keep, null = remove, data URL = new photo
  photo?: string | null;
};

export type TeacherCredentials = {
  username: string;
  password: string | null;
  generated: boolean;
};

export type TeacherFilters = {
  search?: string;
  status?: TeacherStatus;
  gender?: TeacherGender;
  designation?: string;
  subject?: string;
  page?: number;
  limit?: number;
};

export type TeacherListResult = {
  teachers: ApiTeacher[];
  stats: { total: number; active: number; male: number; female: number };
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export type Option<T extends string = string> = { value: T; label: string };
export type NamedOption = { id: string; name: string };

// Everything the Add Teacher form's dropdowns show (all from the backend)
export type TeacherFormOptions = {
  designations: NamedOption[];
  departments: NamedOption[];
  qualifications: NamedOption[];
  subjects: { id: string; code: string; name: string }[];
  classes: {
    id: string;
    name: string;
    sections: {
      id: string;
      name: string;
      class_teacher_staff_id: string | null;
      class_teacher_name: string | null;
      // Active students in the current academic year (null = no current year set)
      student_count: number | null;
    }[];
  }[];
  current_academic_year: string | null;
  genders: Option<TeacherGender>[];
  statuses: Option<TeacherStatus>[];
  employment_types: Option<EmploymentType>[];
  blood_groups: string[];
};

export type OptionCategory = "designation" | "department" | "qualification" | "subject";

function toQuery(filters: TeacherFilters): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}

export async function getTeachers(filters: TeacherFilters = {}) {
  const res = await apiClient.get<ApiResponse<TeacherListResult>>(
    `/admin/teachers${toQuery(filters)}`
  );
  return res.data;
}

// All teachers matching the filters (for Export CSV / Print)
export async function getAllTeachers(filters: TeacherFilters = {}) {
  const all: ApiTeacher[] = [];
  let page = 1;
  let totalPages: number;

  do {
    const data = await getTeachers({ ...filters, page, limit: 100 });
    all.push(...data.teachers);
    totalPages = data.pagination.totalPages;
    page += 1;
  } while (page <= totalPages);

  return all;
}

export async function createTeacher(input: TeacherInput) {
  const res = await apiClient.post<
    ApiResponse<{ teacher: ApiTeacher; credentials: TeacherCredentials }>
  >("/admin/teachers", input);
  return res.data;
}

export async function updateTeacher(id: string, input: Partial<TeacherInput>) {
  const res = await apiClient.patch<ApiResponse<ApiTeacher>>(
    `/admin/teachers/${id}`,
    input
  );
  return res.data;
}

export async function updateTeacherStatus(id: string, status: TeacherStatus) {
  const res = await apiClient.patch<ApiResponse<ApiTeacher>>(
    `/admin/teachers/${id}/status`,
    { status }
  );
  return res.data;
}

export async function resetTeacherPassword(id: string) {
  const res = await apiClient.post<ApiResponse<TeacherCredentials>>(
    `/admin/teachers/${id}/reset-password`,
    {}
  );
  return res.data;
}

export async function deleteTeacher(id: string) {
  await apiClient.delete<ApiResponse<null>>(`/admin/teachers/${id}`);
}

// Photo needs the auth header, so it is loaded as a blob
export async function fetchTeacherPhoto(id: string): Promise<Blob | null> {
  const res = await schoolAuthFetch(`${API_BASE_URL}/admin/teachers/${id}/photo`);
  if (!res.ok) return null;
  return res.blob();
}

// Designations, departments, qualifications, subjects, classes/sections,
// genders, statuses, employment types and blood groups
export async function getTeacherFormOptions() {
  const res = await apiClient.get<ApiResponse<TeacherFormOptions>>(
    "/admin/teachers/form-options"
  );
  return res.data;
}

// Adds a new designation / department / qualification / subject to the school's list
export async function addTeacherOption(category: OptionCategory, name: string) {
  const res = await apiClient.post<ApiResponse<NamedOption & { code?: string }>>(
    `/admin/teachers/form-options/${category}`,
    { name }
  );
  return res.data;
}
