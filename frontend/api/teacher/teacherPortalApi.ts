// api/teacherPortalApi.ts
// Teacher › My Classes: GET /api/teacher/my-classes
// The backend works out the logged-in teacher's classes for the current
// academic year from Class-Subject-Teacher mapping + class teacher
// (Classes & Sections), with student count, recent attendance and periods.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type MyClassPeriod = {
  day_of_week: number; // 1 = Monday ... 7 = Sunday
  period_no: number;
  start_time: string | null; // "HH:MM"
  end_time: string | null;
  room_no: string | null;
};

export type MyClass = {
  key: string; // section + subject
  class_id: string;
  class_name: string;
  section_id: string;
  section_name: string;
  subject_id: string | null; // null = class teacher only, no subject
  subject_name: string | null;
  subject_code: string | null;
  is_class_teacher: boolean;
  total_students: number;
  attendance_rate: number | null; // % present + late, null = not marked yet
  attendance_days: number; // days marked in the window
  rooms: string[];
  schedule: MyClassPeriod[];
};

export type MyClassesData = {
  academic_year: { id: string; name: string } | null;
  attendance_window_days: number;
  features?: { attendance: boolean; timetable: boolean };
  classes: MyClass[];
};

export async function getMyClasses() {
  const res = await apiClient.get<ApiResponse<MyClassesData>>(
    "/teacher/my-classes"
  );
  return res.data;
}

// Teacher › My Students: GET /api/teacher/my-students
// Students of every section shown on My Classes (current academic year).

export type MyStudent = {
  id: string;
  admission_no: string;
  roll_no: string | null;
  first_name: string;
  last_name: string | null;
  gender: string | null;
  email: string | null;
  phone: string | null;
  admission_date: string | null; // "YYYY-MM-DD"
  status: string; // students.status, e.g. "active"
  class_id: string;
  class_name: string;
  section_id: string;
  section_name: string;
  my_subjects: string[]; // what this teacher teaches the section
  is_class_teacher: boolean;
  attendance_rate: number | null; // % present + late this year, null = none marked
  attendance_days: number;
  average_marks: number | null; // % over all marked papers this year
  papers_marked: number;
};

export type MyStudentsData = {
  academic_year: { id: string; name: string } | null;
  students: MyStudent[];
};

export async function getMyStudents() {
  const res = await apiClient.get<ApiResponse<MyStudentsData>>(
    "/teacher/my-students"
  );
  return res.data;
}

// Teacher › Attendance History: GET /api/teacher/attendance-history
// Records of the teacher's sections for a date range (max 92 days;
// both dates optional, default = last 30 days).

export type AttendanceHistoryRecord = {
  id: string;
  date: string; // "YYYY-MM-DD"
  status: "present" | "absent" | "late" | "leave" | string;
  remarks: string | null;
  section_id: string;
  class_name: string;
  section_name: string;
  student_id: string;
  admission_no: string;
  student_name: string;
  roll_no: string | null;
};

export type AttendanceHistorySection = {
  section_id: string;
  class_name: string;
  section_name: string;
  is_class_teacher: boolean;
};

export type AttendanceHistoryData = {
  academic_year: { id: string; name: string } | null;
  from: string;
  to: string;
  max_days: number;
  sections: AttendanceHistorySection[];
  records: AttendanceHistoryRecord[];
};

export async function getAttendanceHistory(params: { from?: string; to?: string } = {}) {
  const query = new URLSearchParams();
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  const qs = query.toString();
  const res = await apiClient.get<ApiResponse<AttendanceHistoryData>>(
    `/teacher/attendance-history${qs ? `?${qs}` : ""}`
  );
  return res.data;
}

// Teacher › Results: GET /api/teacher/my-results
// Marks already entered (present / absent) for the teacher's subjects, current year.

export type MyResult = {
  id: string;
  exam_id: string;
  exam_name: string;
  exam_status: string; // ongoing / completed / published ...
  exam_date: string | null;
  exam_subject_id: string;
  section_id: string;
  class_name: string;
  section_name: string;
  subject_id: string;
  subject_name: string;
  student_id: string;
  admission_no: string;
  student_name: string;
  roll_no: string | null;
  attendance_status: "present" | "absent" | string;
  marks_obtained: number | null;
  max_marks: number;
  pass_marks: number;
  percentage: number | null; // null when absent
  grade: string | null; // from the exam's grading scale
  result: "pass" | "fail" | "absent";
  published: boolean;
};

export type MyResultsData = {
  academic_year: { id: string; name: string } | null;
  results: MyResult[];
};

export async function getMyResults() {
  const res = await apiClient.get<ApiResponse<MyResultsData>>("/teacher/my-results");
  return res.data;
}

// Teacher › My Profile: GET /api/teacher/profile (own staff record, read only)
export type TeacherProfile = {
  full_name: string;
  staff_code: string;
  designation: string | null;
  department: string | null;
  campus: { id: string; name: string; campus_code: string } | null;
  email: string | null;
  phone: string | null;
  academic_year: { id: string; name: string } | null;
  classes: {
    class_id: string;
    class_name: string;
    section_id: string;
    section_name: string;
    is_class_teacher: boolean;
    subjects: string[];
  }[];
  subjects: { id: string; name: string; code: string | null }[];
  counts: { classes: number; sections: number; subjects: number; subject_assignments: number };
};

export async function getTeacherProfile() {
  const res = await apiClient.get<ApiResponse<TeacherProfile>>("/teacher/profile");
  return res.data;
}
