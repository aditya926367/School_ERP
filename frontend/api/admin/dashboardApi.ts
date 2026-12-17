// api/dashboardApi.ts
// Admin Dashboard backend call (GET /api/admin/dashboard).

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type AdminDashboardData = {
  school: { id: string; name: string; school_code: string; logo_url: string | null };
  academic_year: { id: string; name: string; start_date: string; end_date: string } | null;
  setup_required: boolean;
  summary: {
    total_students: number;
    active_enrollments: number;
    total_teachers: number;
    total_staff: number;
    total_classes: number;
    total_sections: number;
    pending_admissions: number;
  };
  student_attendance: {
    recorded_students: number;
    present: number;
    absent: number;
    late: number;
    leave: number;
    attendance_percentage: number | null;
  };
  // Today, active teaching staff only (Staff Attendance)
  teacher_attendance: {
    total_teachers: number;
    recorded_teachers: number;
    present: number;
    absent: number;
    late: number;
    leave: number;
    not_marked: number;
  };
  finance: {
    today_collection: string;
    month_collection: string;
    year_collection: string;
    today_payments: number;
    today_students: number;
    today_average: string | null;
    today_largest: string | null;
    today_modes: { mode: string; payments: number; amount: string }[];
  };
  upcoming_holidays: {
    id: string;
    title: string;
    holiday_date: string;
    end_date: string | null;
    holiday_type: string;
  }[];
  recent_students: {
    id: string;
    admission_no: string;
    name: string;
    admission_date: string;
    class_name: string | null;
    section_name: string | null;
  }[];
};

export async function getAdminDashboard(recentLimit = 5) {
  const res = await apiClient.get<ApiResponse<AdminDashboardData>>(
    `/admin/dashboard?recent_limit=${recentLimit}`
  );
  return res.data;
}
