// Admin Dashboard: every number on this page comes from GET /api/admin/dashboard.

import DotsLoader from "../components/common/DotsLoader";
import { useEffect, useState } from "react";
import {
  Users,
  GraduationCap,
  ClipboardCheck,
  IndianRupee,
  UserPlus,
  BookOpen,
  CalendarDays,
  FileText,
  RefreshCw,
  IdCard,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import { getAdminDashboard } from "../../api/dashboardApi";
import type { AdminDashboardData } from "../../api/dashboardApi";
import { getAccountantDashboard } from "../services/accountantDashboardApi";
import type { AccountantDashboardData } from "../services/accountantDashboardApi";

// The API also returns which modules are enabled for this school.
// A missing value is treated as enabled (older API responses).
type DashboardWithFeatures = AdminDashboardData & {
  feature_access?: Record<string, boolean>;
};

function formatRupees(value: string | number) {
  const amount = Number(value) || 0;
  return `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

type AttendanceGroup = {
  title: "Students" | "Teachers";
  total: number; // active students enrolled this year / active teachers
  marked: number; // attendance saved today
  present: number; // includes late
  late: number;
  absent: number;
  leave: number;
  to: string;
};

// One row of the attendance card: "Students" or "Teachers" with Present / Absent / On Leave
function AttendanceBlock({ group, onOpen }: { group: AttendanceGroup; onOpen: () => void }) {
  const singular = group.title === "Students" ? "student" : "teacher";
  const notMarked = Math.max(0, group.total - group.marked);
  const counted = group.present + group.absent; // leave is not counted against attendance
  const percent = counted > 0 ? Math.round((group.present / counted) * 1000) / 10 : null;

  const tiles = [
    {
      label: `${group.title} Present`,
      value: group.present,
      note: group.late ? `incl. ${group.late} late` : "",
      tone: "bg-green-50 text-green-700",
    },
    { label: `${group.title} Absent`, value: group.absent, note: "", tone: "bg-red-50 text-red-700" },
    { label: `${group.title} on Leave`, value: group.leave, note: "", tone: "bg-amber-50 text-amber-700" },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-900">
          {group.title}
          <span className="ml-2 font-normal text-gray-500">
            {group.total === 0
              ? `No active ${singular}s`
              : group.marked === 0
                ? `Not marked yet · ${group.total} ${singular}s`
                : `${group.marked} of ${group.total} marked${notMarked ? ` · ${notMarked} not marked` : ""}`}
          </span>
        </h3>
        <button type="button" onClick={onOpen} className="text-xs font-medium text-blue-600 hover:underline">
          {group.marked === 0 && group.total > 0 ? "Mark attendance" : "View"}
        </button>
      </div>

      <div className="mt-2 flex items-center gap-3">
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-gray-100">
          <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${percent ?? 0}%` }} />
        </div>
        <span className="w-14 text-right text-sm font-semibold text-gray-900">
          {percent === null ? "—" : `${percent}%`}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {tiles.map((t) => (
          <div key={t.label} className={`rounded-lg p-3 ${t.tone}`}>
            <p className="text-xs font-medium">{t.label}</p>
            <p className="mt-1 text-lg font-semibold">{t.value}</p>
            {t.note && <p className="text-[11px] opacity-80">{t.note}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

// Finance figures from the accountant side, read through GET /api/admin/finance-dashboard.
// Loaded on its own so a finance error never blocks the rest of the dashboard.
type FinanceState = { key: number; data: AccountantDashboardData | null; error: string };

function FinanceOverview({
  state,
  loading,
  onOpen,
}: {
  state: FinanceState;
  loading: boolean;
  onOpen: (to: string) => void;
}) {
  const data = state.data;
  const expensesOn = data?.feature_access?.EXPENSE === true;
  const payrollOn = data?.feature_access?.PAYROLL === true;
  const monthLabel = data?.reporting_month
    ? new Date(`${data.reporting_month.slice(0, 7)}-01T00:00:00`).toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
      })
    : "This month";

  const feeTiles = data
    ? [
        { label: "Total Billed", value: formatRupees(data.fee_overview.total_billed), note: `${data.fee_overview.invoice_count} invoices`, tone: "bg-blue-50 text-blue-700" },
        { label: "Total Collected", value: formatRupees(data.fee_overview.total_collected), note: `${Number(data.fee_overview.collection_efficiency) || 0}% collected`, tone: "bg-green-50 text-green-700" },
        { label: "Outstanding", value: formatRupees(data.fee_overview.total_outstanding), note: `${data.fee_overview.students_with_dues} students with dues`, tone: "bg-amber-50 text-amber-700" },
        { label: "Overdue", value: formatRupees(data.fee_overview.total_overdue), note: `${data.fee_overview.overdue_student_count} students overdue`, tone: "bg-red-50 text-red-700" },
      ]
    : [];

  const monthTiles = data
    ? [
        { label: "Today's Collection", value: formatRupees(data.collections.today_collection), note: `${data.collections.today_payment_count} payments` },
        { label: `Collected in ${monthLabel}`, value: formatRupees(data.collections.monthly_collection), note: `${data.collections.monthly_payment_count} payments` },
        ...(expensesOn
          ? [{ label: "Expenses Paid", value: formatRupees(data.expenses.monthly_paid_expenses), note: `${data.expenses.pending_approval_count} awaiting approval` }]
          : []),
        ...(payrollOn
          ? [{ label: "Salaries Paid", value: formatRupees(data.payroll.monthly_payroll_paid), note: `${formatRupees(data.payroll.monthly_payroll_outstanding)} still due` }]
          : []),
        ...(expensesOn || payrollOn
          ? [{ label: "Net (In − Out)", value: formatRupees(data.financial_summary.collections_less_outflow), note: monthLabel }]
          : []),
      ]
    : [];

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Finance Overview</h2>
          <p className="mt-1 text-sm text-gray-500">
            {data?.academic_year ? `Academic year ${data.academic_year.name}` : "Fees, collections and payouts"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {loading && <DotsLoader size="sm" />}
          <button type="button" onClick={() => onOpen("/financeReports")} className="text-xs font-medium text-blue-600 hover:underline">
            Finance reports
          </button>
          <IndianRupee className="h-6 w-6 text-blue-600" />
        </div>
      </div>

      {state.error && (
        <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          Could not load finance data: {state.error}
        </p>
      )}

      {!data && !state.error && (
        <div className="py-8">
          <DotsLoader block label="Loading finance data" />
        </div>
      )}

      {data && (
        <>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {feeTiles.map((t) => (
              <div key={t.label} className={`rounded-lg p-4 ${t.tone}`}>
                <p className="text-xs font-medium">{t.label}</p>
                <p className="mt-1 text-xl font-semibold">{t.value}</p>
                <p className="mt-0.5 text-[11px] opacity-80">{t.note}</p>
              </div>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {monthTiles.map((t) => (
              <div key={t.label} className="rounded-lg border border-gray-200 p-4">
                <p className="text-xs font-medium text-gray-500">{t.label}</p>
                <p className="mt-1 text-lg font-semibold text-gray-900">{t.value}</p>
                <p className="mt-0.5 text-[11px] text-gray-500">{t.note}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-700">Recent fee payments</h3>
                <button type="button" onClick={() => onOpen("/feeCollection")} className="text-xs font-medium text-blue-600 hover:underline">
                  View all
                </button>
              </div>
              {data.recent_fee_payments.length === 0 ? (
                <p className="text-sm text-gray-500">No payments yet.</p>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {data.recent_fee_payments.slice(0, 5).map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium capitalize text-gray-800">{p.student_name}</p>
                        <p className="text-xs text-gray-500">
                          {formatDate(p.payment_date)}
                          {p.payment_mode ? ` · ${p.payment_mode}` : ""}
                          {p.receipt_no ? ` · ${p.receipt_no}` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold text-green-700">{formatRupees(p.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-700">Highest pending dues</h3>
              {data.top_pending_students.length === 0 ? (
                <p className="text-sm text-gray-500">No pending dues.</p>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {data.top_pending_students.slice(0, 5).map((s) => (
                    <li key={s.student_id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium capitalize text-gray-800">{s.student_name}</p>
                        <p className="text-xs text-gray-500">
                          {s.class_name ?? "—"}
                          {s.admission_no ? ` · ${s.admission_no}` : ""}
                          {s.earliest_due_date ? ` · due ${formatDate(s.earliest_due_date)}` : ""}
                        </p>
                      </div>
                      <span className={`shrink-0 font-semibold ${s.is_overdue ? "text-red-600" : "text-amber-700"}`}>
                        {formatRupees(s.outstanding_amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function AdminDashboard() {
  const navigate = useNavigate();

  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<{ key: number; data: AdminDashboardData | null; error: string }>({
    key: -1,
    data: null,
    error: "",
  });

  useEffect(() => {
    let cancelled = false;
    getAdminDashboard()
      .then((data) => {
        if (!cancelled) setLoaded({ key: reloadKey, data, error: "" });
      })
      .catch((err) => {
        if (!cancelled) {
          setLoaded((prev) => ({
            key: reloadKey,
            data: prev.data,
            error: err instanceof Error ? err.message : "Could not load the dashboard",
          }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // Finance figures (same source as the accountant dashboard), loaded separately
  // so a finance error never blocks the rest of the page.
  const [finance, setFinance] = useState<FinanceState>({ key: -1, data: null, error: "" });

  useEffect(() => {
    const controller = new AbortController();
    getAccountantDashboard({ as: "admin", recentLimit: 5, signal: controller.signal })
      .then((data) => setFinance({ key: reloadKey, data, error: "" }))
      .catch((err) => {
        if (controller.signal.aborted) return;
        setFinance((prev) => ({
          key: reloadKey,
          data: prev.data,
          error: err instanceof Error ? err.message : "Could not load finance data",
        }));
      });
    return () => controller.abort();
  }, [reloadKey]);

  const financeLoading = finance.key !== reloadKey;
  const loading = loaded.key !== reloadKey;
  const data = loaded.data as DashboardWithFeatures | null;
  const isEnabled = (code: string) => data?.feature_access?.[code] !== false;
  const attendanceOn = isEnabled("ATTENDANCE");
  const feesOn = isEnabled("FEES");
  const holidaysOn = isEnabled("HOLIDAY");
  const staffAttendanceOn = isEnabled("STAFF_ATTENDANCE");
  const year = data?.academic_year?.name;

  const attendance = data?.student_attendance;
  const recorded = attendance?.recorded_students ?? 0;
  const percent = attendance?.attendance_percentage ?? null;

  const stats: {
    title: string;
    value: string;
    icon: typeof Users;
    description: string;
    to: string;
    disabled?: boolean;
  }[] = [
    {
      title: "Total Students",
      value: String(data?.summary.total_students ?? 0),
      icon: Users,
      description: data
        ? year
          ? `Active students · ${data.summary.active_enrollments} enrolled in ${year}`
          : "Active students"
        : "Active students",
      to: "/admin/students",
    },
    {
      title: "Total Teachers",
      value: String(data?.summary.total_teachers ?? 0),
      icon: GraduationCap,
      description: data
        ? `Teaching staff · ${data.summary.total_classes} classes, ${data.summary.total_sections} sections`
        : "Teaching staff",
      to: "/addTeachers",
    },
    attendanceOn
      ? {
          title: "Student Attendance Today",
          value: recorded === 0 || percent === null ? "—" : `${percent}%`,
          icon: ClipboardCheck,
          description: data && recorded === 0 ? "Not marked yet today" : `${recorded} students marked`,
          to: "/admin/student-attendance",
        }
      : {
          title: "Student Attendance Today",
          value: "—",
          icon: ClipboardCheck,
          description: "Attendance module is not enabled",
          to: "",
          disabled: true,
        },
    feesOn
      ? {
          title: "Fee Collection",
          // Total collected against invoices, exactly as the accountant dashboard counts it
          value: finance.data
            ? formatRupees(finance.data.fee_overview.total_collected)
            : finance.error
              ? formatRupees(data?.finance.year_collection ?? 0)
              : "…",
          icon: IndianRupee,
          description: finance.data
            ? `${formatRupees(finance.data.fee_overview.total_outstanding)} pending${year ? ` · ${year}` : ""}`
            : year
              ? `Academic year ${year}`
              : "This academic year",
          to: "/feeCollection",
        }
      : {
          title: "Fee Collection",
          value: "—",
          icon: IndianRupee,
          description: "Fees module is not enabled",
          to: "",
          disabled: true,
        },
  ];

  // Students: present includes late; "not marked" = enrolled this year minus marked today
  const studentGroup: AttendanceGroup = {
    title: "Students",
    total: data?.summary.active_enrollments ?? 0,
    marked: recorded,
    present: (attendance?.present ?? 0) + (attendance?.late ?? 0),
    late: attendance?.late ?? 0,
    absent: attendance?.absent ?? 0,
    leave: attendance?.leave ?? 0,
    to: "/admin/student-attendance",
  };

  const teachers = data?.teacher_attendance;
  const teacherGroup: AttendanceGroup = {
    title: "Teachers",
    total: teachers?.total_teachers ?? 0,
    marked: teachers?.recorded_teachers ?? 0,
    present: (teachers?.present ?? 0) + (teachers?.late ?? 0),
    late: teachers?.late ?? 0,
    absent: teachers?.absent ?? 0,
    leave: teachers?.leave ?? 0,
    to: "/admin/staff-attendance",
  };

  const todayLabel = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  // One loader for the whole page until the first data arrives
  if (!data && !loaded.error) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading dashboard" />
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">
            {data
              ? `${data.school.name} (${data.school.school_code})${year ? ` · Academic year ${year}` : ""}`
              : "Overview of your school's activities and performance."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
        >
          {loading ? <DotsLoader size="sm" tone="inherit" /> : <RefreshCw className="h-4 w-4" />}
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {loaded.error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          Could not load the dashboard: {loaded.error}
        </div>
      )}

      {data?.setup_required && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          No current academic year is set. Add one from the Add Student form or Academic Years to see
          attendance, enrollments and fees.
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <button
              type="button"
              key={stat.title}
              disabled={stat.disabled}
              onClick={() => stat.to && navigate(stat.to)}
              className="rounded-xl border border-gray-200 bg-white p-5 text-left shadow-sm transition hover:border-blue-200 hover:shadow disabled:cursor-default disabled:bg-gray-50 disabled:opacity-70 disabled:hover:border-gray-200 disabled:hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500">{stat.title}</p>
                  <p className="mt-2 text-2xl font-bold text-gray-900">{stat.value}</p>
                  <p className="mt-1 text-xs text-gray-500">{stat.description}</p>
                </div>

                <div className="rounded-lg bg-blue-50 p-3">
                  <Icon className="h-6 w-6 text-blue-600" />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Attendance Overview */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Today's Attendance</h2>
              <p className="mt-1 text-sm text-gray-500">{todayLabel}</p>
            </div>

            <ClipboardCheck className="h-6 w-6 text-blue-600" />
          </div>

          <div className="mt-6">
            <div className="space-y-6">
              {attendanceOn ? (
                <AttendanceBlock group={studentGroup} onOpen={() => navigate(studentGroup.to)} />
              ) : (
                <p className="text-sm text-gray-500">Student attendance module is not enabled for this school.</p>
              )}
              {staffAttendanceOn ? (
                <AttendanceBlock group={teacherGroup} onOpen={() => navigate(teacherGroup.to)} />
              ) : (
                <p className="text-sm text-gray-500">Staff attendance module is not enabled for this school.</p>
              )}
            </div>

            <div className="mt-6 border-t border-gray-100 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-700">Upcoming holidays & events</h3>
                {holidaysOn && (
                  <button
                    type="button"
                    onClick={() => navigate("/admin/holidays-calendar")}
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    View calendar
                  </button>
                )}
              </div>
              {!holidaysOn ? (
                <p className="text-sm text-gray-500">Holiday calendar is not enabled for this school.</p>
              ) : data && data.upcoming_holidays.length === 0 ? (
                <p className="text-sm text-gray-500">Nothing scheduled.</p>
              ) : (
                <ul className="space-y-1.5">
                  {data?.upcoming_holidays.map((h) => (
                    <li key={h.id} className="flex items-center justify-between text-sm">
                      <span className="text-gray-800">{h.title}</span>
                      <span className="text-gray-500">
                        {formatDate(h.holiday_date)}
                        {h.end_date && h.end_date.slice(0, 10) !== h.holiday_date.slice(0, 10)
                          ? ` - ${formatDate(h.end_date)}`
                          : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Quick Actions</h2>

          <div className="mt-5 space-y-3">
            <button
              onClick={() => navigate("/admin/students")}
              className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50"
            >
              <UserPlus className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-medium text-gray-700">Add Student</span>
            </button>

            <button
              onClick={() => navigate("/addTeachers")}
              className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50"
            >
              <GraduationCap className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-medium text-gray-700">Add Teacher</span>
            </button>

            <button
              onClick={() => navigate("/admin/add-staff?add=1")}
              className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50"
            >
              <IdCard className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-medium text-gray-700">Add Staff</span>
            </button>

            <button
              onClick={() => navigate("/admin/parents?add=1")}
              className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50"
            >
              <Users className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-medium text-gray-700">Add Parent</span>
            </button>

            <button
              onClick={() => navigate("/admin/classes-sections")}
              className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50"
            >
              <BookOpen className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-medium text-gray-700">Manage Classes</span>
            </button>

            {holidaysOn && (
              <button
                onClick={() => navigate("/admin/holidays-calendar")}
                className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50"
              >
                <CalendarDays className="h-5 w-5 text-blue-600" />
                <span className="text-sm font-medium text-gray-700">Academic Calendar</span>
              </button>
            )}

            {staffAttendanceOn && (
              <button
                onClick={() => navigate("/admin/staff-attendance")}
                className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50"
              >
                <ClipboardCheck className="h-5 w-5 text-blue-600" />
                <span className="text-sm font-medium text-gray-700">Staff Attendance</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Finance (same live data the accountant dashboard uses) */}
      {feesOn && <FinanceOverview state={finance} loading={financeLoading} onOpen={(to) => navigate(to)} />}

      {/* Recent Admissions (students recently added in Admin > Students) */}
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Recent Admissions</h2>
            <p className="mt-1 text-sm text-gray-500">Recently admitted students</p>
          </div>

          <FileText className="h-6 w-6 text-blue-600" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-xs font-semibold uppercase text-gray-500">Student</th>
                <th className="px-6 py-3 text-xs font-semibold uppercase text-gray-500">Admission No</th>
                <th className="px-6 py-3 text-xs font-semibold uppercase text-gray-500">Class</th>
                <th className="px-6 py-3 text-xs font-semibold uppercase text-gray-500">Section</th>
                <th className="px-6 py-3 text-xs font-semibold uppercase text-gray-500">Admission Date</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-200">
              {!data && (
                <tr>
                  <td colSpan={5} className="px-6 py-6 text-center text-sm text-gray-500">
                    Could not load students.
                  </td>
                </tr>
              )}

              {data && data.recent_students.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-6 text-center text-sm text-gray-500">
                    No students added yet.
                  </td>
                </tr>
              )}

              {data?.recent_students.map((student) => (
                <tr
                  key={student.id}
                  onClick={() => navigate("/admin/students")}
                  className="cursor-pointer hover:bg-gray-50"
                >
                  <td className="px-6 py-4 text-sm font-medium capitalize text-gray-900">{student.name}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{student.admission_no}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{student.class_name ?? "—"}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{student.section_name ?? "—"}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{formatDate(student.admission_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
