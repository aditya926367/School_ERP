// Month grid for Admin > Academic Calendar.
// Shows the holidays/events loaded from the backend on a real calendar.
// Click an empty day to add an event on it, click an event to edit it.

import { ChevronLeft, ChevronRight } from "lucide-react";

export type CalendarHoliday = {
  id: string;
  title: string;
  start: string; // YYYY-MM-DD
  end: string | null; // YYYY-MM-DD
  type: string;
  description: string;
};

type Props = {
  month: string; // YYYY-MM
  holidays: CalendarHoliday[];
  today: string; // YYYY-MM-DD
  minDate: string; // academic year start, YYYY-MM-DD
  maxDate: string; // academic year end, YYYY-MM-DD
  readOnly: boolean;
  typeStyle: (type: string) => string;
  typeLabel: (type: string) => string;
  onMonthChange: (month: string) => void;
  onDayClick: (date: string) => void;
  onHolidayClick: (holiday: CalendarHoliday) => void;
};

const MAX_VISIBLE = 3;

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function isoOf(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function shiftMonth(month: string, delta: number) {
  const d = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

// Weekday headers from the browser's locale, week starting Monday
const WEEKDAYS = Array.from({ length: 7 }, (_, i) =>
  new Date(2024, 0, 1 + i).toLocaleDateString("en-IN", { weekday: "short" })
);

export default function HolidayMonthGrid({
  month,
  holidays,
  today,
  minDate,
  maxDate,
  readOnly,
  typeStyle,
  typeLabel,
  onMonthChange,
  onDayClick,
  onHolidayClick,
}: Props) {
  const year = Number(month.slice(0, 4));
  const monthIndex = Number(month.slice(5, 7)) - 1;
  const first = new Date(year, monthIndex, 1);
  // Monday = 0 ... Sunday = 6
  const lead = (first.getDay() + 6) % 7;
  const gridStart = new Date(year, monthIndex, 1 - lead);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const weeks = Math.ceil((lead + daysInMonth) / 7);

  const cells = Array.from({ length: weeks * 7 }, (_, i) => {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    return { date: isoOf(d), day: d.getDate(), inMonth: d.getMonth() === monthIndex, sunday: d.getDay() === 0 };
  });

  const eventsOn = (date: string) => holidays.filter((h) => h.start <= date && (h.end ?? h.start) >= date);

  const minMonth = minDate.slice(0, 7);
  const maxMonth = maxDate.slice(0, 7);
  const todayMonth = today.slice(0, 7);
  const todayInYear = todayMonth >= minMonth && todayMonth <= maxMonth;
  const title = first.toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  const navButton =
    "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={navButton}
            onClick={() => onMonthChange(shiftMonth(month, -1))}
            disabled={month <= minMonth}
            aria-label="Previous month"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className={navButton}
            onClick={() => onMonthChange(shiftMonth(month, 1))}
            disabled={month >= maxMonth}
            aria-label="Next month"
          >
            <ChevronRight size={18} />
          </button>
          <h3 className="ml-1 text-lg font-semibold text-slate-800">{title}</h3>
        </div>
        {todayInYear && month !== todayMonth && (
          <button
            type="button"
            onClick={() => onMonthChange(todayMonth)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Today
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[640px] overflow-hidden rounded-lg border border-slate-200">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
            {WEEKDAYS.map((name, i) => (
              <div
                key={name}
                className={`px-2 py-2 text-center text-xs font-semibold uppercase tracking-wide ${
                  i === 6 ? "text-red-500" : "text-slate-500"
                }`}
              >
                {name}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {cells.map((cell) => {
              const inYear = cell.date >= minDate && cell.date <= maxDate;
              const events = cell.inMonth ? eventsOn(cell.date) : [];
              const canAdd = cell.inMonth && inYear && !readOnly;
              const isToday = cell.date === today;
              const extra = events.length - MAX_VISIBLE;

              return (
                <div
                  key={cell.date}
                  role={canAdd ? "button" : undefined}
                  tabIndex={canAdd ? 0 : undefined}
                  onClick={canAdd ? () => onDayClick(cell.date) : undefined}
                  onKeyDown={
                    canAdd
                      ? (e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onDayClick(cell.date);
                          }
                        }
                      : undefined
                  }
                  title={canAdd ? "Add holiday / event on this day" : undefined}
                  className={`group min-h-[104px] border-b border-r border-gray-100 p-1.5 text-left align-top [&:nth-child(7n)]:border-r-0 ${
                    !cell.inMonth || !inYear
                      ? "bg-slate-50/70 text-slate-300"
                      : cell.sunday
                        ? "bg-red-50/40"
                        : "bg-white"
                  } ${canAdd ? "cursor-pointer hover:bg-indigo-600/5" : ""}`}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm ${
                        isToday
                          ? "bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 font-semibold text-white"
                          : cell.inMonth && inYear
                            ? cell.sunday
                              ? "text-red-500"
                              : "text-slate-700"
                            : ""
                      }`}
                    >
                      {cell.day}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {events.slice(0, MAX_VISIBLE).map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onHolidayClick(h);
                        }}
                        title={`${h.title} · ${typeLabel(h.type)}${h.description ? `\n${h.description}` : ""}`}
                        className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-xs font-medium hover:brightness-95 ${typeStyle(h.type)}`}
                      >
                        {h.title}
                      </button>
                    ))}
                    {extra > 0 && <p className="px-1.5 text-xs text-slate-500">+{extra} more</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
