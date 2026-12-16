// Student > My Attendance
// GET /api/student/attendance?academic_year_id&from_date&to_date
// - Months run from the academic year's start up to the school's today.
// - Counts and percentage are the server's for the whole month. Days with no
//   attendance record are not counted, and never shown as absences.
// - Read only: attendance is marked by the class teacher.
import { useMemo, useState } from "react";
import { CalendarCheck, Download } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import { getMyAttendance } from "../../../api/studentPortalApi";
import { downloadCsv } from "../../utils/csvExport";
import { EmptyState, ErrorBox, InfoBox, PageTitle, StatCard, StatusPill } from "../../components/parent/ParentPortalUi";
import { dateOnly, errorMessage, formatDate } from "../../utils/parentFormat";
import { useStudentContext, useStudentData } from "../../utils/useStudentData";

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

export default function MyAttendance() {
  const context = useStudentContext();
  const [chosenMonth, setChosenMonth] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const ctx = context.data;
  const year = ctx?.academic_year ?? null;
  const today = ctx?.school_today ?? "";
  const start = year ? dateOnly(year.start_date) : "";
  const end = year ? dateOnly(year.end_date) : "";
  const lastDay = year ? (today && today < end ? today : end) : "";
  const months = useMemo(() => (year && lastDay >= start ? monthsBetween(start, lastDay) : []), [year, start, lastDay]);
  const month = months.includes(chosenMonth) ? chosenMonth : months[months.length - 1] ?? "";
  const range = year && month ? monthRange(month, start, lastDay) : null;
  const enrolled = Boolean(ctx?.enrollment);

  const attendance = useStudentData(
    year && range && enrolled
      ? (signal) => getMyAttendance({ academic_year_id: year.id, from_date: range.from, to_date: range.to }, signal)
      : null,
    [year?.id, range?.from, range?.to, enrolled]
  );

  const records = useMemo(
    () => (attendance.data?.records ?? []).filter((r) => statusFilter === "all" || r.status === statusFilter),
    [attendance.data, statusFilter]
  );

  function exportCsv() {
    if (!attendance.data || !ctx || !month) return;
    downloadCsv(
      `attendance_${ctx.student.admission_no}_${month}${statusFilter === "all" ? "" : `_${statusFilter}`}`,
      ["Date", "Day", "Status"],
      records.map((r) => [dateOnly(r.attendance_date), weekday(dateOnly(r.attendance_date)), r.status])
    );
  }

  const s = attendance.data?.summary;

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageTitle title="My Attendance" subtitle="Your daily attendance, as recorded by your class teacher." />

      {context.loading ? (
        <DotsLoader block label="Loading attendance" />
      ) : !ctx ? (
        <ErrorBox message={errorMessage(context.error, "Could not load your class details.")} onRetry={context.retry} pending={context.pending} />
      ) : !year ? (
        <InfoBox>The school has not set a current academic year yet.</InfoBox>
      ) : !enrolled ? (
        <InfoBox>You are not enrolled in a class for {year.name}, so there is no attendance to show.</InfoBox>
      ) : months.length === 0 ? (
        <InfoBox>The {year.name} academic year has not started yet.</InfoBox>
      ) : (
        <>
          <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div>
                <label htmlFor="att-month" className="mb-1 block text-xs font-medium text-gray-500">Month</label>
                <select id="att-month" value={month} onChange={(e) => setChosenMonth(e.target.value)} className="rounded-lg border border-gray-200 px-3 py-2 text-sm">
                  {months.map((m) => (
                    <option key={m} value={m}>{monthLabel(m)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="att-status" className="mb-1 block text-xs font-medium text-gray-500">Status</label>
                <select id="att-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-gray-200 px-3 py-2 text-sm">
                  <option value="all">All statuses</option>
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>{st[0].toUpperCase() + st.slice(1)}</option>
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
              <p className="mt-3 text-xs text-gray-500">Showing {formatDate(range.from)} to {formatDate(range.to)}.</p>
            )}
          </section>

          {attendance.loading ? (
            <DotsLoader block label="Loading attendance" />
          ) : !attendance.data ? (
            <ErrorBox message={errorMessage(attendance.error, "Could not load attendance.")} onRetry={attendance.retry} pending={attendance.pending} />
          ) : (
            <>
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
                Days without an attendance record (holidays, weekends or days not yet marked) are not counted.
              </p>

              <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
                {records.length === 0 ? (
                  <div className="p-5">
                    <EmptyState
                      text={attendance.data.records.length === 0 ? `No attendance has been recorded for ${monthLabel(month)}.` : "No records match this status."}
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
                            <td className="px-5 py-3"><StatusPill status={r.status} /></td>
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
      )}
    </div>
  );
}
