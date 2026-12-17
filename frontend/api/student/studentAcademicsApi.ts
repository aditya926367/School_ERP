import apiClient from "../common/apiClient";
export type AttendanceData = { school_today: string; academic_year: { id: string; name: string; start_date: string; end_date: string } | null; records: { date: string; status: string }[] };
export type ClassesData = { academic_year: string | null; class_name: string | null; section_name: string | null; timetable_enabled: boolean; subjects: { id: string; name: string; code: string; description: string | null; teacher_id: string | null; teacher: string | null; rooms: string[]; periods_per_week: number | null }[] };
export async function getMyAttendance(signal: AbortSignal): Promise<AttendanceData> {
  const res = await apiClient.get<{ success: boolean; data: AttendanceData }>("/student/attendance", { signal });
  if (!res?.success || !res.data?.school_today || !Array.isArray(res.data.records)) throw new Error("Invalid attendance response");
  return res.data;
}
export async function getMyClasses(signal: AbortSignal): Promise<ClassesData> {
  const res = await apiClient.get<{ success: boolean; data: ClassesData }>("/student/classes", { signal });
  if (!res?.success || !Array.isArray(res.data?.subjects)) throw new Error("Invalid classes response");
  return res.data;
}
