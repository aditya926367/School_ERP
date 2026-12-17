import apiClient from "../common/apiClient";
import type { Pagination, ParentAnnouncement, ParentNotice } from "../parent/parentPortalApi";

export type StudentDashboardData = {
  student: { id: string; full_name: string; admission_no: string | null; status: string };
  enrollment: { class_name: string; section_name: string | null; roll_no: string | null; class_teacher_name: string | null } | null;
  academic_year: { id: string; name: string } | null;
  setup_required: boolean;
  attendance: { recorded_days: number; present_days: number; absent_days: number; late_days: number; leave_days: number; attendance_percentage: number | null; minimum_required_percentage: number };
  homework: { summary: { pending_homework: number; overdue_homework: number } };
  finance: { summary: { total_outstanding: string; pending_invoices: number; overdue_amount: string } };
  today_timetable: { id: string; title: string | null; period_type: string | null; start_time: string | null; end_time: string | null; subject_name: string | null; teacher_name: string | null; room_no: string | null }[];
  recent_results: { exam_id: string; section_id: string; exam_name: string; percentage: number | null; result_status: string }[];
  communication: {
    recent_announcements: { id: string; title: string; content: string; priority: string; published_at: string | null }[];
    recent_notices: { id: string; title: string; notice_type: string; priority: string; published_at: string | null }[];
  };
  feature_access: Record<string, boolean>;
};

// The server derives student identity from the authenticated session.
export async function getStudentDashboard(signal?: AbortSignal): Promise<StudentDashboardData> {
  const response = await apiClient.get<{ success: boolean; data: StudentDashboardData }>("/student/dashboard", { signal });
  if (!response?.success || !response.data?.student || !response.data.feature_access || !response.data.communication) {
    throw new Error("Invalid student dashboard response");
  }
  return response.data;
}

// ---------- Announcements and notices (published, for students) ----------
// Same response shape as the parent portal (same backend services).

type ApiResponse<T> = { success: boolean; message?: string; data: T };

export async function getStudentAnnouncements(page = 1, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<{ records: ParentAnnouncement[]; pagination: Pagination }>>(
    `/student/announcements?${new URLSearchParams({ page: String(page), limit: "20" })}`, { signal }
  );
  return res.data;
}

export async function getStudentNotices(page = 1, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<{ records: ParentNotice[]; pagination: Pagination }>>(
    `/student/notices?${new URLSearchParams({ page: String(page), limit: "20" })}`, { signal }
  );
  return res.data;
}
