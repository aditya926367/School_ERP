// Parent > Class Timetable
// The class timetable of the logged-in parent's children (current academic year).
// Children come from GET /api/parent/children (shared selected child, see
// utils/parentChildSelection.ts) and each timetable from
// GET /api/parent/timetable/children/:id. The backend identifies the parent from
// the login session and refuses a child that is not theirs.

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { BookOpen, CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import TimetableDayList from "../../components/common/TimetableDayList";
import { getChildTimetable } from "../../../api/common/timetableApi";
import type { TimetableEntry } from "../../../api/common/timetableApi";
import { PARENT_POLICIES, useParentChildren, useParentResource } from "../../utils/parentChildSelection";
import { ChildPicker, ErrorBox, ResourceStatus } from "../../components/parent/ParentPortalUi";
import { childGate, errorMessage } from "../../utils/parentFormat";
import {
  entriesForDay,
  isTeachingPeriod,
  schoolHours,
  todayDayOfWeek,
  visibleDays,
} from "../../utils/timetable";

export default function ParentTimetable() {
  const selection = useParentChildren();
  const selectedStudent = selection.selectedId;
  const [selectedDay, setSelectedDay] = useState(() => Math.min(todayDayOfWeek(), 6));

  // Timetable of the selected child (whole week, one request; switching the
  // day only filters it). Cached per account and child, see parentDataCache.
  const timetable = useParentResource<TimetableEntry[]>(
    "timetable",
    PARENT_POLICIES.timetable,
    [selectedStudent],
    selectedStudent ? (signal) => getChildTimetable(selectedStudent, signal) : null,
    [selectedStudent]
  );
  const timetableLoading = timetable.loading;
  const loadedEntries = timetable.data;
  const entries = useMemo(() => loadedEntries ?? [], [loadedEntries]);
  const timetableError = !loadedEntries && timetable.error ? errorMessage(timetable.error, "Could not load the timetable.") : "";

  const days = useMemo(() => visibleDays(entries), [entries]);
  const dayIndex = Math.max(0, days.findIndex((d) => d.value === selectedDay));
  const dayEntries = useMemo(() => entriesForDay(entries, selectedDay), [entries, selectedDay]);
  const selectedLabel = days.find((d) => d.value === selectedDay)?.label ?? days[0]?.label ?? "";
  const teachingToday = dayEntries.filter(isTeachingPeriod).length;
  const selected = selection.selected;
  const child = selected
    ? {
        name: selected.name,
        class_name: selected.enrollment?.class_name ?? null,
        section_name: selected.enrollment?.section_name ?? null,
      }
    : null;
  const gate = childGate(selection, "timetable");

  const goToDay = (direction: number) => {
    const next = days[Math.max(0, Math.min(days.length - 1, dayIndex + direction))];
    if (next) setSelectedDay(next.value);
  };

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Class Timetable</h1>
          <p className="mt-1 text-sm text-gray-500">View your child's weekly class schedule.</p>
        </div>

        <ChildPicker selection={selection} />
      </div>

      {gate}

      {!gate && <ResourceStatus r={timetable} />}

      {!gate && child && (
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
                <ErrorBox message={timetableError} onRetry={timetable.retry} pending={timetable.pending} />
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
          {/* BUG-PAR-07: wrap instead of cutting off long values such as "08:00 AM – 02:30 PM" */}
          <p className="mt-2 break-words text-lg font-bold leading-snug text-gray-900 sm:text-xl">{value}</p>
        </div>
        {icon}
      </div>
    </div>
  );
}
