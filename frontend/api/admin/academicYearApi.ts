// api/academicYearApi.ts
// Academic years (table: academic_years) and their terms (table: academic_terms).
// Admin: /api/admin/academic-years

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type AcademicYearStatus = "planned" | "active" | "completed";

export type AcademicTerm = {
  id: string;
  academic_year_id: string;
  name: string;
  start_date: string; // ISO date-time from the API; use .slice(0, 10)
  end_date: string;
};

export type AcademicYear = {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  status: AcademicYearStatus | string;
  academic_terms: AcademicTerm[];
};

export type AcademicYearInput = {
  name: string;
  start_date: string; // "YYYY-MM-DD"
  end_date: string;
  status: AcademicYearStatus;
};

export type AcademicTermInput = {
  name: string;
  start_date: string;
  end_date: string;
};

const BASE = "/admin/academic-years";

// ---------- Years ----------

export async function getAcademicYears() {
  const res = await apiClient.get<ApiResponse<AcademicYear[]>>(BASE);
  return res.data;
}

export async function createAcademicYear(data: AcademicYearInput) {
  const res = await apiClient.post<ApiResponse<AcademicYear>>(BASE, data);
  return res.data;
}

export async function updateAcademicYear(id: string, data: Partial<AcademicYearInput>) {
  const res = await apiClient.patch<ApiResponse<AcademicYear>>(`${BASE}/${id}`, data);
  return res.data;
}

export async function setCurrentAcademicYear(id: string) {
  const res = await apiClient.patch<ApiResponse<AcademicYear>>(`${BASE}/${id}/set-current`, {});
  return res.data;
}

export async function deleteAcademicYear(id: string) {
  await apiClient.delete(`${BASE}/${id}`);
}

// ---------- Terms ----------

export async function createAcademicTerm(yearId: string, data: AcademicTermInput) {
  const res = await apiClient.post<ApiResponse<AcademicTerm>>(`${BASE}/${yearId}/terms`, data);
  return res.data;
}

export async function updateAcademicTerm(yearId: string, termId: string, data: AcademicTermInput) {
  const res = await apiClient.patch<ApiResponse<AcademicTerm>>(
    `${BASE}/${yearId}/terms/${termId}`,
    data
  );
  return res.data;
}

export async function deleteAcademicTerm(yearId: string, termId: string) {
  await apiClient.delete(`${BASE}/${yearId}/terms/${termId}`);
}
