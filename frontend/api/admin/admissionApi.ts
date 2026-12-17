// api/admissionApi.ts
// Admin > Admissions backend calls (/api/admin/admissions).
// Saved in: admissions (and students + student_enrollments when converted).

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type AdmissionStatus =
  | "submitted"
  | "under_review"
  | "approved"
  | "rejected"
  | "converted"
  | "withdrawn";

export type Admission = {
  id: string;
  application_no: string;
  academic_year_id: string | null;
  applicant_name: string;
  date_of_birth: string | null;
  applying_for_class: string | null;
  parent_name: string | null;
  parent_phone: string | null;
  parent_email: string | null;
  application_date: string;
  status: AdmissionStatus;
  remarks: string | null;
  student_id: string | null;
  created_at: string;
  academic_years: { id: string; name: string } | null;
  students: {
    id: string;
    admission_no: string;
    first_name: string;
    last_name: string | null;
  } | null;
};

export type AdmissionInput = {
  application_no: string;
  academic_year_id?: string | null;
  applicant_name: string;
  date_of_birth?: string | null;
  applying_for_class?: string | null;
  parent_name?: string | null;
  parent_phone?: string | null;
  parent_email?: string | null;
  remarks?: string | null;
};

export type AdmissionFilters = {
  search?: string;
  status?: AdmissionStatus;
  page?: number;
  limit?: number;
};

export type AdmissionList = {
  admissions: Admission[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export type ConvertAdmissionInput = {
  admission_no: string;
  first_name: string;
  last_name?: string | null;
  date_of_birth?: string | null;
  gender?: "male" | "female" | "other" | null;
  enrollment: {
    academic_year_id: string;
    class_id: string;
    section_id: string;
    roll_no?: string | null;
  };
};

const BASE = "/admin/admissions";

function toQuery(filters: AdmissionFilters): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}

export async function getAdmissions(filters: AdmissionFilters = {}) {
  const res = await apiClient.get<ApiResponse<AdmissionList>>(`${BASE}${toQuery(filters)}`);
  return res.data;
}

// Number of applications with a status (uses the list total, one row fetched)
export async function countAdmissions(status?: AdmissionStatus) {
  const data = await getAdmissions({ status, limit: 1 });
  return data.pagination.total;
}

export async function createAdmission(input: AdmissionInput) {
  const res = await apiClient.post<ApiResponse<Admission>>(BASE, input);
  return res.data;
}

export async function updateAdmission(id: string, input: Partial<AdmissionInput>) {
  const res = await apiClient.patch<ApiResponse<Admission>>(`${BASE}/${id}`, input);
  return res.data;
}

export async function updateAdmissionStatus(
  id: string,
  status: Exclude<AdmissionStatus, "converted">,
  remarks?: string | null
) {
  const res = await apiClient.patch<ApiResponse<Admission>>(`${BASE}/${id}/status`, {
    status,
    ...(remarks !== undefined ? { remarks } : {}),
  });
  return res.data;
}

// Creates the student record and enrolls them; only for approved applications
export async function convertAdmission(id: string, input: ConvertAdmissionInput) {
  const res = await apiClient.post<ApiResponse<unknown>>(`${BASE}/${id}/convert`, input);
  return res.data;
}
