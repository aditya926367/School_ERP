// api/teacherDashboardApi.ts
// Teacher Dashboard backend call (GET /api/teacher/dashboard).
// Everything is for the logged-in teacher only (their classes, timetable, homework...).

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type TeacherDashboardData = {
  school: { id: string; name: string; school_code: string } | null;
  teacher: {
    id: string;
    staff_code: string;
    full_name: string;
    designation: string | null;
    department: string | null;
  };
  academic_year: { id: string; name: string; start_date: string; end_date: string } | null;
  setup_required: boolean;
  summary: {
    assigned_classes: number;
    assigned_sections: number;
    assigned_students: number;
    assigned_subjects: number;
    // One per section + subject taught (newer backends)
    subject_assignments?: number;
    today_periods: number;
    published_homework: number;
    pending_homework_evaluation: number;
    pending_marks: number;
    unread_messages: number;
    unread_notifications: number;
  };
  // Sections where they are class teacher or teach a timetabled period
  assigned_classes: {
    section_id: string;
    section_name: string;
    class_id: string;
    class_name: string;
    is_class_teacher: boolean;
    total_students: number;
  }[];
  today_timetable: {
    id: string;
    period_no: number | null;
    period_type: string | null;
    title: string | null;
    start_time: string | null;
    end_time: string | null;
    room_no: string | null;
    class_name: string;
    section_name: string;
    subject_name: string | null;
  }[];
  // Today's attendance of the sections they are class teacher of
  class_attendance: {
    class_id: string;
    class_name: string;
    section_id: string;
    section_name: string;
    total_students: number;
    recorded_students: number;
    present: number;
    absent: number;
    late: number;
    leave: number;
    unrecorded_students: number;
  }[];
  recent_homework: {
    id: string;
    title: string;
    assigned_date: string;
    due_date: string;
    status: string;
    subject_name: string;
    class_name: string;
    section_name: string;
    pending_evaluation: number;
  }[];
  upcoming_exams: {
    exam_subject_id: string;
    exam_name: string;
    subject_name: string;
    class_name: string;
    section_name: string;
    exam_date: string;
    start_time: string | null;
  }[];
  recent_announcements: { id: string; title: string; content: string; priority: string; published_at: string }[];
  recent_notices: { id: string; title: string; notice_type: string; priority: string; published_at: string }[];
};

export async function getTeacherDashboard(recentLimit = 5) {
  const res = await apiClient.get<ApiResponse<TeacherDashboardData>>(
    `/teacher/dashboard?recent_limit=${recentLimit}`
  );
  return res.data;
}
