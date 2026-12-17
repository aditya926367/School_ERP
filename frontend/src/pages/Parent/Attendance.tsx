// Parent > Attendance
// GET /api/parent/attendance/children/:id?academic_year_id&from_date&to_date
// - The month list and default month come from the school's calendar
//   (GET /api/parent/calendar: school today in the school's timezone and the
//   current academic year), not the browser clock.
// - Counts and percentage are the server's for the whole month. Days with no
//   attendance record are not counted, and never shown as absences.
// - Read only: parents cannot mark attendance.
import { useMemo, useState } from "react";
import { CalendarCheck, Download } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import { getChildAttendance, type ChildAttendance } from "../../../api/parent/parentPortalApi";
import { PARENT_POLICIES, useParentCalendar, useParentChildren, useParentResource } from "../../utils/parentChildSelection";
import { downloadCsv } from "../../utils/csvExport";
import { ChildPicker, EmptyState, ErrorBox, InfoBox, PageTitle, ResourceStatus, StatCard, StatusPill } from "../../components/parent/ParentPortalUi";
import { childGate, dateOnly, errorMessage, formatDate } from "../../utils/parentFormat";

const STATUSES = ["present", "absent", "late", "leave"] as const;
const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Months (YYYY-MM) from the year start up to the school's current month
function monthsBetween(start: string, end: string) {
  const out: string[] = [];
  let [y, m] = start.slice(0, 7).split("-").map(Number);
  const [ey, em] = end.slice(0, 7).split("-").map(Number);
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    if (out.length > 36) break;
  }
  return out;
}

// First/last calendar day of a month, clamped to [min, max]
function monthRange(month: string, min: string, max: string) {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const from = `${month}-01`;
  const to = `${month}-${String(last).padStart(2, "0")}`;
  return { from: from < min ? min : from, to: to > max ? max : to };
}

function monthLabel(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

function weekday(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return DAY[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

export default function ParentAttendance() {
  const selection = useParentChildren();
  const { calendar, error: calendarError, retry: retryCalendar, pending: calendarPending } = useParentCalendar();
  const [chosenMonth, setChosenMonth] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const child = selection.selected;
  const year = calendar?.academic_year ?? null;
  const yearId = child?.enrollment?.academic_year_id ?? null;
  const today = calendar?.school_today ?? "";
  // Months of the current academic year up to the school's today
  const lastDay = year ? (today && today < year.end_date ? today : year.end_date) : "";
  const months = useMemo(() => (year && lastDay >= year.start_date ? monthsBetween(year.start_date, lastDay) : []), [year, lastDay]);
  const month = months.includes(chosenMonth) ? chosenMonth : months[months.length - 1] ?? "";
  const range = year && month ? monthRange(month, year.start_date, lastDay) : null;

  const childId = child?.id ?? "";
  const attendance = useParentResource<ChildAttendance>(
    "attendance",
    PARENT_POLICIES.academic,
    [childId, yearId, range?.from, range?.to],
    childId && yearId && range && yearId === year?.id
      ? (signal) => getChildAttendance(childId, { academic_year_id: yearId, from_date: range.from, to_date: range.to }, signal)
      : null,
    [childId]
  );

  const records = useMemo(
    () => (attendance.data?.records ?? []).filter((r) => statusFilter === "all" || r.status === statusFilter),
    [attendance.data, statusFilter]
  );

  function exportCsv() {
    if (!attendance.data || !child || !month) return;
    const rows = records.map((r) => [dateOnly(r.attendance_date), weekday(dateOnly(r.attendance_date)), r.status]);
    downloadCsv(
      `attendance_${child.admission_no || child.first_name}_${month}${statusFilter === "all" ? "" : `_${statusFilter}`}`,
      ["Student", "Admission No", "Date", "Day", "Status"],
      rows.map((r) => [child.name, child.admission_no ?? "", ...r])
    );
  }

  const gate = childGate(selection, "attendance");
  const s = attendance.data?.summary;

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageTitle title="Attendance" subtitle="Daily attendance recorded by your child's class teacher.">
        <ChildPicker selection={selection} />
      </PageTitle>

      {gate ??
        (calendarError ? (
          <ErrorBox message={errorMessage(calendarError, "Could not load the school calendar.")} onRetry={retryCalendar} pending={calendarPending} />
        ) : !calendar ? (
          <DotsLoader block label="Loading attendance" />
        ) : !year ? (
          <InfoBox>The school has not set a current academic year yet.</InfoBox>
        ) : !child?.enrollment || yearId !== year.id ? (
          <InfoBox>{child?.name ?? "This child"} is not enrolled in a class for {year.name}, so there is no attendance to show.</InfoBox>
        ) : months.length === 0 ? (
          <InfoBox>The {year.name} academic year has not started yet.</InfoBox>
        ) : (
          <>
            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                <div>
                  <label htmlFor="att-month" className="mb-1 block text-xs font-medium text-gray-500">
                    Month
                  </label>
                  <select
                    id="att-month"
                    value={month}
                    onChange={(e) => setChosenMonth(e.target.value)}
                    className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                  >
                    {months.map((m) => (
                      <option key={m} value={m}>
                        {monthLabel(m)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="att-status" className="mb-1 block text-xs font-medium text-gray-500">
                    Status
                  </label>
                  <select
                    id="att-status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                  >
                    <option value="all">All statuses</option>
                    {STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st[0].toUpperCase() + st.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={exportCsv}
                  disabled={!attendance.data || records.length === 0}
                  className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 sm:ml-auto"
                >
                  <Download size={16} /> Export CSV
                </button>
              </div>
              {range && (
                <p className="mt-3 text-xs text-gray-500">
                  Showing {formatDate(range.from)} to {formatDate(range.to)}. The export contains the{" "}
                  {statusFilter === "all" ? "" : `${statusFilter} `}records listed below for this month.
                </p>
              )}
            </section>

            {attendance.loading ? (
              <DotsLoader block label="Loading attendance" />
            ) : !attendance.data ? (
              <ErrorBox message={errorMessage(attendance.error, "Could not load attendance.")} onRetry={attendance.retry} pending={attendance.pending} />
            ) : (
              <>
                <ResourceStatus r={attendance} />
                <div className="grid grid-cols-2 gap-5 xl:grid-cols-5">
                  <StatCard
                    label="Attendance"
                    value={s && s.total_marked_days > 0 && s.attendance_percentage != null ? `${s.attendance_percentage}%` : "—"}
                    hint="Present + late of marked days"
                    icon={<CalendarCheck size={21} className="text-[#27348b]" />}
                  />
                  <StatCard label="Marked days" value={s?.total_marked_days ?? 0} />
                  <StatCard label="Present" value={s?.present ?? 0} tone="green" hint={s?.late ? `+ ${s.late} late` : undefined} />
                  <StatCard label="Absent" value={s?.absent ?? 0} tone="red" />
                  <StatCard label="Leave" value={s?.leave ?? 0} tone="blue" />
                </div>
                <p className="text-xs text-gray-500">
                  Days without an attendance record (holidays, weekends or days not yet marked) are not counted. The summary covers the whole month; the status filter only changes the list.
                </p>

                <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
                  {records.length === 0 ? (
                    <div className="p-5">
                      <EmptyState
                        text={
                          attendance.data.records.length === 0
                            ? `No attendance has been recorded for ${monthLabel(month)}.`
                            : "No records match this status."
                        }
                      />
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                          <tr>
                            <th className="px-5 py-3">Date</th>
                            <th className="px-5 py-3">Day</th>
                            <th className="px-5 py-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {records.map((r) => (
                            <tr key={r.id}>
                              <td className="px-5 py-3 font-medium text-gray-800">{formatDate(r.attendance_date)}</td>
                              <td className="px-5 py-3 text-gray-600">{weekday(dateOnly(r.attendance_date))}</td>
                              <td className="px-5 py-3">
                                <StatusPill status={r.status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            )}
          </>
        ))}
    </div>
  );
}
