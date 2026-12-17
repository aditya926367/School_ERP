// Shared helpers for the read-only timetable pages (student, parent).
import type { TimetableEntry } from "../../api/common/timetableApi";

// Day names, 1 = Monday ... 7 = Sunday (same numbering as the backend)
export const WEEK_DAYS = [
  { value: 1, short: "Mon", label: "Monday" },
  { value: 2, short: "Tue", label: "Tuesday" },
  { value: 3, short: "Wed", label: "Wednesday" },
  { value: 4, short: "Thu", label: "Thursday" },
  { value: 5, short: "Fri", label: "Friday" },
  { value: 6, short: "Sat", label: "Saturday" },
  { value: 7, short: "Sun", label: "Sunday" },
];

// Today as 1 (Monday) ... 7 (Sunday)
export function todayDayOfWeek() {
  const day = new Date().getDay();
  return day === 0 ? 7 : day;
}

// Days to show: Monday to Saturday, plus Sunday only if something is on it
export function visibleDays(entries: TimetableEntry[]) {
  const hasSunday = entries.some((e) => e.day_of_week === 7);
  return WEEK_DAYS.filter((d) => d.value !== 7 || hasSunday);
}

// "13:05" -> "01:05 PM"
export function formatTime(value: string | null) {
  if (!value) return "--";
  const [h, m] = value.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour).padStart(2, "0")}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function entriesForDay(entries: TimetableEntry[], day: number) {
  return entries
    .filter((e) => e.day_of_week === day)
    .sort(
      (a, b) =>
        (a.start_time ?? "").localeCompare(b.start_time ?? "") || a.period_no - b.period_no
    );
}

export function isTeachingPeriod(entry: TimetableEntry) {
  return entry.period_type === "lecture" || entry.period_type === "practical";
}

// Earliest start and latest end across the week, e.g. "08:30 AM – 02:00 PM"
export function schoolHours(entries: TimetableEntry[]) {
  const starts = entries.map((e) => e.start_time).filter((t): t is string => Boolean(t)).sort();
  const ends = entries.map((e) => e.end_time).filter((t): t is string => Boolean(t)).sort();
  if (starts.length === 0 || ends.length === 0) return "—";
  return `${formatTime(starts[0])} – ${formatTime(ends[ends.length - 1])}`;
}

export function teacherName(entry: TimetableEntry) {
  if (!entry.teacher) return null;
  return `${entry.teacher.first_name} ${entry.teacher.last_name ?? ""}`.trim();
}

export function entryTitle(entry: TimetableEntry) {
  if (entry.subjects?.name) return entry.subjects.name;
  if (entry.title) return entry.title;
  return entry.period_type === "break" ? "Break" : `Period ${entry.period_no}`;
}

export function errorText(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}
