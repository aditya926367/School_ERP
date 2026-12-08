import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  CalendarDays,
  Clock,
  BookOpen,
  MapPin,
  ChevronRight,
  GraduationCap,
  CheckCircle2,
  CalendarClock,
  Loader2,
} from "lucide-react";
import { DAY_NAMES, getMyTeacherTimetable } from "../../../api/timetableApi";
import type { TimetableEntry } from "../../../api/timetableApi";

type ClassStatus = "Completed" | "In Progress" | "Upcoming";

// 1 = Monday ... 7 = Sunday (same as the backend)
function todayDayOfWeek() {
  const jsDay = new Date().getDay(); // 0 = Sunday
  return jsDay === 0 ? 7 : jsDay;
}

function nowHHmm() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

// Status within the current week: earlier days are done, later days are upcoming
function getStatus(entry: TimetableEntry, today: number, now: string): ClassStatus {
  if (entry.day_of_week < today) return "Completed";
  if (entry.day_of_week > today) return "Upcoming";
  if (entry.end_time && entry.end_time <= now) return "Completed";
  if (entry.start_time && entry.start_time <= now) return "In Progress";
  return "Upcoming";
}

function formatTime(value: string | null) {
  if (!value) return "--";
  const [h, m] = value.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour).padStart(2, "0")}:${String(m).padStart(2, "0")} ${suffix}`;
}
const timetable: TimetableEntry[] = [];

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export default function MyTimetable() {
  const today = todayDayOfWeek();
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedDay, setSelectedDay] = useState(today);
  const [view, setView] = useState<"Day" | "Week">("Week");
  const [now, setNow] = useState(nowHHmm);

  useEffect(() => {
    let cancelled = false;

    getMyTeacherTimetable()
      .then((data) => {
        if (!cancelled) setTimetable(data);
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setError(err instanceof Error ? err.message : "Failed to load your timetable.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // Keep Completed / Upcoming current
    const timer = window.setInterval(() => setNow(nowHHmm()), 60_000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  // Monday–Saturday always; Sunday only when something is scheduled on it
  const weekdays = useMemo(() => {
    const days = [1, 2, 3, 4, 5, 6];
    if (timetable.some((e) => e.day_of_week === 7) || today === 7) days.push(7);
    return days;
  }, [timetable, today]);

  const entriesFor = (day: number) => timetable.filter((item) => item.day_of_week === day);

  const dayEntries = entriesFor(selectedDay);
  const completedCount = dayEntries.filter(
    (item) => getStatus(item, today, now) === "Completed"
  ).length;
  const upcomingCount = dayEntries.length - completedCount;

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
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
          View your weekly teaching schedule and classroom assignments.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard
          title={`Classes on ${DAY_NAMES[selectedDay]}`}
          value={dayEntries.length}
          icon={<BookOpen size={21} />}
          color="bg-indigo-100 text-indigo-600"
        />
        <SummaryCard
          title="Completed"
          value={completedCount}
          icon={<CheckCircle2 size={21} />}
          color="bg-emerald-100 text-emerald-600"
        />
        <SummaryCard
          title="Upcoming"
          value={upcomingCount}
          icon={<CalendarClock size={21} />}
          color="bg-amber-100 text-amber-600"
        />
      </div>

      {/* Timetable controls */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-gray-900">Teaching Schedule</h2>
            <p className="mt-1 text-sm text-gray-500">Select a weekday to see your classes.</p>
          </div>

          <div className="inline-flex w-fit rounded-xl bg-gray-100 p-1">
            {(["Day", "Week"] as const).map((item) => (
              <button
                key={item}
                onClick={() => setView(item)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  view === item
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-gray-500 hover:text-gray-800"
                }`}
              >
                {item} View
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {weekdays.map((day) => {
            const count = entriesFor(day).length;

            return (
              <button
                key={day}
                onClick={() => setSelectedDay(day)}
                className={`rounded-xl border p-3 text-left transition ${
                  selectedDay === day
                    ? "border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500"
                    : "border-gray-200 hover:border-indigo-300"
                }`}
              >
                <p
                  className={`text-sm font-semibold ${
                    selectedDay === day ? "text-indigo-700" : "text-gray-800"
                  }`}
                >
                  {DAY_NAMES[day]}
                  {day === today && (
                    <span className="ml-1 text-xs font-medium text-indigo-500">(Today)</span>
                  )}
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  {count} {count === 1 ? "class" : "classes"}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500 shadow-sm">
          <Loader2 className="mx-auto mb-2 animate-spin" size={22} />
          Loading your timetable...
        </div>
      ) : (
        <>
          {/* Day view */}
          {view === "Day" && (
            <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
              <div className="flex items-center gap-3 border-b border-gray-100 p-5">
                <div className="rounded-xl bg-indigo-100 p-3 text-indigo-600">
                  <CalendarDays size={22} />
                </div>
                <div>
                  <h2 className="font-bold text-gray-900">{DAY_NAMES[selectedDay]}</h2>
                  <p className="mt-1 text-sm text-gray-500">
                    {dayEntries.length} scheduled classes
                  </p>
                </div>
              </div>

              <div className="divide-y divide-gray-100">
                {dayEntries.length > 0 ? (
                  dayEntries.map((item) => (
                    <ClassRow key={item.id} item={item} status={getStatus(item, today, now)} />
                  ))
                ) : (
                  <EmptyDay />
                )}
              </div>
            </div>
          )}

          {/* Week view */}
          {view === "Week" && (
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              {weekdays.map((day) => {
                const entries = entriesFor(day);

                return (
                  <div
                    key={day}
                    className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"
                  >
                    <button
                      onClick={() => {
                        setSelectedDay(day);
                        setView("Day");
                      }}
                      className="flex w-full items-center justify-between border-b border-gray-100 p-5 text-left transition hover:bg-gray-50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="rounded-xl bg-indigo-100 p-3 text-indigo-600">
                          <CalendarDays size={20} />
                        </div>
                        <div>
                          <h2 className="font-bold text-gray-900">{DAY_NAMES[day]}</h2>
                          <p className="mt-1 text-xs text-gray-500">
                            {entries.length} scheduled classes
                          </p>
                        </div>
                      </div>
                      <ChevronRight size={19} className="text-gray-400" />
                    </button>

                    <div className="divide-y divide-gray-100">
                      {entries.length > 0 ? (
                        entries.map((item) => (
                          <ClassRow
                            key={item.id}
                            item={item}
                            status={getStatus(item, today, now)}
                          />
                        ))
                      ) : (
                        <EmptyDay />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

const statusStyles: Record<ClassStatus, string> = {
  Completed: "bg-emerald-100 text-emerald-700",
  "In Progress": "bg-amber-100 text-amber-700",
  Upcoming: "bg-blue-100 text-blue-700",
};

function ClassRow({ item, status }: { item: TimetableEntry; status: ClassStatus }) {
  const subject = item.subjects?.name ?? item.title ?? "Period";

  return (
    <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <div className="min-w-[88px] rounded-lg bg-gray-50 px-3 py-2 text-center">
          <p className="text-xs font-bold text-gray-800">{formatTime(item.start_time)}</p>
          <p className="mt-1 text-[11px] text-gray-500">{formatTime(item.end_time)}</p>
        </div>

        <div>
          <h3 className="font-semibold text-gray-900">{subject}</h3>
          <p className="mt-1 text-sm text-gray-500">
            {item.sections.classes.name}-{item.sections.name} · Period {item.period_no}
            <span className="capitalize"> · {item.period_type}</span>
          </p>
          {item.room_no && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-gray-500">
              <MapPin size={13} />
              {item.room_no}
            </p>
          )}
        </div>
      </div>

      <span
        className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[status]}`}
      >
        {status === "Completed" && <CheckCircle2 size={14} />}
        {status}
      </span>
    </div>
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
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">{value}</p>
        </div>
        <div className={`rounded-xl p-3 ${color}`}>{icon}</div>
      </div>
    </div>
  );
}

function EmptyDay() {
  return (
    <div className="px-5 py-8 text-center">
      <Clock className="mx-auto mb-2 text-gray-300" size={25} />
      <p className="text-sm font-medium text-gray-700">No classes scheduled</p>
      <p className="mt-1 text-xs text-gray-500">There are no classes assigned for this day.</p>
    </div>
  );
}
