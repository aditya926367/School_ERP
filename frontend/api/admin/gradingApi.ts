// api/gradingApi.ts
// Admin > Grading & Exam Settings (/api/admin/grading).
// Saved in: grading_scales + grading_scale_items. A grade applies from its min % up to the next grade.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type GradeItem = {
  id?: string;
  grade: string;
  min_percentage: number | string;
  remarks: string | null;
};

export type GradingScaleDetail = {
  id: string;
  name: string;
  description: string | null;
  status: "active" | "inactive" | string;
  created_at: string;
  updated_at: string;
  grading_scale_items: GradeItem[];
};

export type GradingScaleInput = {
  name: string;
  description: string | null;
  items: { grade: string; min_percentage: number; remarks: string | null }[];
};

const BASE = "/admin/grading";

export async function listGradingScales() {
  const res = await apiClient.get<ApiResponse<GradingScaleDetail[]>>(BASE);
  return res.data;
}

export async function createGradingScale(input: GradingScaleInput) {
  const res = await apiClient.post<ApiResponse<GradingScaleDetail>>(BASE, input);
  return res.data;
}

export async function updateGradingScale(id: string, input: GradingScaleInput) {
  const res = await apiClient.patch<ApiResponse<GradingScaleDetail>>(`${BASE}/${id}`, input);
  return res.data;
}

export async function setGradingScaleStatus(id: string, status: "active" | "inactive") {
  const res = await apiClient.patch<ApiResponse<GradingScaleDetail>>(`${BASE}/${id}/status`, { status });
  return res.data;
}
