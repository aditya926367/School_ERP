// api/timetableApi.ts
// Timetable (table: timetable_entries).
// Admin:   /api/admin/timetable   (create / edit / delete, every class)
// Teacher: /api/teacher/timetable (read only, their own periods in every class they teach)

import apiClient from "./apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type PeriodType = "lecture" | "practical" | "break" | "activity";

export type TimetableEntry = {
  id: string;
  academic_year_id: string;
  section_id: string;
  day_of_week: number; // 1 = Monday ... 7 = Sunday
  period_no: number;
  subject_id: string | null;
  teacher_staff_id: string | null;
  start_time: string | null; // "HH:mm"
  end_time: string | null;
  room_no: string | null;
  period_type: PeriodType | string;
  title: string | null;
  sections: { id: string; name: string; classes: { id: string; name: string } };
  subjects: { id: string; name: string; code: string | null } | null;
  teacher: { id: string; first_name: string; last_name: string | null; staff_code: string } | null;
};

export type TimetableOptions = {
  academic_year: { id: string; name: string; status: string } | null;
  sections: { section_id: string; class_id: string; class_name: string; section_name: string }[];
  // Subject -> teacher, as set on the Class-Subject-Teacher page
  class_subjects: {
    class_id: string;
    subject_id: string;
    subject_name: string;
    subject_code: string | null;
    teacher_staff_id: string | null;
    teacher_name: string | null;
    teacher_code: string | null;
  }[];
  days: { value: number; label: string }[];
};

export type TimetableInput = {
  academic_year_id: string;
  section_id: string;
  day_of_week: number;
  period_no: number;
  subject_id: string | null;
  teacher_staff_id: string | null;
  start_time: string;
  end_time: string;
  room_no: string | null;
  period_type: PeriodType;
  title: string | null;
};

export const DAY_NAMES = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// ---------- Admin ----------

export async function getTimetableOptions() {
  const res = await apiClient.get<ApiResponse<TimetableOptions>>("/admin/timetable/form-options");
  return res.data;
}

// Every class for the current year (or one section)
export async function getTimetable(sectionId?: string) {
  const query = sectionId ? `?section_id=${encodeURIComponent(sectionId)}` : "";
  const res = await apiClient.get<ApiResponse<TimetableEntry[]>>(`/admin/timetable${query}`);
  return res.data;
}

export async function createTimetableEntry(data: TimetableInput) {
  const res = await apiClient.post<ApiResponse<TimetableEntry>>("/admin/timetable", data);
  return res.data;
}

// Class/section and year cannot change: delete and create again for that
export async function updateTimetableEntry(
  id: string,
  data: Omit<TimetableInput, "academic_year_id" | "section_id">
) {
  const res = await apiClient.patch<ApiResponse<TimetableEntry>>(`/admin/timetable/${id}`, data);
  return res.data;
}

export async function deleteTimetableEntry(id: string) {
  await apiClient.delete(`/admin/timetable/${id}`);
}

// ---------- Teacher ----------

// The logged-in teacher's periods for the current year, across all their classes
export async function getMyTeacherTimetable() {
  const res = await apiClient.get<ApiResponse<TimetableEntry[]>>("/teacher/timetable");
  return res.data;
}

// One school period (from the whole school's timetable), e.g. Monday P1 08:00–08:40
export type PeriodSlot = {
  day_of_week: number;
  period_no: number;
  start_time: string | null; // "HH:mm"
  end_time: string | null;
  is_break: boolean;
  // Other period numbers whose usual time overlaps this one (timetable setup to check)
  overlaps_period_nos?: number[];
};

// Every period of the school day, so the teacher also sees free periods and breaks
export async function getSchoolPeriods() {
  const res = await apiClient.get<ApiResponse<PeriodSlot[]>>("/teacher/timetable/periods");
  return res.data;
}

// ---------- Student ----------

// The logged-in student's class timetable for the current year.
// The backend finds the student from the login session, so no id is sent.
export async function getMyStudentTimetable() {
  const res = await apiClient.get<ApiResponse<TimetableEntry[]>>("/student/timetable");
  return res.data;
}

// ---------- Parent ----------

export type ParentChild = {
  id: string;
  name: string;
  admission_no: string | null;
  class_name: string | null;
  section_name: string | null;
};

type ApiParentChild = {
  is_primary: boolean;
  students: {
    id: string;
    admission_no: string | null;
    first_name: string;
    last_name: string | null;
    status: string;
    student_enrollments: {
      classes: { id: string; name: string } | null;
      sections: { id: string; name: string } | null;
    }[];
  };
};

// Children linked to the logged-in parent (from the login session), primary first
export async function getMyChildren(): Promise<ParentChild[]> {
  const res = await apiClient.get<ApiResponse<ApiParentChild[]>>("/parent/children");
  return [...res.data]
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary))
    .map(({ students: s }) => {
      const enrollment = s.student_enrollments[0];
      return {
        id: s.id,
        name: `${s.first_name} ${s.last_name ?? ""}`.trim(),
        admission_no: s.admission_no,
        class_name: enrollment?.classes?.name ?? null,
        section_name: enrollment?.sections?.name ?? null,
      };
    });
}

// One child's class timetable. The backend checks the child belongs to this parent.
export async function getChildTimetable(studentId: string, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<TimetableEntry[]>>(
    `/parent/timetable/children/${encodeURIComponent(studentId)}`,
    { signal }
  );
  return res.data;
}
