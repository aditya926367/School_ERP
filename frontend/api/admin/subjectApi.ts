// api/subjectApi.ts
// Admin > Subjects backend calls (/api/admin/subjects). Saved in: subjects.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type SubjectType = "core" | "elective" | "optional";
export type SubjectStatus = "active" | "inactive";

export type Subject = {
  id: string;
  name: string;
  code: string;
  subject_type: SubjectType;
  description: string | null;
  status: SubjectStatus;
  // Where the subject is used (class mappings, timetable, exams, homework).
  // A used subject cannot be deleted, only marked Inactive.
  usage?: {
    classes: number;
    timetable: number;
    exams: number;
    homework: number;
  };
};

export type SubjectInput = {
  name: string;
  code: string;
  subject_type: SubjectType;
  description: string | null;
  status: SubjectStatus;
};

const BASE = "/admin/subjects";

export async function getSubjects() {
  const res = await apiClient.get<ApiResponse<Subject[]>>(BASE);
  return res.data;
}

export async function createSubject(data: SubjectInput) {
  const res = await apiClient.post<ApiResponse<Subject>>(BASE, data);
  return res.data;
}

export async function updateSubject(id: string, data: Partial<SubjectInput>) {
  const res = await apiClient.patch<ApiResponse<Subject>>(`${BASE}/${id}`, data);
  return res.data;
}

export async function deleteSubject(id: string) {
  await apiClient.delete(`${BASE}/${id}`);
}
