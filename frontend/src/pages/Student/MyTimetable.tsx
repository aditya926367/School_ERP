// Student > My Timetable
// The logged-in student's class timetable for the current academic year.
// Loaded from GET /api/student/timetable: the backend finds the student and
// their class/section from the login session, so nothing is kept in the browser.

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { BookOpen, CalendarDays, Clock, GraduationCap } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import TimetableDayList from "../../components/common/TimetableDayList";
import { getMyStudentTimetable } from "../../../api/timetableApi";
import type { TimetableEntry } from "../../../api/timetableApi";
import {
  entriesForDay,
  errorText,
  isTeachingPeriod,
  schoolHours,
  todayDayOfWeek,
  visibleDays,
} from "../../utils/timetable";

export default function MyTimetable() {
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedDay, setSelectedDay] = useState(() => todayDayOfWeek());

  useEffect(() => {
    let cancelled = false;
    getMyStudentTimetable()
      .then((data) => {
        if (!cancelled) setEntries(data);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err, "Could not load your timetable."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const days = useMemo(() => visibleDays(entries), [entries]);
  const today = todayDayOfWeek();
  const dayEntries = useMemo(() => entriesForDay(entries, selectedDay), [entries, selectedDay]);

  const section = entries[0]?.sections ?? null;
  const daysScheduled = new Set(entries.map((e) => e.day_of_week)).size;
  const teachingPerWeek = entries.filter(isTeachingPeriod).length;
  const selectedLabel = days.find((d) => d.value === selectedDay)?.label ?? "Sunday";

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <DotsLoader block size="lg" label="Loading your timetable" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Timetable</h1>
          <p className="mt-1 text-sm text-gray-500">
            Your weekly classes, period timings, teachers, and rooms.
            {section && (
              <span className="ml-1 font-medium text-gray-700">
                Class {section.classes.name} – {section.name}
              </span>
            )}
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <Summary icon={<GraduationCap size={22} />} label="Class" value={section ? `${section.classes.name} – ${section.name}` : "—"} />
          <Summary icon={<CalendarDays size={22} />} label="Days Scheduled" value={String(daysScheduled)} />
          <Summary icon={<BookOpen size={22} />} label="Classes per Week" value={String(teachingPerWeek)} />
          <Summary icon={<Clock size={22} />} label="School Hours" value={schoolHours(entries)} />
        </div>

        {/* Day selector */}
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-7">
          {days.map((day) => {
            const selected = day.value === selectedDay;
            const count = entriesForDay(entries, day.value).length;
            return (
              <button
                key={day.value}
                type="button"
                onClick={() => setSelectedDay(day.value)}
                aria-pressed={selected}
                className={`rounded-xl border p-3 text-left transition ${
                  selected
                    ? "border-[#27348b] bg-[#27348b] text-white"
                    : "border-gray-200 bg-white text-gray-700 hover:border-[#27348b]/40"
                }`}
              >
                <p className="text-sm font-semibold">{day.short}</p>
                <p className={`mt-1 text-xs ${selected ? "text-white/80" : "text-gray-500"}`}>
                  {count} {count === 1 ? "period" : "periods"}
                </p>
                {day.value === today && (
                  <span
                    className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] ${
                      selected ? "bg-white/20" : "bg-[#27348b]/10 text-[#27348b]"
                    }`}
                  >
                    Today
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div>
          <h2 className="text-lg font-semibold text-gray-900">{selectedLabel}</h2>
          <p className="mt-1 text-sm text-gray-500">Your classes for the selected day.</p>
        </div>

        {!error && (
          <TimetableDayList
            entries={dayEntries}
            emptyText={
              entries.length === 0
                ? "Your class timetable hasn't been published yet."
                : `Nothing is scheduled on ${selectedLabel}.`
            }
          />
        )}
      </div>
    </div>
  );
}

function Summary({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="rounded-lg bg-[#27348b]/10 p-3 text-[#27348b]">{icon}</div>
      <div className="min-w-0">
        <p className="text-sm text-gray-500">{label}</p>
        <p className="mt-1 truncate text-lg font-bold text-gray-900">{value}</p>
      </div>
    </div>
  );
}
