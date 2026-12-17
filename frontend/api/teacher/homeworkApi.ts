// api/homeworkApi.ts
// Teacher › Homework: /api/teacher/homework (the backend only returns and
// allows the logged-in teacher's own homework, for their own class subjects).
// Flow: draft -> published (students see it) -> closed.
// Only drafts can be deleted; closed homework cannot be edited.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type HomeworkStatus = "draft" | "published" | "closed";

export type Homework = {
  id: string;
  academic_year_id: string;
  section_id: string;
  subject_id: string;
  title: string;
  instructions: string | null;
  assigned_date: string; // ISO date-time from the database
  due_date: string | null;
  max_marks: string | number | null; // Decimal
  status: HomeworkStatus | string;
  subjects: { id: string; name: string; code: string };
  sections: { id: string; name: string; classes: { id: string; name: string } };
  submission_stats?: {
    total_students: number;
    submitted: number; // includes evaluated
    evaluated: number;
  };
};

export type HomeworkList = {
  homework: Homework[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export type HomeworkInput = {
  academic_year_id: string;
  section_id: string;
  subject_id: string;
  title: string;
  instructions?: string | null;
  assigned_date: string; // "YYYY-MM-DD"
  due_date?: string | null;
  max_marks?: number | null;
  status?: "draft" | "published";
};

export type HomeworkUpdate = Partial<
  Pick<HomeworkInput, "title" | "instructions" | "assigned_date" | "due_date" | "max_marks">
>;

export type SubmissionRecord = {
  student: { id: string; admission_no: string; first_name: string; last_name: string | null };
  roll_no: string | null;
  status: "pending" | "submitted" | "evaluated" | string;
  submission: {
    id: string;
    submitted_at: string | null;
    submission_text: string | null;
    attachment_url: string | null;
    marks: string | number | null;
    feedback: string | null;
    status: string;
  } | null;
};

export type SubmissionsData = {
  total_students: number;
  pending: number;
  submitted: number;
  evaluated: number;
  records: SubmissionRecord[];
};

const BASE = "/teacher/homework";

export async function getHomeworkList(academicYearId: string) {
  const query = new URLSearchParams({ academic_year_id: academicYearId, limit: "100" });
  const res = await apiClient.get<ApiResponse<HomeworkList>>(`${BASE}?${query}`);
  return res.data;
}

export async function createHomework(input: HomeworkInput) {
  const res = await apiClient.post<ApiResponse<Homework>>(BASE, input);
  return res.data;
}

export async function updateHomework(id: string, input: HomeworkUpdate) {
  const res = await apiClient.patch<ApiResponse<Homework>>(`${BASE}/${id}`, input);
  return res.data;
}

export async function updateHomeworkStatus(id: string, status: HomeworkStatus) {
  const res = await apiClient.patch<ApiResponse<Homework>>(`${BASE}/${id}/status`, { status });
  return res.data;
}

export async function deleteHomework(id: string) {
  await apiClient.delete(`${BASE}/${id}`);
}

export async function getSubmissions(id: string) {
  const res = await apiClient.get<ApiResponse<SubmissionsData>>(`${BASE}/${id}/submissions`);
  return res.data;
}

export async function evaluateSubmission(
  homeworkId: string,
  submissionId: string,
  input: { marks?: number | null; feedback?: string | null }
) {
  const res = await apiClient.patch<ApiResponse<unknown>>(
    `${BASE}/${homeworkId}/submissions/${submissionId}/evaluate`,
    input
  );
  return res.data;
}
