// One day of a class timetable (read-only), used by the student and parent pages.
import { CalendarDays, Clock, MapPin, UserRound } from "lucide-react";
import type { TimetableEntry } from "../../../api/common/timetableApi";
import { entryTitle, formatTime, teacherName } from "../../utils/timetable";

const TYPE_STYLES: Record<string, string> = {
  lecture: "border-blue-400 bg-blue-50",
  practical: "border-green-400 bg-green-50",
  activity: "border-amber-400 bg-amber-50",
  break: "border-gray-300 bg-gray-50",
};

const TYPE_LABELS: Record<string, string> = {
  lecture: "Lecture",
  practical: "Practical",
  activity: "Activity",
  break: "Break",
};

type Props = {
  entries: TimetableEntry[];
  emptyText: string;
};

export default function TimetableDayList({ entries, emptyText }: Props) {
  if (entries.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
        <CalendarDays className="mx-auto text-gray-400" size={36} />
        <h3 className="mt-3 font-semibold text-gray-900">No classes scheduled</h3>
        <p className="mt-1 text-sm text-gray-500">{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {entries.map((entry) => {
        const isBreak = entry.period_type === "break";
        const teacher = teacherName(entry);

        return (
          <div
            key={entry.id}
            className={`flex flex-col gap-3 rounded-xl border-l-4 p-4 sm:flex-row sm:items-center ${
              TYPE_STYLES[entry.period_type] ?? TYPE_STYLES.lecture
            }`}
          >
            <div className="min-w-40">
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                <Clock size={16} className="shrink-0 text-gray-500" />
                {formatTime(entry.start_time)} – {formatTime(entry.end_time)}
              </div>
              <p className="mt-1 text-xs text-gray-500">Period {entry.period_no}</p>
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-gray-900">{entryTitle(entry)}</h3>
              {!isBreak && teacher && (
                <p className="mt-1 flex items-center gap-2 text-sm text-gray-600">
                  <UserRound size={15} />
                  {teacher}
                </p>
              )}
            </div>

            <div className="flex items-center gap-3 text-sm text-gray-600 sm:min-w-36 sm:justify-end">
              {entry.room_no && (
                <span className="flex items-center gap-1.5">
                  <MapPin size={16} className="shrink-0 text-gray-500" />
                  {entry.room_no}
                </span>
              )}
              <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-medium text-gray-600">
                {TYPE_LABELS[entry.period_type] ?? entry.period_type}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
