// Student > My Timetable
// The logged-in student's class timetable for the current academic year.
// Loaded from GET /api/student/timetable: the backend finds the student and
// their class/section from the login session, so nothing is kept in the browser.

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { BookOpen, CalendarDays, Clock, GraduationCap } from "lucide-react";

import StudentAcademicRequest from "../../components/student/StudentAcademicRequest";
import TimetableDayList from "../../components/common/TimetableDayList";
import { loadStudentTimetable } from "../../../api/student/studentExamsApi";
import type { TimetableEntry } from "../../../api/common/timetableApi";
import {
  entriesForDay,
  isTeachingPeriod,
  schoolHours,
  visibleDays,
} from "../../utils/timetable";

export default function MyTimetable() {
  const [refresh, setRefresh] = useState(0);
  return <StudentAcademicRequest key={refresh} load={loadStudentTimetable} label="Loading your timetable">{entries => <TimetableBody entries={entries} refresh={() => setRefresh(v=>v+1)} />}</StudentAcademicRequest>;
}
function todayDayOfWeek() {
  const day = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Asia/Kolkata' }).format(new Date());
  return ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(day)+1;
}
function TimetableBody({entries, refresh}: {entries: TimetableEntry[]; refresh: () => void}) {
  const [selectedDay, setSelectedDay] = useState(() => todayDayOfWeek());
  const days = useMemo(() => { const list = visibleDays(entries); return selectedDay === 7 && !list.some(d => d.value === 7) ? [...list, { value: 7, short: "Sun", label: "Sunday" }] : list; }, [entries, selectedDay]);
  const today = todayDayOfWeek();
  const dayEntries = useMemo(() => entriesForDay(entries, selectedDay), [entries, selectedDay]);

  const section = entries[0]?.sections ?? null;
  const daysScheduled = new Set(entries.map((e) => e.day_of_week)).size;
  const teachingPerWeek = entries.filter(isTeachingPeriod).length;
  const selectedLabel = days.find((d) => d.value === selectedDay)?.label ?? "Sunday";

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

        <button type="button" onClick={refresh} className="rounded-lg border bg-white px-4 py-2 text-sm">Refresh</button>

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

          <TimetableDayList
            entries={dayEntries}
            emptyText={
              entries.length === 0
                ? "Your class timetable hasn't been published yet."
                : `Nothing is scheduled on ${selectedLabel}.`
            }
          />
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
        <p className="mt-1 break-words text-lg font-bold text-gray-900">{value}</p>
      </div>
    </div>
  );
}
