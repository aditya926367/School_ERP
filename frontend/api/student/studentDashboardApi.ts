// api/studentDashboardApi.ts
// Student Dashboard backend call (GET /api/student/dashboard).
// Uses the signed-in student's session (token from schoolLogin, refreshed by apiClient);
// the backend finds the student through users.id -> students.user_id.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

// Decimal values come as strings ("2500.00")
type Money = string;

export type StudentDashboardData = {
  school: { id: string; name: string; school_code: string; logo_url: string | null } | null;
  student: { id: string; admission_no: string; full_name: string; status: string };
  enrollment: {
    id: string;
    class_id: string;
    class_name: string;
    section_id: string | null;
    section_name: string | null;
    roll_no: string | null;
    status: string;
    class_teacher_name: string | null;
  } | null;
  academic_year: { id: string; name: string } | null;
  setup_required: boolean;
  attendance: {
    recorded_days: number;
    present_days: number;
    absent_days: number;
    late_days: number;
    leave_days: number;
    attendance_percentage: number | null;
    minimum_required_percentage: number;
    recent_records: { attendance_date: string; status: string }[];
  };
  homework: {
    summary: {
      total_homework: number;
      pending_homework: number;
      submitted_homework: number;
      evaluated_homework: number;
      overdue_homework: number;
    };
    recent_homework: {
      id: string;
      title: string;
      subject_name: string;
      assigned_date: string;
      due_date: string | null;
      submission_status: string;
      marks: string | null;
    }[];
  };
  finance: {
    summary: {
      total_invoices: number;
      total_billed: Money;
      total_paid: Money;
      total_outstanding: Money;
      overdue_amount: Money;
      pending_invoices: number;
    };
    pending_fees: {
      id: string;
      invoice_no: string;
      due_date: string | null;
      outstanding_amount: Money;
    }[];
  };
  today_timetable: {
    id: string;
    period_no: number;
    period_type: string;
    title: string | null;
    start_time: string | null;
    end_time: string | null;
    room_no: string | null;
    subject_name: string | null;
    teacher_name: string | null;
  }[];
  upcoming_exams: {
    exam_id: string;
    exam_name: string;
    exam_subject_id: string;
    subject_name: string;
    exam_date: string | null;
    start_time: string | null;
    end_time: string | null;
    room_no: string | null;
  }[];
  recent_results: {
    exam_id: string;
    exam_name: string;
    subject_count: number;
    maximum_marks: Money | null;
    obtained_marks: Money | null;
    percentage: number | string | null;
    result_status: string | null;
  }[];
  recent_awards: { id: string; title: string; category: string | null; award_date: string | null }[];
  recent_certificates: { id: string; certificate_no: string; certificate_title: string; issue_date: string | null }[];
  upcoming_holidays: { id: string; title: string; holiday_date: string; end_date: string | null; holiday_type: string | null }[];
  communication: {
    summary: { unread_messages: number; unread_notifications: number };
    recent_announcements: { id: string; title: string; content: string; priority: string | null; published_at: string }[];
    recent_notices: { id: string; reference_no: string | null; title: string; notice_type: string | null; priority: string | null; published_at: string }[];
    recent_notifications: { id: string; title: string; body: string | null; is_read: boolean; created_at: string }[];
  };
  feature_access: Record<string, boolean>;
  generated_at: string;
};

// The server works out which student it is from the signed-in session.
export async function getStudentDashboard(options: { recentLimit?: number; signal?: AbortSignal } = {}) {
  const res = await apiClient.get<ApiResponse<StudentDashboardData>>(
    `/student/dashboard?recent_limit=${options.recentLimit ?? 5}`,
    { signal: options.signal }
  );
  if (!res?.success || !res.data?.student || !res.data.feature_access || !res.data.communication) {
    throw new Error("Invalid student dashboard response");
  }
  return res.data;
}
