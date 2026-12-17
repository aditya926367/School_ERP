import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CalendarClock,
  Coffee,
  GraduationCap,
  Clock,
} from "lucide-react";
import {
  DAY_NAMES,
  getMyTeacherTimetable,
  getSchoolPeriods,
} from "../../../api/common/timetableApi";
import type { PeriodSlot, TimetableEntry } from "../../../api/common/timetableApi";
import DotsLoader from "../../components/common/DotsLoader";
import { WEEK_DAYS, formatTime, todayDayOfWeek } from "../../utils/timetable";

type ClassStatus = "Completed" | "In Progress" | "Upcoming";

// One line of the day table: a school period, and what this teacher has in it
type DayRow = {
  period_no: number;
  start_time: string | null;
  end_time: string | null;
  is_break: boolean;
  // Other periods at an overlapping time in the school's timetables
  overlaps: number[];
  entries: TimetableEntry[]; // empty = free period (or break)
};

function nowHHmm() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

// Status within the current week: earlier days are done, later days are upcoming
function getStatus(
  day: number,
  start: string | null,
  end: string | null,
  today: number,
  now: string
): ClassStatus {
  if (day < today) return "Completed";
  if (day > today) return "Upcoming";
  if (end && end <= now) return "Completed";
  if (start && start <= now) return "In Progress";
  return "Upcoming";
}

// "2" + "A" -> "Class 2-A"; "Class 2" + "A" -> "Class 2-A"
function classLabel(entry: TimetableEntry) {
  const name = entry.sections.classes.name;
  return `${/^class\b/i.test(name) ? name : `Class ${name}`}-${entry.sections.name}`;
}

function subjectLabel(entry: TimetableEntry) {
  if (entry.subjects?.name) return entry.subjects.name;
  if (entry.title) return entry.title;
  return entry.period_type === "break" ? "Break" : "Period";
}

function timeRange(start: string | null, end: string | null) {
  if (!start && !end) return "--";
  return `${formatTime(start)} – ${formatTime(end)}`;
}

// The usual time of each period number across the week (for days with no slots of their own)
function typicalSlots(slots: PeriodSlot[]) {
  const byPeriod = new Map<number, Map<string, { slot: PeriodSlot; count: number }>>();
  for (const s of slots) {
    const times = byPeriod.get(s.period_no) ?? new Map();
    const key = `${s.start_time}|${s.end_time}|${s.is_break}`;
    const hit = times.get(key);
    times.set(key, { slot: s, count: (hit?.count ?? 0) + 1 });
    byPeriod.set(s.period_no, times);
  }
  return [...byPeriod.values()]
    .map((times) => [...times.values()].sort((a, b) => b.count - a.count)[0].slot)
    .sort((a, b) => a.period_no - b.period_no);
}

// Every period of the day: school periods, plus any of the teacher's periods not in them
function buildDayRows(
  day: number,
  slots: PeriodSlot[],
  typical: PeriodSlot[],
  entries: TimetableEntry[]
): DayRow[] {
  const daySlots = slots.filter((s) => s.day_of_week === day);
  const base = daySlots.length > 0 ? daySlots : typical;

  const rows = new Map<number, DayRow>();
  for (const s of base) {
    rows.set(s.period_no, {
      period_no: s.period_no,
      start_time: s.start_time,
      end_time: s.end_time,
      is_break: s.is_break,
      overlaps: s.overlaps_period_nos ?? [],
      entries: [],
    });
  }

  for (const e of entries.filter((x) => x.day_of_week === day)) {
    const row = rows.get(e.period_no) ?? {
      period_no: e.period_no,
      start_time: e.start_time,
      end_time: e.end_time,
      is_break: false,
      overlaps: [],
      entries: [],
    };
    // The teacher's own row is the truth for their class time
    row.start_time = e.start_time ?? row.start_time;
    row.end_time = e.end_time ?? row.end_time;
    row.is_break = false;
    row.entries.push(e);
    rows.set(e.period_no, row);
  }

  return [...rows.values()].sort(
    (a, b) =>
      (a.start_time ?? "99").localeCompare(b.start_time ?? "99") || a.period_no - b.period_no
  );
}

export default function MyTimetable() {
  const today = todayDayOfWeek();
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [slots, setSlots] = useState<PeriodSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [periodsError, setPeriodsError] = useState(false);
  // 1..7 = that day; 0 = the full week grid
  const [selectedDay, setSelectedDay] = useState(today === 7 ? 1 : today);
  const [now, setNow] = useState(nowHHmm);

  useEffect(() => {
    let cancelled = false;

    Promise.allSettled([getMyTeacherTimetable(), getSchoolPeriods()]).then(
      ([mine, periods]) => {
        if (cancelled) return;
        if (mine.status === "fulfilled") setTimetable(mine.value);
        else
          setError(
            mine.reason instanceof Error ? mine.reason.message : "Failed to load your timetable."
          );
        // Without the school periods the table still shows the teacher's own classes
        if (periods.status === "fulfilled") setSlots(periods.value);
        else setPeriodsError(true);
        setLoading(false);
      }
    );

    // Keep Completed / In Progress / Upcoming current
    const timer = window.setInterval(() => setNow(nowHHmm()), 60_000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  // Monday–Saturday always; Sunday only when something is scheduled on it
  const weekdays = useMemo(() => {
    const hasSunday =
      timetable.some((e) => e.day_of_week === 7) || slots.some((s) => s.day_of_week === 7);
    return WEEK_DAYS.filter((d) => d.value !== 7 || hasSunday);
  }, [timetable, slots]);

  const typical = useMemo(() => typicalSlots(slots), [slots]);

  const rowsByDay = useMemo(() => {
    const map = new Map<number, DayRow[]>();
    for (const d of weekdays) map.set(d.value, buildDayRows(d.value, slots, typical, timetable));
    return map;
  }, [weekdays, slots, typical, timetable]);

  const classCount = (day: number) => timetable.filter((e) => e.day_of_week === day).length;

  const dayRows = selectedDay === 0 ? [] : rowsByDay.get(selectedDay) ?? [];
  const teachingRows = dayRows.filter((r) => r.entries.length > 0);
  const freeCount = dayRows.filter((r) => r.entries.length === 0 && !r.is_break).length;
  const completedCount = teachingRows.filter(
    (r) => getStatus(selectedDay, r.start_time, r.end_time, today, now) === "Completed"
  ).length;

  // Full-page loader (same as the dashboard) until the timetable is loaded
  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading your timetable" />
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-5 bg-slate-50 p-4 sm:p-6">
      {/* Heading */}
      <div>
        <div className="mb-2 flex items-center gap-2 text-sm text-gray-500">
          <GraduationCap size={17} />
          <span>Teacher Portal</span>
          <span>/</span>
          <span>Timetable</span>
        </div>

        <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">My Timetable</h1>
        <p className="mt-1 text-sm text-gray-500">
          Pick a day to see every period with its time, your classes and your free periods.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {periodsError && !error && (
        <div className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Could not load the school's period timings, so only your own classes are shown.
        </div>
      )}

      {/* Summary for the selected day */}
      {selectedDay !== 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <SummaryCard
            title={`Classes on ${DAY_NAMES[selectedDay]}`}
            value={teachingRows.length}
            icon={<BookOpen size={19} />}
            color="bg-indigo-100 text-indigo-600"
          />
          <SummaryCard
            title="Free Periods"
            value={freeCount}
            icon={<Clock size={19} />}
            color="bg-slate-100 text-slate-600"
          />
          <SummaryCard
            title="Completed"
            value={completedCount}
            icon={<CheckCircle2 size={19} />}
            color="bg-emerald-100 text-emerald-600"
          />
          <SummaryCard
            title="Upcoming"
            value={teachingRows.length - completedCount}
            icon={<CalendarClock size={19} />}
            color="bg-amber-100 text-amber-600"
          />
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        {/* Day picker */}
        <div className="flex flex-wrap gap-2 border-b border-gray-100 p-3">
          {weekdays.map((d) => {
            const active = selectedDay === d.value;
            const count = classCount(d.value);
            return (
              <button
                key={d.value}
                onClick={() => setSelectedDay(d.value)}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-gray-50 text-gray-700 hover:bg-indigo-50 hover:text-indigo-700"
                }`}
              >
                <span className="hidden sm:inline">{d.label}</span>
                <span className="sm:hidden">{d.short}</span>
                {d.value === today && (
                  <span
                    className={`rounded px-1 text-[10px] uppercase ${
                      active ? "bg-white/20" : "bg-indigo-100 text-indigo-600"
                    }`}
                  >
                    Today
                  </span>
                )}
                <span
                  className={`rounded-full px-1.5 text-xs ${
                    active ? "bg-white/20" : "bg-white text-gray-500"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          <button
            onClick={() => setSelectedDay(0)}
            className={`ml-auto flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
              selectedDay === 0
                ? "bg-indigo-600 text-white shadow-sm"
                : "border border-indigo-200 text-indigo-700 hover:bg-indigo-50"
            }`}
          >
            <CalendarDays size={16} />
            Full Week
          </button>
        </div>

        {selectedDay === 0 ? (
          <WeekGrid
            weekdays={weekdays}
            rowsByDay={rowsByDay}
            typical={typical}
            today={today}
            onPickDay={setSelectedDay}
          />
        ) : dayRows.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <Clock className="mx-auto mb-2 text-gray-300" size={28} />
            <p className="text-sm font-medium text-gray-700">
              No periods on {DAY_NAMES[selectedDay]}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              The school timetable has nothing on this day yet.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Period</th>
                  <th className="px-4 py-3 font-semibold">Time</th>
                  <th className="px-4 py-3 font-semibold">Class</th>
                  <th className="px-4 py-3 font-semibold">Subject</th>
                  <th className="px-4 py-3 font-semibold">Room</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {dayRows.map((row) => {
                  const status =
                    row.entries.length > 0
                      ? getStatus(selectedDay, row.start_time, row.end_time, today, now)
                      : null;
                  const live = status === "In Progress";

                  if (row.is_break && row.entries.length === 0) {
                    return (
                      <tr key={row.period_no} className="bg-amber-50/50">
                        <td className="px-4 py-2.5 font-semibold text-amber-700">
                          P{row.period_no}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-amber-700">
                          {timeRange(row.start_time, row.end_time)}
                        </td>
                        <td colSpan={4} className="px-4 py-2.5 font-medium text-amber-700">
                          <span className="inline-flex items-center gap-1.5">
                            <Coffee size={15} /> Break
                          </span>
                        </td>
                      </tr>
                    );
                  }

                  if (row.entries.length === 0) {
                    return (
                      <tr key={row.period_no}>
                        <td className="px-4 py-3 font-semibold text-gray-400">P{row.period_no}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-400">
                          {timeRange(row.start_time, row.end_time)}
                        </td>
                        <td colSpan={4} className="px-4 py-3 italic text-gray-400">
                          Free period
                          {row.overlaps.length > 0 && (
                            <span className="ml-2 not-italic text-xs text-amber-700">
                              Same time as {row.overlaps.map((no) => `P${no}`).join(", ")} in the school timetable · ask the admin to check the period setup
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr
                      key={row.period_no}
                      className={live ? "bg-amber-50 ring-1 ring-inset ring-amber-300" : ""}
                    >
                      <td className="px-4 py-3 font-bold text-indigo-700">P{row.period_no}</td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-900">
                        {timeRange(row.start_time, row.end_time)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-gray-900">
                        {row.entries.map((e) => (
                          <div key={e.id}>{classLabel(e)}</div>
                        ))}
                      </td>
                      <td className="px-4 py-3 capitalize text-indigo-600">
                        {row.entries.map((e) => (
                          <div key={e.id}>
                            {subjectLabel(e)}
                            {e.period_type === "practical" && (
                              <span className="ml-1 text-xs normal-case text-gray-500">
                                (practical)
                              </span>
                            )}
                          </div>
                        ))}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {row.entries.map((e) => (
                          <div key={e.id}>
                            {e.room_no ?? <span className="text-gray-400">—</span>}
                          </div>
                        ))}
                      </td>
                      <td className="px-4 py-3">
                        {status && <StatusBadge status={status} />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// Days down the side, periods across the top
function WeekGrid({
  weekdays,
  rowsByDay,
  typical,
  today,
  onPickDay,
}: {
  weekdays: typeof WEEK_DAYS;
  rowsByDay: Map<number, DayRow[]>;
  typical: PeriodSlot[];
  today: number;
  onPickDay: (day: number) => void;
}) {
  const periodNos = [
    ...new Set([...rowsByDay.values()].flat().map((r) => r.period_no)),
  ].sort((a, b) => a - b);

  if (periodNos.length === 0) {
    return (
      <div className="px-5 py-12 text-center">
        <Clock className="mx-auto mb-2 text-gray-300" size={28} />
        <p className="text-sm font-medium text-gray-700">No timetable yet</p>
        <p className="mt-1 text-xs text-gray-500">
          The admin has not set up the school timetable for this year.
        </p>
      </div>
    );
  }

  const headerTime = (p: number) => typical.find((s) => s.period_no === p);

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead className="bg-gray-50 text-xs text-gray-500">
          <tr>
            <th className="sticky left-0 z-10 bg-gray-50 px-3 py-3 text-left font-semibold uppercase tracking-wide">
              Day
            </th>
            {periodNos.map((p) => {
              const t = headerTime(p);
              return (
                <th key={p} className="min-w-[110px] px-2 py-2 text-center font-semibold">
                  <div className="text-gray-700">P{p}</div>
                  {t?.start_time && (
                    <div className="mt-0.5 whitespace-nowrap text-[10px] font-normal text-gray-400">
                      {formatTime(t.start_time)}
                    </div>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {weekdays.map((d) => {
            const rows = rowsByDay.get(d.value) ?? [];
            return (
              <tr key={d.value} className={d.value === today ? "bg-indigo-50/40" : ""}>
                <td className="sticky left-0 z-10 bg-inherit px-3 py-2">
                  <button
                    onClick={() => onPickDay(d.value)}
                    className="font-semibold text-gray-900 hover:text-indigo-600 hover:underline"
                  >
                    {d.short}
                  </button>
                  {d.value === today && (
                    <div className="text-[10px] font-semibold uppercase text-indigo-500">Today</div>
                  )}
                </td>
                {periodNos.map((p) => {
                  const row = rows.find((r) => r.period_no === p);
                  if (!row) {
                    return (
                      <td key={p} className="px-2 py-2 text-center text-gray-300">
                        —
                      </td>
                    );
                  }
                  if (row.entries.length === 0) {
                    return (
                      <td
                        key={p}
                        className={`px-2 py-2 text-center text-xs ${
                          row.is_break ? "bg-amber-50/60 text-amber-600" : "text-gray-300"
                        }`}
                      >
                        {row.is_break ? "Break" : "Free"}
                      </td>
                    );
                  }
                  return (
                    <td key={p} className="px-1.5 py-1.5">
                      {row.entries.map((e) => (
                        <div
                          key={e.id}
                          title={`${timeRange(row.start_time, row.end_time)}${
                            e.room_no ? ` · Room ${e.room_no}` : ""
                          }`}
                          className="rounded-md bg-indigo-50 px-2 py-1 text-center"
                        >
                          <div className="truncate text-xs font-semibold capitalize text-indigo-700">
                            {subjectLabel(e)}
                          </div>
                          <div className="truncate text-[11px] text-gray-600">{classLabel(e)}</div>
                        </div>
                      ))}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="border-t border-gray-100 px-4 py-2 text-xs text-gray-400">
        Times under each period are the usual start time. Click a day to see its exact timings.
      </p>
    </div>
  );
}

const statusStyles: Record<ClassStatus, string> = {
  Completed: "bg-emerald-50 text-emerald-700",
  "In Progress": "bg-amber-100 text-amber-800",
  Upcoming: "bg-blue-50 text-blue-700",
};

function StatusBadge({ status }: { status: ClassStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${statusStyles[status]}`}
    >
      {status === "Completed" && <CheckCircle2 size={13} />}
      {status === "In Progress" ? "Now" : status}
    </span>
  );
}

function SummaryCard({
  title,
  value,
  icon,
  color,
}: {
  title: string;
  value: number;
  icon: ReactNode;
  color: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
      <div>
        <p className="text-xs text-gray-500">{title}</p>
        <p className="mt-1 text-xl font-bold text-gray-900">{value}</p>
      </div>
      <div className={`rounded-lg p-2 ${color}`}>{icon}</div>
    </div>
  );
}
