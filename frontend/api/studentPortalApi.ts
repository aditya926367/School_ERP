// api/studentPortalApi.ts
// Student portal: typed calls to the /api/student/* endpoints.
// The backend finds the student from the login session; no student id is
// ever sent from the browser. The responses have the same shape as the
// parent portal's child views (same backend services), so those types are reused.
// Dashboard: studentDashboardApi.ts · Timetable: timetableApi.ts · Messages: messageApi.ts

import apiClient from "./apiClient";
import { getStudentDashboard } from "./studentDashboardApi";
import type {
  ChildAttendance,
  ChildExamSubject,
  ChildHomework,
  Pagination,
  ParentAnnouncement,
  ParentNotice,
  PublishedExam,
  ReportCard,
} from "./parentPortalApi";

export type {
  ChildAttendance as StudentAttendance,
  ChildExamSubject as StudentExamSubject,
  ChildHomework as StudentHomework,
  PublishedExam,
  ReportCard,
};

type ApiResponse<T> = { success: boolean; message?: string; data: T };

const q = (params: Record<string, string | number | undefined | null>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
};

// ---------- Context: who the student is, their class and the academic year ----------

export type StudentContext = {
  student: { id: string; admission_no: string; full_name: string };
  enrollment: {
    class_name: string;
    section_name: string | null;
    roll_no: string | null;
    class_teacher_name: string | null;
  } | null;
  // The dashboard sends the year's dates too (see resolveDashboardYear on the server)
  academic_year: { id: string; name: string; start_date: string; end_date: string } | null;
  // Today in the school's timezone (the server uses Asia/Kolkata for students)
  school_today: string;
};

const SCHOOL_TIMEZONE = "Asia/Kolkata";

export function schoolToday() {
  // en-CA formats as YYYY-MM-DD
  return new Date().toLocaleDateString("en-CA", { timeZone: SCHOOL_TIMEZONE });
}

export async function getStudentContext(signal?: AbortSignal): Promise<StudentContext> {
  const data = await getStudentDashboard({ recentLimit: 1, signal });
  const year = data.academic_year as StudentContext["academic_year"];
  return {
    student: data.student,
    enrollment: data.enrollment,
    academic_year: year && year.start_date ? year : null,
    school_today: schoolToday(),
  };
}

// ---------- Attendance ----------

export async function getMyAttendance(
  params: { academic_year_id: string; from_date: string; to_date: string },
  signal?: AbortSignal
) {
  const res = await apiClient.get<ApiResponse<ChildAttendance>>(`/student/attendance${q(params)}`, { signal });
  return res.data;
}

// ---------- Homework ----------

export async function getMyHomework(academicYearId: string, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<ChildHomework[]>>(`/student/homework${q({ academic_year_id: academicYearId })}`, { signal });
  return res.data;
}

export async function submitHomework(homeworkId: string, submissionText: string) {
  const res = await apiClient.post<ApiResponse<unknown>>(
    `/student/homework/${encodeURIComponent(homeworkId)}/submit`,
    { submission_text: submissionText }
  );
  return res.data;
}

// ---------- Exams and results ----------

export async function getMyExamSchedule(academicYearId?: string, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<ChildExamSubject[]>>(`/student/exams${q({ academic_year_id: academicYearId })}`, { signal });
  return res.data;
}

export async function getMyResults(academicYearId: string, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<PublishedExam[]>>(`/student/results${q({ academic_year_id: academicYearId })}`, { signal });
  return res.data;
}

export async function getMyReportCard(examId: string, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<ReportCard>>(`/student/results/exams/${encodeURIComponent(examId)}`, { signal });
  return res.data;
}

// ---------- Announcements and notices (published, for students) ----------

export async function getStudentAnnouncements(page = 1, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<{ records: ParentAnnouncement[]; pagination: Pagination }>>(
    `/student/announcements${q({ page, limit: 20 })}`, { signal }
  );
  return res.data;
}

export async function getStudentNotices(page = 1, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<{ records: ParentNotice[]; pagination: Pagination }>>(
    `/student/notices${q({ page, limit: 20 })}`, { signal }
  );
  return res.data;
}
