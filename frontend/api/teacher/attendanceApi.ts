// api/attendanceApi.ts
// Student attendance (table: student_attendance, one row per student per day).
// Teacher: /api/teacher/attendance (only sections where they are class teacher)
// Admin:   /api/admin/attendance   (every section)

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type AttendancePortal = "teacher" | "admin";
export type StudentAttendanceStatus = "present" | "absent" | "late" | "leave";

export type AttendanceSection = {
  section_id: string;
  class_id: string;
  class_name: string;
  section_name: string;
  student_count: number;
};

export type AttendanceSections = {
  academic_year: {
    id: string;
    name: string;
    start_date: string;
    end_date: string;
    status: string;
  } | null;
  sections: AttendanceSection[];
};

export type SectionAttendanceRow = {
  student_id: string;
  roll_no: string | null;
  student: {
    id: string;
    admission_no: string;
    first_name: string;
    last_name: string | null;
  };
  attendance_id: string | null;
  status: StudentAttendanceStatus | null; // null = not marked yet
  remarks: string | null;
};

export type SectionAttendanceDay = {
  section_id: string;
  academic_year_id: string;
  attendance_date: string;
  // The school's today and timezone; marking is refused after school_today
  school_today?: string;
  school_timezone?: string;
  is_future_date?: boolean;
  total_students: number;
  marked: number;
  unmarked: number;
  records: SectionAttendanceRow[];
};

const base = (portal: AttendancePortal) => `/${portal}/attendance`;

// Sections this user can mark + the current academic year
export async function getAttendanceSections(portal: AttendancePortal = "teacher") {
  const res = await apiClient.get<ApiResponse<AttendanceSections>>(`${base(portal)}/my-sections`);
  return res.data;
}

// The register for one section and date
export async function getSectionAttendance(
  params: { section_id: string; academic_year_id: string; attendance_date: string },
  portal: AttendancePortal = "teacher"
) {
  const query = new URLSearchParams(params).toString();
  const res = await apiClient.get<ApiResponse<SectionAttendanceDay>>(`${base(portal)}/section?${query}`);
  return res.data;
}

// Creates or updates each student's attendance for the day
export async function saveSectionAttendance(
  data: {
    section_id: string;
    academic_year_id: string;
    attendance_date: string;
    records: { student_id: string; status: StudentAttendanceStatus; remarks: string | null }[];
  },
  portal: AttendancePortal = "teacher"
) {
  const res = await apiClient.post<ApiResponse<{ saved_count: number }>>(`${base(portal)}/bulk`, data);
  return res.data;
}
