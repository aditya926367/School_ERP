// Parent > Class Timetable
// The class timetable of the logged-in parent's children (current academic year).
// Children come from GET /api/parent/children and each timetable from
// GET /api/parent/timetable/children/:id. The backend identifies the parent from
// the login session and refuses a child that is not theirs; nothing is kept in the browser.

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { BookOpen, CalendarDays, ChevronLeft, ChevronRight, Clock, UserRound } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import TimetableDayList from "../../components/common/TimetableDayList";
import { getChildTimetable, getMyChildren } from "../../../api/timetableApi";
import type { ParentChild, TimetableEntry } from "../../../api/timetableApi";
import {
  entriesForDay,
  errorText,
  isTeachingPeriod,
  schoolHours,
  todayDayOfWeek,
  visibleDays,
} from "../../utils/timetable";

export default function ParentTimetable() {
  const [children, setChildren] = useState<ParentChild[] | null>(null);
  const [childrenError, setChildrenError] = useState("");
  const [selectedStudent, setSelectedStudent] = useState("");
  const [selectedDay, setSelectedDay] = useState(() => Math.min(todayDayOfWeek(), 6));

  // Timetable of the selected child, tagged with the child it belongs to
  const [loaded, setLoaded] = useState<{ studentId: string; entries: TimetableEntry[]; error: string }>({
    studentId: "",
    entries: [],
    error: "",
  });

  useEffect(() => {
    let cancelled = false;
    getMyChildren()
      .then((data) => {
        if (cancelled) return;
        setChildren(data);
        setSelectedStudent(data[0]?.id ?? "");
      })
      .catch((err) => {
        if (!cancelled) setChildrenError(errorText(err, "Could not load your children."));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedStudent) return;
    let cancelled = false;
    getChildTimetable(selectedStudent)
      .then((entries) => {
        if (!cancelled) setLoaded({ studentId: selectedStudent, entries, error: "" });
      })
      .catch((err) => {
        if (!cancelled)
          setLoaded({ studentId: selectedStudent, entries: [], error: errorText(err, "Could not load the timetable.") });
      });
    return () => {
      cancelled = true;
    };
  }, [selectedStudent]);

  const timetableLoading = Boolean(selectedStudent) && loaded.studentId !== selectedStudent;
  const entries = useMemo(
    () => (loaded.studentId === selectedStudent ? loaded.entries : []),
    [loaded, selectedStudent]
  );
  const timetableError = loaded.studentId === selectedStudent ? loaded.error : "";

  const days = useMemo(() => visibleDays(entries), [entries]);
  const dayIndex = Math.max(0, days.findIndex((d) => d.value === selectedDay));
  const dayEntries = useMemo(() => entriesForDay(entries, selectedDay), [entries, selectedDay]);
  const selectedLabel = days.find((d) => d.value === selectedDay)?.label ?? days[0]?.label ?? "";
  const teachingToday = dayEntries.filter(isTeachingPeriod).length;
  const child = children?.find((c) => c.id === selectedStudent) ?? null;

  const goToDay = (direction: number) => {
    const next = days[Math.max(0, Math.min(days.length - 1, dayIndex + direction))];
    if (next) setSelectedDay(next.value);
  };

  if (children === null && !childrenError) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <DotsLoader block size="lg" label="Loading timetable" />
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Class Timetable</h1>
          <p className="mt-1 text-sm text-gray-500">View your child's weekly class schedule.</p>
        </div>

        {children && children.length > 0 && (
          <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3">
            <div className="rounded-lg bg-blue-100 p-2 text-blue-700">
              <UserRound size={20} />
            </div>
            <div>
              <label htmlFor="student" className="block text-xs text-gray-500">
                Select Child
              </label>
              <select
                id="student"
                value={selectedStudent}
                onChange={(event) => setSelectedStudent(event.target.value)}
                className="mt-1 bg-transparent text-sm font-semibold text-gray-900 outline-none"
              >
                {children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.class_name ? ` (${c.class_name}${c.section_name ? ` – ${c.section_name}` : ""})` : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {childrenError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {childrenError}
        </div>
      )}

      {children && children.length === 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          No children are linked to your account yet. Please contact the school office.
        </div>
      )}

      {child && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SummaryBox label="Selected Day" value={selectedLabel || "—"} icon={<CalendarDays size={25} className="text-blue-600" />} />
            <SummaryBox label="Teaching Periods" value={String(teachingToday)} icon={<BookOpen size={25} className="text-purple-600" />} />
            <SummaryBox label="School Hours" value={schoolHours(entries)} icon={<Clock size={25} className="text-green-600" />} />
          </div>

          <section className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-semibold text-gray-900">Weekly Schedule</h2>
                <p className="mt-1 text-sm text-gray-500">
                  {child.name}
                  {child.class_name && ` · Class ${child.class_name}${child.section_name ? ` – ${child.section_name}` : ""}`}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => goToDay(-1)}
                  disabled={dayIndex === 0}
                  className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Previous day"
                >
                  <ChevronLeft size={19} />
                </button>
                <span className="min-w-24 text-center text-sm font-semibold text-gray-800">{selectedLabel}</span>
                <button
                  type="button"
                  onClick={() => goToDay(1)}
                  disabled={dayIndex === days.length - 1}
                  className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Next day"
                >
                  <ChevronRight size={19} />
                </button>
              </div>
            </div>

            <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
              {days.map((day) => (
                <button
                  key={day.value}
                  type="button"
                  onClick={() => setSelectedDay(day.value)}
                  aria-pressed={selectedDay === day.value}
                  className={`min-w-24 rounded-lg px-4 py-3 text-sm font-medium transition ${
                    selectedDay === day.value
                      ? "bg-[#27348b] text-white"
                      : "border border-gray-200 text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {day.short}
                </button>
              ))}
            </div>

            <div className="mt-5">
              {timetableLoading ? (
                <DotsLoader block label="Loading timetable" />
              ) : timetableError ? (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {timetableError}
                </div>
              ) : (
                <TimetableDayList
                  entries={dayEntries}
                  emptyText={
                    entries.length === 0
                      ? "The class timetable hasn't been published yet."
                      : `Nothing is scheduled on ${selectedLabel}.`
                  }
                />
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function SummaryBox({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-gray-500">{label}</p>
          <p className="mt-2 truncate text-xl font-bold text-gray-900">{value}</p>
        </div>
        {icon}
      </div>
    </div>
  );
}
