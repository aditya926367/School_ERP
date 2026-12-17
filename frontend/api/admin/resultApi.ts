// api/resultApi.ts
// Admin > Results backend calls (/api/admin/results).
// Results are built from exam_results (marks entered per paper) and graded with
// the exam's grading scale. Publishing is per exam: every student at once.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type ResultStatus = "pass" | "fail" | "pending" | "absent";

export type SubjectResult = {
  exam_subject_id: string;
  subject: { id: string; name: string };
  max_marks: string; // Decimal as text, e.g. "100.00"
  pass_marks: string;
  marks_obtained: string | null;
  attendance_status: "present" | "absent" | "pending" | string;
  grade: string | null;
  remarks: string | null;
  result_status: ResultStatus | string;
};

export type StudentExamResult = {
  student: { id: string; admission_no: string; first_name: string; last_name: string | null };
  section: { id: string; name: string; classes: { id: string; name: string } };
  subjects: SubjectResult[];
  total_maximum_marks: string;
  total_obtained_marks: string;
  percentage: number | null; // null while any paper is pending
  overall_grade: string | null;
  overall_status: "pass" | "fail" | "pending" | string;
};

export type ExamResults = {
  exam: {
    id: string;
    name: string;
    status: string;
    published_at: string | null;
  };
  total_students: number;
  passed: number;
  failed: number;
  pending: number;
  results: StudentExamResult[];
};

const BASE = "/admin/results/exams";

// Every student's result for one exam (optionally one section)
export async function getExamResults(examId: string, sectionId?: string) {
  const query = sectionId ? `?section_id=${encodeURIComponent(sectionId)}` : "";
  const res = await apiClient.get<ApiResponse<ExamResults>>(
    `${BASE}/${encodeURIComponent(examId)}${query}`
  );
  return res.data;
}

// Publishes the whole exam: students and parents can then see results.
// Only for a completed exam with no pending marks. Cannot be undone.
export async function publishExamResults(examId: string) {
  const res = await apiClient.post<
    ApiResponse<{ exam_id: string; published_at: string; published_records: number }>
  >(`${BASE}/${encodeURIComponent(examId)}/publish`, {});
  return res.data;
}
