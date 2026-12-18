// Admin Dashboard: every number on this page comes from GET /api/admin/dashboard.

import { moduleColors } from "./admin/office/moduleColors";
import { DashboardCard, DashboardGrid } from "./admin/office/DashboardGrid";
import TransportDashboardCard from "./transport/TransportDashboardCard";
import { Award, Banknote, BookMarked, Bus, MapPinned, CalendarCheck, ChartColumn, ClipboardList, Clock3, Contact, LibraryBig, Megaphone, MessageSquare, NotebookTabs, Receipt, School, Wallet, type LucideIcon } from "lucide-react";
import DotsLoader from "../components/common/DotsLoader";
import { useEffect, useState } from "react";
import {
  Users,
  GraduationCap,
  ClipboardCheck,
  UserCheck,
  UserX,
  CalendarClock,
  IndianRupee,
  UserPlus,
  BookOpen,
  CalendarDays,
  FileText,
  RefreshCw,
  IdCard,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import { getAdminDashboard } from "../../api/admin/dashboardApi";
import { modeLabel } from "../../api/accountant/accountantApi";
import type { AdminDashboardData } from "../../api/admin/dashboardApi";
import { getAccountantDashboard } from "../../api/accountant/accountantDashboardApi";
import type { AccountantDashboardData } from "../../api/accountant/accountantDashboardApi";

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
      label: "Present",
      icon: UserCheck,
      value: group.present,
      note: group.late ? `incl. ${group.late} late` : "",
      tone: moduleColors.Account,
    },
    { label: "Absent", icon: UserX, value: group.absent, note: "", tone: moduleColors.Attendance },
    { label: "On leave", icon: CalendarClock, value: group.leave, note: "", tone: moduleColors.Timetable },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">
          {group.title}
          <span className="ml-2 font-normal text-slate-500">
            {group.total === 0
              ? `No active ${singular}s`
              : group.marked === 0
                ? `Not marked yet · ${group.total} ${singular}s`
                : `${group.marked} of ${group.total} marked${notMarked ? ` · ${notMarked} not marked` : ""}`}
          </span>
        </h3>
        <button type="button" onClick={onOpen} className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-600 hover:text-white">
          {group.marked === 0 && group.total > 0 ? "Mark attendance" : "View"}
        </button>
      </div>

      <div className="mt-2 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-blue-600 motion-safe:transition-[width]" style={{ width: `${percent ?? 0}%` }} />
        </div>
        <span className="w-14 text-right text-sm font-semibold tabular-nums text-slate-700">
          <span className="sr-only">Attendance rate </span>
          {percent === null ? "—" : `${percent}%`}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
        {tiles.map(({ label, icon: Icon, value, note, tone }) => (
          <DashboardCard key={label} color={tone} className="flex flex-col items-center gap-2 px-1 py-3 text-center shadow-sm sm:flex-row sm:gap-3 sm:px-3 sm:text-left">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/15">
              <Icon size={19} aria-hidden />
            </span>
            <div>
              <p className="text-xs font-medium">{label}</p>
              <p className="text-xl font-bold tabular-nums">{value}</p>
              {note && <p className="text-[11px] text-white">{note}</p>}
            </div>
          </DashboardCard>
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
  const transportOn = data?.feature_access?.TRANSPORT === true;
  const monthLabel = data?.reporting_month
    ? new Date(`${data.reporting_month.slice(0, 7)}-01T00:00:00`).toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
      })
    : "This month";

  const feeTiles = data
    ? [
        { label: "Total Billed", value: formatRupees(data.fee_overview.total_billed), note: `${data.fee_overview.invoice_count} invoices`, tone: moduleColors.Student },
        { label: "Total Collected", value: formatRupees(data.fee_overview.total_collected), note: `${Number(data.fee_overview.collection_efficiency) || 0}% collected`, tone: moduleColors.Account },
        { label: "Outstanding", value: formatRupees(data.fee_overview.total_outstanding), note: `${data.fee_overview.students_with_dues} students with dues`, tone: moduleColors.Dues },
        { label: "Overdue", value: formatRupees(data.fee_overview.total_overdue), note: `${data.fee_overview.overdue_student_count} students overdue`, tone: moduleColors.Attendance },
      ]
    : [];

  const monthTiles = data
    ? [
        { label: "Today's Collection", tone: moduleColors.Faculty, value: formatRupees(data.collections.today_collection), note: `${data.collections.today_payment_count} payments` },
        { label: `Collected in ${monthLabel}`, tone: moduleColors.Calendar, value: formatRupees(data.collections.monthly_collection), note: `${data.collections.monthly_payment_count} payments` },
        ...(expensesOn
          ? [{ label: "Expenses Paid", tone: moduleColors.Expenses, value: formatRupees(data.expenses.monthly_paid_expenses), note: `${data.expenses.pending_approval_count} awaiting approval` }]
          : []),
        ...(payrollOn
          ? [{ label: "Salaries Paid", tone: moduleColors.Payroll, value: formatRupees(data.payroll.monthly_payroll_paid), note: `${formatRupees(data.payroll.monthly_payroll_outstanding)} still due` }]
          : []),
        ...(transportOn
          ? [{ label: "Transport Outflow", tone: moduleColors.Expenses, value: formatRupees(data.financial_summary.monthly_transport_outflow), note: monthLabel }]
          : []),
        ...(expensesOn || payrollOn || transportOn
          ? [{ label: "Net (In − Out)", tone: moduleColors.Subjects, value: formatRupees(data.financial_summary.collections_less_outflow), note: monthLabel }]
          : []),
      ]
    : [];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">Finance Overview</h2>
          <p className="mt-1 text-sm text-slate-500">
            {data?.academic_year ? `Academic year ${data.academic_year.name}` : "Fees, collections and payouts"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {loading && <DotsLoader size="sm" />}
          <button type="button" onClick={() => onOpen("/financeReports")} className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-600 hover:text-white">
            Finance reports
          </button>
          <IndianRupee className="h-11 w-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 p-2.5 text-white shadow-lg shadow-amber-500/30" />
        </div>
      </div>

      {state.error && (
        <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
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
              <DashboardCard key={t.label} color={t.tone} className="p-4 shadow-sm">
                <p className="text-xs font-medium text-white">{t.label}</p>
                <p className="mt-1 text-xl font-bold tracking-tight">{t.value}</p>
                <p className="mt-0.5 text-[11px] text-white">{t.note}</p>
              </DashboardCard>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {monthTiles.map((t) => (
              <DashboardCard key={t.label} color={t.tone} className="p-4 shadow-sm">
                <p className="text-xs font-medium text-white">{t.label}</p>
                <p className="mt-1 text-xl font-bold tracking-tight">{t.value}</p>
                <p className="mt-0.5 text-[11px] text-white">{t.note}</p>
              </DashboardCard>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-700">Recent fee payments</h3>
                <button type="button" onClick={() => onOpen("/feeCollection")} className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-600 hover:text-white">
                  View all
                </button>
              </div>
              {data.recent_fee_payments.length === 0 ? (
                <p className="text-sm text-slate-500">No payments yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {data.recent_fee_payments.slice(0, 5).map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl px-2 py-2.5 text-sm transition hover:bg-slate-50">
                      <div className="min-w-0">
                        <p className="truncate font-medium capitalize text-slate-800">{p.student_name}</p>
                        <p className="text-xs text-slate-500">
                          {formatDate(p.payment_date)}
                          {p.payment_mode ? ` · ${p.payment_mode}` : ""}
                          {p.receipt_no ? ` · ${p.receipt_no}` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-600">{formatRupees(p.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold text-slate-700">Highest pending dues</h3>
              {data.top_pending_students.length === 0 ? (
                <p className="text-sm text-slate-500">No pending dues.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {data.top_pending_students.slice(0, 5).map((s) => (
                    <li key={s.student_id} className="flex items-center justify-between gap-3 rounded-xl px-2 py-2.5 text-sm transition hover:bg-slate-50">
                      <div className="min-w-0">
                        <p className="truncate font-medium capitalize text-slate-800">{s.student_name}</p>
                        <p className="text-xs text-slate-500">
                          {s.class_name ?? "—"}
                          {s.admission_no ? ` · ${s.admission_no}` : ""}
                          {s.earliest_due_date ? ` · due ${formatDate(s.earliest_due_date)}` : ""}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 font-bold bg-red-50 text-red-600`}>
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
  const transportOn = isEnabled("TRANSPORT");
  const staffAttendanceOn = isEnabled("STAFF_ATTENDANCE");
  const year = data?.academic_year?.name;

  const attendance = data?.student_attendance;
  const recorded = attendance?.recorded_students ?? 0;
  const percent = attendance?.attendance_percentage ?? null;

  const quickActions = [
    { label: "Add Student", color: moduleColors.Student, icon: UserPlus, open: () => navigate("/admin/students") },
    { label: "Add Teacher", color: moduleColors.Faculty, icon: GraduationCap, open: () => navigate("/addTeachers") },
    { label: "Add Staff", color: moduleColors.Staff, icon: IdCard, open: () => navigate("/admin/add-staff?add=1") },
    { label: "Add Parent", color: moduleColors.Parents, icon: Users, open: () => navigate("/admin/parents?add=1") },
    { label: "Manage Classes", color: moduleColors.Academic, icon: BookOpen, open: () => navigate("/admin/classes-sections") },
    { label: "Academic Calendar", color: moduleColors.Calendar, icon: CalendarDays, open: () => navigate("/admin/holidays-calendar"), enabled: holidaysOn },
    { label: "Staff Attendance", color: moduleColors.Attendance, icon: ClipboardCheck, open: () => navigate("/admin/staff-attendance"), enabled: staffAttendanceOn },
  ].filter(action => action.enabled !== false);

  const shortcuts: [string, LucideIcon, string, string?][] = [
    ["Student", GraduationCap, "/admin/students"],
    ["Faculty", Users, "/addTeachers"],
    ["Account", IndianRupee, "/feeCollection", "FEES"],
    ["Timetable", CalendarDays, "/admin/timetable", "TIMETABLE"],
    ["Attendance", ClipboardCheck, "/admin/student-attendance", "ATTENDANCE"],
    ["Transport", Bus, "/transport/overview", "TRANSPORT"],
    ["Bus Routes", MapPinned, "/transport/routes", "TRANSPORT"],
    ["Admissions", UserPlus, "/admin/admissions"],
    ["Examination", ClipboardList, "/admin/exams", "EXAM"],
    ["Certificate", Award, "/certificateDashboard", "CERTIFICATE"],
    ["Messages", MessageSquare, "/messages"],
    ["Payroll", Banknote, "/monthlyPayroll", "PAYROLL"],
    ["Expenses", Wallet, "/expenseManagement", "EXPENSE"],
    ["Parents", Contact, "/admin/parents"],
    ["Academic", BookOpen, "/admin/classes-sections"],
    ["Subjects", NotebookTabs, "/admin/subjects"],
    ["Library", LibraryBig, "/librarydashboard", "LIBRARY"],
    ["Day Book", BookMarked, "/daybookReport", "FEES"],
    ["Results", ChartColumn, "/admin/results", "EXAM"],
    ["Notices", Megaphone, "/notices"],
    ["Documents", FileText, "/admin/student-documents"],
    ["Calendar", CalendarCheck, "/admin/holidays-calendar", "HOLIDAY"],
    ["Staff", IdCard, "/admin/add-staff"],
    ["Receipts", Receipt, "/receipts", "FEES"],
    ["Dues", Clock3, "/pendingdues", "FEES"],
    ["School Profile", School, "/admin/school-profile"],
  ];
  const tiles = shortcuts.filter(([, , , feature]) => !feature || isEnabled(feature))
    .map(([label, icon, path]) => ({ label, icon, open: () => navigate(path) }));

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
    <div className="min-h-screen space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-base font-bold text-slate-900">Dashboard
          {year && <span className="ml-3 text-sm font-medium text-slate-500">{year}</span>}
        </h1>
        <button type="button" onClick={() => setReloadKey(k => k + 1)} disabled={loading}
          className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700">
          {loading ? <DotsLoader size="sm" label="Refreshing" /> : <><RefreshCw size={14} /> Refresh</>}
        </button>
      </div>

      {loaded.error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          Could not load the dashboard: {loaded.error}
        </div>
      )}

      {data?.setup_required && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          No current academic year is set. Add one from the Add Student form or Academic Years to see
          attendance, enrollments and fees.
        </div>
      )}

      {data && <DashboardGrid tiles={tiles} quickActions={quickActions}
        metrics={[
          ["Students", data.summary.total_students, GraduationCap],
          ["Staff", data.summary.total_staff, IdCard],
          ["Teachers", data.summary.total_teachers, Users],
          ["Classes", data.summary.total_classes, BookOpen],
          ["Sections", data.summary.total_sections, NotebookTabs],
          ["Admissions pending", data.summary.pending_admissions, UserPlus],
        ]}
        collection={feesOn ? {
          title: "Today's Collection",
          amount: formatRupees(data.finance.today_collection),
          bars: data.finance.today_modes?.map(({ mode, payments, amount }) => ({
            label: `${modeLabel(mode)} · ${payments} ${payments === 1 ? "payment" : "payments"}`,
            amount: Number(amount),
            formatted: formatRupees(amount),
          })),
          details: [
            ["Payments today", data.finance.today_payments],
            ["Students paid", data.finance.today_students ?? "—"],
            ["Average payment", data.finance.today_average == null ? "—" : formatRupees(data.finance.today_average)],
            ["Largest payment", data.finance.today_largest == null ? "—" : formatRupees(data.finance.today_largest)],
          ],
          open: () => navigate("/daybookReport"),
        } : undefined}
        summary={[
          ["Enrolled", data.summary.active_enrollments, Users],
          ["Present today", attendanceOn && recorded ? studentGroup.present : "?", ClipboardCheck],
          ["Attendance", attendanceOn && recorded && percent !== null ? percent + "%" : "?", ChartColumn],
          ["Teachers present", staffAttendanceOn && teacherGroup.marked ? teacherGroup.present : "?", GraduationCap],
        ]}
      />}

      {/* Main Content */}
      <div className="grid grid-cols-1 gap-6">
        {/* Attendance Overview */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900">Today's Attendance</h2>
              <p className="mt-1 text-sm text-slate-500">{todayLabel}</p>
            </div>

            <ClipboardCheck className="h-11 w-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 p-2.5 text-white shadow-lg shadow-emerald-500/30" />
          </div>

          <div className="mt-6">
            <div className="space-y-6">
              {attendanceOn ? (
                <AttendanceBlock group={studentGroup} onOpen={() => navigate(studentGroup.to)} />
              ) : (
                <p className="text-sm text-slate-500">Student attendance module is not enabled for this school.</p>
              )}
              {staffAttendanceOn ? (
                <AttendanceBlock group={teacherGroup} onOpen={() => navigate(teacherGroup.to)} />
              ) : (
                <p className="text-sm text-slate-500">Staff attendance module is not enabled for this school.</p>
              )}
            </div>

            <div className="mt-6 border-t border-slate-100 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-700">Upcoming holidays & events</h3>
                {holidaysOn && (
                  <button
                    type="button"
                    onClick={() => navigate("/admin/holidays-calendar")}
                    className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-600 hover:text-white"
                  >
                    View calendar
                  </button>
                )}
              </div>
              {!holidaysOn ? (
                <p className="text-sm text-slate-500">Holiday calendar is not enabled for this school.</p>
              ) : data && data.upcoming_holidays.length === 0 ? (
                <p className="text-sm text-slate-500">Nothing scheduled.</p>
              ) : (
                <ul className="space-y-1.5">
                  {data?.upcoming_holidays.map((h) => (
                    <li key={h.id} className="flex items-center justify-between text-sm">
                      <span className="text-slate-800">{h.title}</span>
                      <span className="text-slate-500">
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

      </div>

      {/* Finance (same live data the accountant dashboard uses) */}
      {feesOn && <FinanceOverview state={finance} loading={financeLoading} onOpen={(to) => navigate(to)} />}

      {/* Transport: bus costs this month, routes and students on buses */}
      {data && transportOn && <TransportDashboardCard />}

      {/* Recent Admissions (students recently added in Admin > Students) */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">Recent Admissions</h2>
            <p className="mt-1 text-sm text-slate-500">Recently admitted students</p>
          </div>

          <FileText className="h-11 w-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 p-2.5 text-white shadow-lg shadow-indigo-500/30" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50/80">
              <tr>
                <th className="px-6 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">Student</th>
                <th className="px-6 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">Admission No</th>
                <th className="px-6 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">Class</th>
                <th className="px-6 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">Section</th>
                <th className="px-6 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">Admission Date</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {!data && (
                <tr>
                  <td colSpan={5} className="px-6 py-6 text-center text-sm text-slate-500">
                    Could not load students.
                  </td>
                </tr>
              )}

              {data && data.recent_students.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-6 text-center text-sm text-slate-500">
                    No students added yet.
                  </td>
                </tr>
              )}

              {data?.recent_students.map((student) => (
                <tr
                  key={student.id}
                  onClick={() => navigate("/admin/students")}
                  className="cursor-pointer transition hover:bg-indigo-50/50"
                >
                  <td className="px-6 py-3.5 text-sm font-semibold capitalize text-slate-900">
                    <span className="flex items-center gap-3">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-xs font-bold uppercase text-white shadow-md shadow-indigo-500/30">
                        {student.name.trim().charAt(0)}
                      </span>
                      {student.name}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 font-mono text-xs text-slate-500">{student.admission_no}</td>
                  <td className="px-6 py-3.5 text-sm"><span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">{student.class_name ?? "—"}</span></td>
                  <td className="px-6 py-3.5 text-sm"><span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">{student.section_name ?? "—"}</span></td>
                  <td className="px-6 py-3.5 text-sm text-slate-500">{formatDate(student.admission_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
