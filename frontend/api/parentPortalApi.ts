// Parent dashboard: GET /api/parent/dashboard (only the children the admin linked)
import apiClient from "./apiClient";

type Response<T> = { data: T };

export type ParentChildSummary = {
  id: string;
  admission_no: string;
  full_name: string;
  class_name: string | null;
  section_name: string | null;
  roll_no: string | null;
  is_primary: boolean;
};

export type ChildDashboard = {
  student: { id: string; admission_no: string; full_name: string; status: string };
  enrollment: {
    class_name: string;
    section_name: string | null;
    roll_no: string | null;
    class_teacher_name: string | null;
  } | null;
  setup_required: boolean;
  attendance: {
    recorded_days: number;
    present_days: number;
    absent_days: number;
    attendance_percentage: number | null;
    minimum_required_percentage: number;
  };
  homework: {
    summary: { total_homework: number; pending_homework: number; overdue_homework: number };
    recent_homework: { id: string; title: string; due_date: string | null; subject_name: string | null; submission_status: string }[];
  };
  finance: {
    summary: { total_outstanding: string; overdue_amount: string; pending_invoices: number };
    pending_fees: { id: string; invoice_no: string; due_date: string | null; outstanding_amount: string }[];
  };
  today_timetable: {
    id: string;
    period_no: number | null;
    period_type: string | null;
    title: string | null;
    start_time: string | null;
    end_time: string | null;
    room_no: string | null;
    subject_name: string | null;
    teacher_name: string | null;
  }[];
  upcoming_exams: { exam_subject_id: string; exam_name: string; subject_name: string; exam_date: string | null; start_time: string | null }[];
  recent_results: { exam_id: string; exam_name: string; percentage: number | null; obtained_marks: string | null; maximum_marks: string | null }[];
  upcoming_holidays: { id: string; title: string; holiday_date: string; end_date: string | null }[];
};

export type ParentDashboardData = {
  school: { name: string } | null;
  parent: { id: string; full_name: string; relationship: string | null };
  academic_year: { id: string; name: string } | null;
  setup_required: boolean;
  summary: { total_children: number; unread_messages: number; unread_notifications: number };
  children: ParentChildSummary[];
  selected_child_id: string | null;
  child_dashboard: ChildDashboard | null;
  family_finance: { total_billed: string; total_paid: string; total_outstanding: string; pending_invoices: number };
  communication: {
    recent_announcements: { id: string; title: string; content: string; published_at: string }[];
  };
  feature_access: Record<string, boolean>;
};

export async function getParentDashboard(studentId?: string) {
  const query = studentId ? `?student_id=${encodeURIComponent(studentId)}` : "";
  return (await apiClient.get<Response<ParentDashboardData>>(`/parent/dashboard${query}`)).data;
}
