import apiClient from "../common/apiClient";
import { getStudentDashboard } from "./studentPortalApi";

export type Submission = { status: string; submitted_at: string | null; submission_text: string | null; marks: string | number | null; feedback: string | null };
export type HomeworkRecord = {
  id: string; title: string; instructions: string | null; assigned_date: string; due_date: string | null;
  status: string; subjects: { name: string } | null; staff: { first_name: string; last_name: string | null } | null;
  submission_status: string; submission: Submission | null;
};
export async function loadStudentHomework(signal: AbortSignal) {
  const dashboard = await getStudentDashboard(signal);
  if (!dashboard.academic_year || !dashboard.enrollment) return { rows: [], unavailable: true } as const;
  const q = new URLSearchParams({ academic_year_id: dashboard.academic_year.id });
  const response = await apiClient.get<{ success: boolean; data: HomeworkRecord[] }>(`/student/homework?${q}`, { signal });
  if (!response?.success || !Array.isArray(response.data)) throw new Error("Invalid homework response");
  return { rows: response.data, unavailable: false };
}
export async function submitStudentHomework(id: string, text: string): Promise<Submission> {
  const answer = text.trim();
  if (!answer || answer.length > 20000) throw new Error("Answer must contain 1–20000 characters.");
  const response = await apiClient.post<{ success: boolean; data: Submission }>(`/student/homework/${encodeURIComponent(id)}/submit`, { submission_text: answer });
  if (!response?.success || response.data?.status !== "submitted" || !response.data.submitted_at) throw new Error("Submission not confirmed");
  return response.data;
}
