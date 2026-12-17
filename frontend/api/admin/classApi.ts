// api/classApi.ts
// Admin > Manage Classes backend calls (/api/admin/class-management).
// Saved in: classes, sections (+ class teacher), class_subjects (current academic year).

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type RecordStatus = "active" | "inactive";

export type ClassSection = {
  id: string;
  name: string;
  capacity: number | null;
  status: RecordStatus;
  class_teacher_staff_id: string | null;
  class_teacher_name: string | null;
  student_count: number;
};

export type ClassSubject = {
  id: string; // class_subjects id
  subject_id: string;
  name: string;
  code: string;
  subject_type: string;
  teacher_staff_id: string | null;
  teacher_name: string | null;
};

export type SchoolClass = {
  id: string;
  name: string;
  status: RecordStatus;
  student_count: number;
  sections: ClassSection[];
  subjects: ClassSubject[];
};

export type ClassOverview = {
  current_academic_year: { id: string; name: string; status: string } | null;
  classes: SchoolClass[];
  teachers: { id: string; employee_id: string; name: string }[];
  subjects: { id: string; name: string; code: string }[];
};

export type SectionInput = {
  name?: string;
  capacity?: number | null;
  class_teacher_staff_id?: string | null;
  status?: RecordStatus;
};

const BASE = "/admin/class-management";

export async function getClassOverview() {
  const res = await apiClient.get<ApiResponse<ClassOverview>>(BASE);
  return res.data;
}

export async function createClass(name: string) {
  await apiClient.post(`${BASE}/classes`, { name });
}

export async function updateClass(id: string, data: { name?: string; status?: RecordStatus }) {
  await apiClient.patch(`${BASE}/classes/${id}`, data);
}

export async function deleteClass(id: string) {
  await apiClient.delete(`${BASE}/classes/${id}`);
}

export async function createSection(classId: string, data: SectionInput & { name: string }) {
  await apiClient.post(`${BASE}/classes/${classId}/sections`, data);
}

export async function updateSection(id: string, data: SectionInput) {
  await apiClient.patch(`${BASE}/sections/${id}`, data);
}

export async function deleteSection(id: string) {
  await apiClient.delete(`${BASE}/sections/${id}`);
}

export async function addClassSubject(
  classId: string,
  data: { subject_id: string; teacher_staff_id?: string | null }
) {
  await apiClient.post(`${BASE}/classes/${classId}/subjects`, data);
}

export async function updateClassSubjectTeacher(id: string, teacherStaffId: string | null) {
  await apiClient.patch(`${BASE}/class-subjects/${id}`, { teacher_staff_id: teacherStaffId });
}

export async function removeClassSubject(id: string) {
  await apiClient.delete(`${BASE}/class-subjects/${id}`);
}
