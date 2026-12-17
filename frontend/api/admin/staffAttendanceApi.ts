// api/staffAttendanceApi.ts
// Admin > Staff Attendance backend calls (/api/admin/staff-attendance).
// Saved in the staff_attendance table: one row per staff member per day.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type StaffAttendanceStatus = "present" | "absent" | "late" | "leave";
export type StaffType = "teaching" | "non_teaching";

export type StaffAttendanceRow = {
  id: string; // staff id
  staff_code: string;
  first_name: string;
  last_name: string | null;
  designation: string | null;
  department: string | null;
  staff_type: StaffType | string;
  status: string; // staff status (active / inactive ...)
  joining_date: string | null;
  attendance_id: string | null;
  attendance_status: StaffAttendanceStatus | null; // null = not marked yet
  remarks: string | null;
};

export type StaffAttendanceDay = {
  attendance_date: string;
  total_staff: number;
  marked: number;
  unmarked: number;
  records: StaffAttendanceRow[];
};

export type StaffAttendanceSaveRecord = {
  staff_id: string;
  status: StaffAttendanceStatus;
  remarks: string | null;
};

// GET /api/admin/staff-attendance?attendance_date=YYYY-MM-DD[&staff_type=teaching]
export async function getStaffAttendance(date: string, staffType?: StaffType) {
  const params = new URLSearchParams({ attendance_date: date });
  if (staffType) params.set("staff_type", staffType);
  const res = await apiClient.get<ApiResponse<StaffAttendanceDay>>(
    `/admin/staff-attendance?${params.toString()}`
  );
  return res.data;
}

// POST /api/admin/staff-attendance/bulk  (creates or updates each staff member's day)
export async function saveStaffAttendance(date: string, records: StaffAttendanceSaveRecord[]) {
  const res = await apiClient.post<ApiResponse<{ attendance_date: string; saved_count: number }>>(
    "/admin/staff-attendance/bulk",
    { attendance_date: date, records }
  );
  return res.data;
}
