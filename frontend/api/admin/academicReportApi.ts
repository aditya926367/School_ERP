// api/academicReportApi.ts
// Admin > Academic Reports (/api/admin/academic-reports). Read-only; built from published marks.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type ReportExam = {
  id: string;
  name: string;
  exam_type: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
};

export type AcademicOverview = {
  academic_year: { id: string; name: string } | null;
  summary: {
    total_enrolled_students: number;
    active_enrollments: number;
    enrolled_classes: number;
    enrolled_sections: number;
    assigned_subjects: number;
    total_exams: number;
    published_exams: number;
  };
  examinations: ReportExam[];
};

type Percentages = {
  passed_students: number;
  failed_students: number;
  average_percentage: string | null;
  highest_percentage: string | null;
  pass_percentage: string | null;
};

export type ClassPerformance = {
  records: (Percentages & {
    class_id: string;
    class_name: string;
    total_results: number;
    incomplete_results: number;
  })[];
};

export type SubjectPerformance = {
  records: (Percentages & {
    class_id: string;
    class_name: string;
    subject_id: string;
    subject_name: string;
    total_students: number;
    appeared_students: number;
    absent_students: number;
  })[];
};

export type RankReport = {
  records: {
    rank: number;
    student_id: string;
    student_name: string;
    admission_no: string;
    class_name: string;
    section_name: string;
    percentage: string | null;
    maximum_marks: string | null;
    obtained_marks: string | null;
    result_status: string;
  }[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export type ExamFilter = {
  academic_year_id: string;
  exam_id: string;
  class_id?: string;
  section_id?: string;
};

function toQuery(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") search.set(key, String(value));
  });
  return `?${search}`;
}

const BASE = "/admin/academic-reports";

async function get<T>(path: string, params: Record<string, unknown>) {
  const res = await apiClient.get<ApiResponse<T>>(`${BASE}/${path}${toQuery(params)}`);
  return res.data;
}

export const getAcademicOverview = (academicYearId: string) =>
  get<AcademicOverview>("overview", { academic_year_id: academicYearId });

export const getClassPerformance = (filter: ExamFilter) => get<ClassPerformance>("class-wise", filter);

export const getSubjectPerformance = (filter: ExamFilter) => get<SubjectPerformance>("subject-wise", filter);

export const getRankReport = (filter: ExamFilter & { page?: number; limit?: number }) => get<RankReport>("ranks", filter);
