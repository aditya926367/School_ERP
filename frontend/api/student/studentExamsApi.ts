import apiClient from '../common/apiClient';
import { getStudentDashboard } from './studentPortalApi';
import type { TimetableEntry } from '../common/timetableApi';

type ExamStatus = 'scheduled' | 'ongoing' | 'completed' | 'published';
export type ExamSlot = { id: string; exam_id: string; exam_date: string | null; start_time: string | null; end_time: string | null; room_no: string | null; max_marks: string; instructions: string | null; subjects: { id: string; name: string }; exams: { id: string; name: string; status: ExamStatus } };
export type PublishedExam = { id: string; name: string; start_date: string | null; published_at: string; status: 'published' };
export type ReportCard = { exam: PublishedExam; report_card: { student: { first_name: string; last_name: string | null; admission_no: string }; section: { name: string; classes: { name: string } }; subjects: { exam_subject_id: string; subject: { name: string }; max_marks: string; pass_marks: string; marks_obtained: string | null; attendance_status: string; grade: string | null; remarks: string | null; result_status: string }[]; total_maximum_marks: string; total_obtained_marks: string; percentage: number | null; overall_grade: string | null; overall_status: string } };
async function read<T>(path: string, signal: AbortSignal): Promise<T> {
  const res = await apiClient.get<{ success: boolean; data: T }>(path, { signal });
  if (!res?.success || res.data == null) throw new Error('Invalid server response');
  return res.data;
}
export async function loadExamSchedule(signal: AbortSignal) {
  const rows = await read<ExamSlot[]>('/student/exams', signal);
  if (!Array.isArray(rows) || rows.some(r => !r.id || !r.subjects?.name || !r.exams?.id || !['scheduled','ongoing','completed','published'].includes(r.exams.status))) throw new Error('Invalid exam schedule');
  return rows;
}
export async function loadPublishedExams(signal: AbortSignal) {
  const dashboard = await getStudentDashboard(signal);
  if (!dashboard.academic_year) return { year: null, exams: [] as PublishedExam[] };
  const year = dashboard.academic_year;
  const rows = await read<PublishedExam[]>(`/student/results?${new URLSearchParams({ academic_year_id: year.id })}`, signal);
  if (!Array.isArray(rows) || rows.some(r => !r.id || r.status !== 'published' || !r.published_at)) throw new Error('Invalid published results');
  return { year, exams: rows };
}
export async function loadReportCard(id: string, signal: AbortSignal) {
  const data = await read<ReportCard>(`/student/results/exams/${encodeURIComponent(id)}`, signal);
  if (data.exam?.id !== id || data.exam.status !== 'published' || !data.exam.published_at || !data.report_card?.student || !data.report_card.section || !Array.isArray(data.report_card.subjects)) throw new Error('Invalid published report card');
  return data;
}
export async function loadStudentTimetable(signal: AbortSignal) {
  const rows = await read<TimetableEntry[]>('/student/timetable', signal);
  if (!Array.isArray(rows)) throw new Error('Invalid timetable response');
  return rows;
}
export function examClock(value: string | null | undefined): string | null {
  const m = /^(?:\d{4}-\d{2}-\d{2}T)?([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?Z?$/.exec(value?.trim() ?? '');
  if (!m) return null;
  const h = Number(m[1]);
  return `${String(h % 12 || 12).padStart(2,'0')}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`;
}
export function examTimeRange(start: string | null, end: string | null) {
  const a = examClock(start), b = examClock(end);
  return a && b ? `${a} – ${b}` : a ? `Starts ${a}` : b ? `Ends ${b}` : 'Time TBD';
}
export function examDate(value: string | null) {
  const d = value?.slice(0,10);
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return 'Date TBD';
  const date = new Date(`${d}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0,10) !== d ? 'Date TBD' : date.toLocaleDateString('en-IN',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
}
