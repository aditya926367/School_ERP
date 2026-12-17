// api/marksApi.ts
// Marks entry for one exam paper (exam_subjects row).
// Saved in: exam_results (one row per student per paper; created when the
// exam is scheduled, filled here while the exam is ongoing).
// Admin: /api/admin/marks   Teacher: /api/teacher/marks (only their own subjects)

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type AttendanceStatus = "pending" | "present" | "absent";

export type MarksRecord = {
  id: string;
  student_id: string;
  attendance_status: AttendanceStatus | string;
  marks_obtained: string | number | null; // Decimal from the database
  grade: string | null; // worked out by the backend from the exam's grading scale
  remarks: string | null;
  published_at: string | null; // published marks are locked
  entered_at: string | null;
  students: {
    id: string;
    admission_no: string | null;
    first_name: string;
    last_name: string | null;
  };
};

export type MarksRoster = {
  exam_subject: {
    id: string;
    max_marks: string | number;
    pass_marks: string | number;
    exams: { id: string; name: string; status: string };
    subjects: { id: string; name: string };
    sections: { id: string; name: string; classes: { id: string; name: string } };
  };
  total_students: number;
  pending: number;
  present: number;
  absent: number;
  records: MarksRecord[];
};

export type MarksInput = {
  student_id: string;
  attendance_status: "present" | "absent";
  marks_obtained: number | null; // null when absent
  remarks: string | null;
};

type Role = "admin" | "teacher";

export async function getMarksRoster(paperId: string, role: Role = "admin") {
  const res = await apiClient.get<ApiResponse<MarksRoster>>(
    `/${role}/marks/exam-subjects/${encodeURIComponent(paperId)}`
  );
  return res.data;
}

// Saves many students at once (max 500). Only while the exam is ongoing.
export async function saveMarks(paperId: string, records: MarksInput[], role: Role = "admin") {
  const res = await apiClient.post<ApiResponse<{ saved_count: number }>>(
    `/${role}/marks/exam-subjects/${encodeURIComponent(paperId)}/bulk`,
    { records }
  );
  return res.data;
}

// ---------- Teacher ----------

export type TeacherPaper = {
  id: string; // exam_subjects id
  exam_date: string | null;
  start_time: string | null;
  end_time: string | null;
  max_marks: string | number;
  pass_marks: string | number;
  room_no: string | null;
  subjects: { id: string; name: string };
  sections: { id: string; name: string; classes: { id: string; name: string } };
  exams: { id: string; name: string; exam_type: string | null; status: string };
};

// Papers of the logged-in teacher (only their own class + subject assignments),
// current academic year, for exams that are scheduled or later.
export async function getTeacherPapers() {
  const res = await apiClient.get<ApiResponse<TeacherPaper[]>>("/teacher/exams");
  return res.data;
}
