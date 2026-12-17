// Admin > Attendance Reports: read from /api/admin/attendance-reports.
// One academic year and date range at a time (at most 366 days).

import { useEffect, useState, type ReactNode } from "react";
import { CalendarDays, Download, Users, CheckCircle2, XCircle, FileBarChart, Clock, AlertTriangle } from "lucide-react";
import DotsLoader from "../../components/common/DotsLoader";
import Pagination from "../../components/common/Pagination";
import { downloadCsv } from "../../utils/csvExport";
import { getStudentFormOptions } from "../../../api/admin/studentApi";
import type { StudentFormOptions } from "../../../api/admin/studentApi";
import {
  getAttendanceOverview,
  getClassWiseAttendance,
  getMonthlyAttendance,
  getLowAttendance,
  getStaffAttendanceReport,
} from "../../../api/admin/attendanceReportApi";
import type {
  AttendanceTotals,
  ClassWiseReport,
  LowAttendanceReport,
  MonthlyReport,
  OverviewReport,
  ReportRange,
  StaffAttendanceReport,
} from "../../../api/admin/attendanceReportApi";
import { statCardClass, statChip } from "../../components/admin/statCardStyles";
import { StatGlow } from "../../components/admin/StatGlow";

type Tab = "classes" | "monthly" | "low" | "staff";

const TABS: { id: Tab; label: string }[] = [
  { id: "classes", label: "Class-wise" },
  { id: "monthly", label: "Day by day" },
  { id: "low", label: "Low attendance" },
  { id: "staff", label: "Staff" },
];

const inputClass = "h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-500";

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function minDate(...values: string[]) {
  return [...values].sort()[0];
}

function pct(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  return Number.isFinite(n) ? `${Math.round(n * 10) / 10}%` : "—";
}

function formatDate(value: string) {
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short" });
}

function errorText(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

// A request whose result belongs to the current filters only
function useReport<T>(load: (() => Promise<T>) | null, key: string) {
  const [state, setState] = useState<{ key: string; data: T | null; error: string }>({ key: "", data: null, error: "" });
  useEffect(() => {
    if (!load) return;
    let cancelled = false;
    load()
      .then((data) => !cancelled && setState({ key, data, error: "" }))
      .catch((err) => !cancelled && setState({ key, data: null, error: errorText(err, "Could not load the report") }));
    return () => {
      cancelled = true;
    };
    // `key` describes every input of `load`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { data: state.key === key ? state.data : null, error: state.key === key ? state.error : "", loading: Boolean(load) && state.key !== key };
}

export default function AttendanceReports() {
  const [options, setOptions] = useState<StudentFormOptions | null>(null);
  const [optionsError, setOptionsError] = useState("");

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [month, setMonth] = useState(todayIso().slice(0, 7));
  const [tab, setTab] = useState<Tab>("classes");
  const [lowPage, setLowPage] = useState(1);
  const [staffPage, setStaffPage] = useState(1);
  const [staffType, setStaffType] = useState<"" | "teaching" | "non_teaching">("");
  const pageSize = 20;

  useEffect(() => {
    getStudentFormOptions()
      .then((data) => {
        setOptions(data);
        const year = data.current_academic_year;
        if (year) {
          // Default: this academic year up to today
          setFromDate(year.start_date.slice(0, 10));
          setToDate(minDate(todayIso(), year.end_date.slice(0, 10)));
        }
      })
      .catch((err) => setOptionsError(errorText(err, "Could not load classes")));
  }, []);

  const year = options?.current_academic_year ?? null;
  const sections = options?.classes.find((c) => c.id === classId)?.sections ?? [];
  const rangeOk = Boolean(year && fromDate && toDate && fromDate <= toDate);

  const range: ReportRange | null =
    rangeOk && year
      ? {
          academic_year_id: year.id,
          from_date: fromDate,
          to_date: toDate,
          class_id: classId || undefined,
          section_id: classId && sectionId ? sectionId : undefined,
        }
      : null;
  const rangeKey = JSON.stringify(range);

  const overview = useReport<OverviewReport>(range ? () => getAttendanceOverview(range) : null, `ov${rangeKey}`);
  const classWise = useReport<ClassWiseReport>(
    range && tab === "classes" ? () => getClassWiseAttendance(range) : null,
    `cw${rangeKey}${tab}`
  );
  const monthly = useReport<MonthlyReport>(
    year && tab === "monthly"
      ? () => getMonthlyAttendance({ academic_year_id: year.id, month: `${month}-01`, class_id: range?.class_id, section_id: range?.section_id })
      : null,
    `mo${year?.id}${month}${range?.class_id}${range?.section_id}${tab}`
  );
  const low = useReport<LowAttendanceReport>(
    range && tab === "low" ? () => getLowAttendance({ ...range, page: lowPage, limit: pageSize }) : null,
    `lo${rangeKey}${lowPage}${tab}`
  );
  const staff = useReport<StaffAttendanceReport>(
    range && tab === "staff"
      ? () =>
          getStaffAttendanceReport({
            academic_year_id: range.academic_year_id,
            from_date: range.from_date,
            to_date: range.to_date,
            staff_type: staffType || undefined,
            page: staffPage,
            limit: pageSize,
          })
      : null,
    `st${rangeKey}${staffType}${staffPage}${tab}`
  );

  const summary = overview.data?.summary;

  function exportCurrent() {
    const base = `attendance-${fromDate}-to-${toDate}`;
    if (tab === "classes" && classWise.data) {
      downloadCsv(
        `${base}-sections.csv`,
        ["Class", "Section", "Students", "Present", "Late", "Absent", "Leave", "Attendance %"],
        classWise.data.section_wise.map((r) => [r.class_name, r.section_name, r.students_with_attendance, r.present_days, r.late_days, r.absent_days, r.leave_days, pct(r.attendance_percentage)])
      );
    } else if (tab === "monthly" && monthly.data) {
      downloadCsv(
        `attendance-${month}.csv`,
        ["Date", "Recorded", "Present", "Late", "Absent", "Leave", "Attendance %"],
        monthly.data.daily_records.map((r) => [r.attendance_date, r.recorded_count, r.present_count, r.late_count, r.absent_count, r.leave_count, pct(r.attendance_percentage)])
      );
    } else if (tab === "low" && low.data) {
      downloadCsv(
        `${base}-low.csv`,
        ["Student", "Admission No", "Present", "Late", "Absent", "Leave", "Attendance %"],
        low.data.records.map((r) => [r.student_name, r.admission_no, r.present_days, r.late_days, r.absent_days, r.leave_days, pct(r.attendance_percentage)])
      );
    } else if (tab === "staff" && staff.data) {
      downloadCsv(
        `${base}-staff.csv`,
        ["Staff", "Code", "Type", "Designation", "Present", "Late", "Absent", "Leave", "Attendance %"],
        staff.data.records.map((r) => [r.staff_name, r.staff_code ?? "", r.staff_type ?? "", r.designation ?? "", r.present_days, r.late_days, r.absent_days, r.leave_days, pct(r.attendance_percentage)])
      );
    }
  }

  const activeError = { classes: classWise.error, monthly: monthly.error, low: low.error, staff: staff.error }[tab];
  const activeLoading = { classes: classWise.loading, monthly: monthly.loading, low: low.loading, staff: staff.loading }[tab];

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <p className="mb-1 flex items-center gap-2 text-sm font-medium text-slate-500">
            <FileBarChart size={16} /> Reports / Attendance
          </p>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">Attendance Reports</h1>
          <p className="mt-1 text-sm text-slate-500">{year ? `Academic year ${year.name}` : "Student and staff attendance summaries"}</p>
        </div>
        <button
          type="button"
          onClick={exportCurrent}
          disabled={activeLoading || Boolean(activeError)}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          <Download size={16} /> Export CSV
        </button>
      </div>

      {optionsError && <Alert>{optionsError}</Alert>}
      {options && !year && <Alert>No current academic year is set. Set one in Academic Years to see attendance reports.</Alert>}

      {/* Filters */}
      <section className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-medium text-slate-700">
          From
          <input
            type="date"
            value={fromDate}
            min={year?.start_date.slice(0, 10)}
            max={toDate || year?.end_date.slice(0, 10)}
            onChange={(e) => { setFromDate(e.target.value); setLowPage(1); setStaffPage(1); }}
            className={`${inputClass} mt-1 w-full`}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          To
          <input
            type="date"
            value={toDate}
            min={fromDate || year?.start_date.slice(0, 10)}
            max={year?.end_date.slice(0, 10)}
            onChange={(e) => { setToDate(e.target.value); setLowPage(1); setStaffPage(1); }}
            className={`${inputClass} mt-1 w-full`}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Class
          <select value={classId} onChange={(e) => { setClassId(e.target.value); setSectionId(""); setLowPage(1); }} className={`${inputClass} mt-1 w-full`}>
            <option value="">All classes</option>
            {(options?.classes ?? []).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Section
          <select disabled={!classId} value={sectionId} onChange={(e) => { setSectionId(e.target.value); setLowPage(1); }} className={`${inputClass} mt-1 w-full`}>
            <option value="">All sections</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
        {fromDate && toDate && fromDate > toDate && <p className="text-sm text-red-600 sm:col-span-2 lg:col-span-4">"From" must be on or before "To".</p>}
      </section>

      {/* Overview */}
      {overview.error && <Alert>{overview.error}</Alert>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Tile label="Attendance" value={pct(summary?.attendance_percentage)} note="Present + late, leave not counted" icon={<CheckCircle2 size={20} />} tone="bg-emerald-50 text-emerald-700" loading={overview.loading} />
        <Tile label="Present" value={summary?.present_days ?? 0} note="Student-days" icon={<Users size={20} />} tone="bg-indigo-50 text-indigo-700" loading={overview.loading} />
        <Tile label="Late" value={summary?.late_days ?? 0} note="Student-days" icon={<Clock size={20} />} tone="bg-amber-50 text-amber-700" loading={overview.loading} />
        <Tile label="Absent" value={summary?.absent_days ?? 0} note="Student-days" icon={<XCircle size={20} />} tone="bg-red-50 text-red-700" loading={overview.loading} />
        <Tile
          label="Days recorded"
          value={summary?.dates_with_attendance ?? 0}
          note={`${summary?.students_with_attendance ?? 0} students · ${summary?.classes_with_attendance ?? 0} classes`}
          icon={<CalendarDays size={20} />}
          tone="bg-violet-50 text-violet-700"
          loading={overview.loading}
        />
      </div>

      {/* Detail tabs */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="flex flex-wrap gap-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${tab === t.id ? "bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 text-white" : "text-slate-600 hover:bg-slate-100"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            {tab === "monthly" && <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className={inputClass} />}
            {tab === "staff" && (
              <select value={staffType} onChange={(e) => { setStaffType(e.target.value as "" | "teaching" | "non_teaching"); setStaffPage(1); }} className={inputClass}>
                <option value="">All staff</option>
                <option value="teaching">Teaching</option>
                <option value="non_teaching">Non-teaching</option>
              </select>
            )}
            {activeLoading && <DotsLoader size="sm" />}
          </div>
        </div>

        {activeError && <div className="p-4"><Alert>{activeError}</Alert></div>}

        {tab === "classes" && classWise.data && (
          <Table
            headers={["Class", "Section", "Students", "Present", "Late", "Absent", "Leave", "Attendance"]}
            rows={classWise.data.section_wise.map((r) => [r.class_name, r.section_name, r.students_with_attendance, ...counts(r)])}
            empty="No attendance recorded in this period."
          />
        )}

        {tab === "monthly" && monthly.data && (
          <Table
            headers={["Date", "Recorded", "Present", "Late", "Absent", "Leave", "Attendance"]}
            rows={monthly.data.daily_records.map((r) => [
              formatDate(r.attendance_date),
              r.recording_status === "not_recorded" ? <span className="text-slate-400">Not marked</span> : r.recorded_count,
              r.present_count,
              r.late_count,
              r.absent_count,
              r.leave_count,
              pct(r.attendance_percentage),
            ])}
            empty="No school days in this month."
          />
        )}

        {tab === "low" && low.data && (
          <>
            <p className="border-b border-slate-100 px-4 py-2 text-xs text-slate-500">
              Students below {pct(low.data.threshold)} attendance
              {low.data.threshold_source === "school_settings" ? " (minimum set in Admin Settings)" : ""}.
            </p>
            <Table
              headers={["Student", "Admission No", "Present", "Late", "Absent", "Leave", "Attendance"]}
              rows={low.data.records.map((r) => [r.student_name, r.admission_no, ...counts(r).slice(0, 4), <span className="font-semibold text-red-600">{pct(r.attendance_percentage)}</span>])}
              empty="No student is below the minimum attendance."
            />
            <Pagination currentPage={lowPage} totalPages={Math.max(1, low.data.pagination.totalPages)} totalItems={low.data.pagination.total} pageSize={pageSize} onPageChange={setLowPage} itemLabel="students" />
          </>
        )}

        {tab === "staff" && staff.data && (
          <>
            <p className="border-b border-slate-100 px-4 py-2 text-xs text-slate-500">
              {staff.data.summary.total_staff} staff · overall {pct(staff.data.summary.attendance_percentage)}
            </p>
            <Table
              headers={["Staff", "Type", "Designation", "Present", "Late", "Absent", "Leave", "Attendance"]}
              rows={staff.data.records.map((r) => [
                <span>
                  <span className="font-medium text-slate-900">{r.staff_name}</span>
                  {r.staff_code && <span className="block text-xs text-slate-500">{r.staff_code}</span>}
                </span>,
                <span className="capitalize">{(r.staff_type ?? "—").replace("_", " ")}</span>,
                r.designation ?? "—",
                ...counts(r),
              ])}
              empty="No staff attendance recorded in this period."
            />
            <Pagination currentPage={staffPage} totalPages={Math.max(1, staff.data.pagination.totalPages)} totalItems={staff.data.pagination.total} pageSize={pageSize} onPageChange={setStaffPage} itemLabel="staff" />
          </>
        )}
      </section>
    </div>
  );
}

function counts(r: AttendanceTotals): ReactNode[] {
  return [r.present_days, r.late_days, r.absent_days, r.leave_days, pct(r.attendance_percentage)];
}

function Table({ headers, rows, empty }: { headers: string[]; rows: ReactNode[][]; empty: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-gray-50 text-xs uppercase text-gray-500">
          <tr>
            {headers.map((h) => (
              <th key={h} className="px-4 py-3 font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, i) => (
            <tr key={i} className="hover:bg-slate-50">
              {row.map((cell, j) => (
                <td key={j} className="px-4 py-3 text-slate-700">{cell}</td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={headers.length} className="px-4 py-12 text-center text-sm text-slate-500">{empty}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function Tile({ label, value, note, icon, tone, loading }: { label: string; value: ReactNode; note: string; icon: ReactNode; tone: string; loading: boolean }) {
  return (
    <div className={statCardClass}>
      <StatGlow tone={tone} />
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`${statChip(tone)} p-2.5`}>{icon}</span>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-900">{loading ? "…" : value}</p>
      <p className="mt-1 text-xs text-slate-500">{note}</p>
    </div>
  );
}

function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      <AlertTriangle size={16} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
