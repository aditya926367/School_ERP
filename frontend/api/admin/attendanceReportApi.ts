// api/attendanceReportApi.ts
// Admin > Attendance Reports (/api/admin/attendance-reports). Read-only summaries of
// student_attendance and staff_attendance for a date range of one academic year.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

// Counts are student-day (or staff-day) records
export type AttendanceTotals = {
  recorded_days: number;
  present_days: number;
  absent_days: number;
  late_days: number;
  leave_days: number;
  eligible_days: number;
  attendance_percentage: number | string | null;
};

export type ReportRange = {
  academic_year_id: string;
  from_date: string;
  to_date: string;
  class_id?: string;
  section_id?: string;
};

type Paged = { page?: number; limit?: number };

export type Pagination = { page: number; limit: number; total: number; totalPages: number };

export type OverviewReport = {
  summary: AttendanceTotals & {
    students_with_attendance: number;
    dates_with_attendance: number;
    classes_with_attendance: number;
  };
};

export type ClassWiseReport = {
  class_wise: (AttendanceTotals & { class_id: string; class_name: string; students_with_attendance: number })[];
  section_wise: (AttendanceTotals & {
    class_id: string;
    class_name: string;
    section_id: string;
    section_name: string;
    students_with_attendance: number;
  })[];
};

export type MonthlyReport = {
  month: string;
  from_date: string;
  to_date: string;
  summary: AttendanceTotals;
  daily_records: {
    attendance_date: string;
    recorded_count: number;
    present_count: number;
    absent_count: number;
    late_count: number;
    leave_count: number;
    attendance_percentage: number | string | null;
    recording_status: "recorded" | "not_recorded";
  }[];
};

export type LowAttendanceReport = {
  threshold: number | string;
  threshold_source: "request" | "school_settings";
  records: (AttendanceTotals & { student_id: string; student_name: string; admission_no: string })[];
  pagination: Pagination;
};

export type StaffAttendanceReport = {
  summary: AttendanceTotals & { total_staff: number };
  records: (AttendanceTotals & {
    staff_id: string;
    staff_code: string | null;
    staff_name: string;
    staff_type: string | null;
    designation: string | null;
    department: string | null;
  })[];
  pagination: Pagination;
};

function toQuery(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") search.set(key, String(value));
  });
  return `?${search}`;
}

const BASE = "/admin/attendance-reports";

async function get<T>(path: string, params: Record<string, unknown>) {
  const res = await apiClient.get<ApiResponse<T>>(`${BASE}/${path}${toQuery(params)}`);
  return res.data;
}

export const getAttendanceOverview = (range: ReportRange) => get<OverviewReport>("overview", range);

export const getClassWiseAttendance = (range: ReportRange) => get<ClassWiseReport>("class-wise", range);

// month: YYYY-MM-01
export const getMonthlyAttendance = (
  params: { academic_year_id: string; month: string; class_id?: string; section_id?: string }
) => get<MonthlyReport>("monthly", params);

export const getLowAttendance = (range: ReportRange & Paged & { threshold?: number }) =>
  get<LowAttendanceReport>("low-attendance", range);

export const getStaffAttendanceReport = (
  params: Omit<ReportRange, "class_id" | "section_id"> & Paged & { staff_type?: "teaching" | "non_teaching" }
) => get<StaffAttendanceReport>("staff", params);
