// api/examApi.ts
// Admin > Exams backend calls (/api/admin/exams, /api/admin/grading).
// Saved in: exams (one exam, e.g. "Half Yearly") and exam_subjects (its papers:
// class section + subject + date/time + marks).
// Flow: planned -> scheduled (student roster is created) -> ongoing -> completed.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type ExamStatus = "planned" | "scheduled" | "ongoing" | "completed" | "published";

export type ExamPaper = {
  id: string;
  exam_id: string;
  section_id: string;
  subject_id: string;
  max_marks: string | number; // Decimal from the database
  pass_marks: string | number;
  exam_date: string | null; // ISO; first 10 chars are the date
  start_time: string | null; // ISO "1970-01-01THH:mm:00.000Z"
  end_time: string | null;
  room_no: string | null;
  instructions: string | null;
  subjects: { id: string; name: string };
  sections: { id: string; name: string; classes: { id: string; name: string } };
};

export type Exam = {
  id: string;
  academic_year_id: string;
  name: string;
  exam_type: string | null;
  start_date: string | null;
  end_date: string | null;
  status: ExamStatus | string;
  grading_scale_id: string | null;
  academic_years: { id: string; name: string };
  exam_subjects: ExamPaper[];
};

export type ExamInput = {
  academic_year_id: string;
  grading_scale_id: string;
  name: string;
  exam_type: string;
  start_date: string; // YYYY-MM-DD
  end_date: string;
};

export type ExamPaperInput = {
  section_id: string;
  subject_id: string;
  max_marks: number;
  pass_marks: number;
  exam_date: string; // YYYY-MM-DD
  start_time: string; // HH:mm
  end_time: string;
  room_no: string | null;
  instructions: string | null;
};

export type GradingScale = { id: string; name: string; status: string };

const BASE = "/admin/exams";

export async function getExams(academicYearId: string) {
  const res = await apiClient.get<ApiResponse<Exam[]>>(
    `${BASE}?academic_year_id=${encodeURIComponent(academicYearId)}`
  );
  return res.data;
}

export async function createExam(data: ExamInput) {
  const res = await apiClient.post<ApiResponse<Exam>>(BASE, data);
  return res.data;
}

// Only planned exams can be edited; the academic year cannot change
export async function updateExam(id: string, data: Omit<ExamInput, "academic_year_id">) {
  const res = await apiClient.patch<ApiResponse<Exam>>(`${BASE}/${id}`, data);
  return res.data;
}

// Only planned exams can be deleted
export async function deleteExam(id: string) {
  await apiClient.delete(`${BASE}/${id}`);
}

export async function addExamPaper(examId: string, data: ExamPaperInput) {
  const res = await apiClient.post<ApiResponse<ExamPaper>>(`${BASE}/${examId}/subjects`, data);
  return res.data;
}

export async function removeExamPaper(examId: string, paperId: string) {
  await apiClient.delete(`${BASE}/${examId}/subjects/${paperId}`);
}

// Moves the exam one step: planned -> scheduled -> ongoing -> completed
export async function updateExamStatus(id: string, status: "scheduled" | "ongoing" | "completed") {
  const res = await apiClient.patch<ApiResponse<Exam>>(`${BASE}/${id}/status`, { status });
  return res.data;
}

export async function getGradingScales() {
  const res = await apiClient.get<ApiResponse<GradingScale[]>>("/admin/grading");
  return res.data;
}

// Standard 9-point CBSE-style scale, used when the school has none yet
export const STANDARD_GRADING_SCALE = {
  name: "Standard (A1-E)",
  description: "A1 91-100, A2 81-90, B1 71-80, B2 61-70, C1 51-60, C2 41-50, D 33-40, E below 33",
  items: [
    { grade: "A1", min_percentage: 91, remarks: "Outstanding" },
    { grade: "A2", min_percentage: 81, remarks: "Excellent" },
    { grade: "B1", min_percentage: 71, remarks: "Very Good" },
    { grade: "B2", min_percentage: 61, remarks: "Good" },
    { grade: "C1", min_percentage: 51, remarks: "Above Average" },
    { grade: "C2", min_percentage: 41, remarks: "Average" },
    { grade: "D", min_percentage: 33, remarks: "Pass" },
    { grade: "E", min_percentage: 0, remarks: "Needs Improvement" },
  ],
};

export async function createStandardGradingScale() {
  const res = await apiClient.post<ApiResponse<GradingScale>>("/admin/grading", STANDARD_GRADING_SCALE);
  return res.data;
}
