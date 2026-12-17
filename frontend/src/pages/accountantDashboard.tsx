// Accountant Dashboard: every figure comes from GET /api/accountant/dashboard.
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaRegListAlt,
  FaThList,
  FaBars,
  FaBook,
  FaCalendarAlt,
  FaArrowDown,
  FaArrowUp,
  FaRupeeSign,
  FaWallet,
  FaMoneyBillWave,
  FaUsers,
  FaSyncAlt,
} from "react-icons/fa";

import { AccountantPageLoader } from "./accountant/feesShared";
import DotsLoader from "../components/common/DotsLoader";
import { modeLabel, PAYMENT_MODES } from "../../api/accountant/accountantApi";
import {
  getAccountantDashboard,
  DashboardApiError,
} from "../../api/accountant/accountantDashboardApi";
import type {
  AccountantDashboardData,
  FinanceFeature,
} from "../../api/accountant/accountantDashboardApi";

// Number of rows for the "Highest Pending Fees" and "Latest Payments" panels
const PANEL_ROWS = 5;

// Short amounts for the narrow 7-day chart bars: ₹950, ₹11.8K, ₹1.2L
const compactMoney = (amount: number) =>
  "₹" + new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(amount);

const MODULE_LABEL: Record<FinanceFeature, string> = {
  FEES: "Fees",
  EXPENSE: "Expenses",
  PAYROLL: "Payroll",
};

// Amount strings from the API -> ₹ text (school currency, Indian grouping)
function makeMoney(currency: string | null | undefined) {
  const code = currency || "INR";
  return (value: string | number | null | undefined) => {
    const amount = Number(value) || 0;
    if (code === "INR") {
      return `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
    }
    try {
      return amount.toLocaleString("en-IN", {
        style: "currency",
        currency: code,
        maximumFractionDigits: 2,
      });
    } catch {
      return `${code} ${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
    }
  };
}

function titleCase(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// ---------- Shared dashboard styles ----------
const panel =
  "rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md";

// ---------- Summary card ----------
function StatBox({
  label,
  value,
  note,
  to,
  icon,
  color,
  iconColor,
  disabled = false,
}: {
  label: string;
  value: string;
  note: string;
  to: string;
  icon: ReactNode;
  color: string;
  iconColor: string;
  disabled?: boolean;
}) {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => navigate(to)}
      className={`${color} rounded-xl border shadow-sm transition-shadow hover:shadow-md group flex min-h-[145px] w-full items-start justify-between gap-4 p-5 text-left focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-default disabled:bg-slate-50 disabled:opacity-70 disabled:hover:shadow-sm`}
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold">{label}</p>

        <p className="mt-3 break-words text-2xl font-bold tabular-nums">
          {value}
        </p>

        <p className="mt-2 text-xs text-slate-600">{note}</p>
      </div>

      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl bg-white/80 ${iconColor} transition-transform group-hover:scale-105`}
      >
        {icon}
      </div>
    </button>
  );
}

// ---------- Dashboard panel ----------
function Panel({
  title,
  to,
  linkText,
  children,
}: {
  title: string;
  to?: string; // leave out to hide the link (e.g. module disabled)
  linkText?: string;
  children: ReactNode;
}) {
  const navigate = useNavigate();

  return (
    <section className={`${panel} min-w-0 overflow-hidden`}>
      <div className="flex items-center justify-between gap-3 border-b border-indigo-100 bg-gradient-to-r from-indigo-50 to-sky-50 px-5 py-4">
        <h2 className="text-base font-bold text-slate-800">
          {title}
        </h2>

        {to && (
          <button
            type="button"
            onClick={() => navigate(to)}
            className="shrink-0 text-xs font-semibold text-indigo-700 hover:text-indigo-900 hover:underline"
          >
            {linkText ?? "View all"}
          </button>
        )}
      </div>

      <div className="p-5">{children}</div>
    </section>
  );
}

// ---------- Module disabled notice ----------
function ModuleDisabled({ module }: { module: string }) {
  return (
    <div className="py-10 text-center">
      <p className="text-sm font-semibold text-slate-700">
        {module} module is not enabled
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Contact your administrator to enable it for your school.
      </p>
    </div>
  );
}

// ---------- Accountant Dashboard ----------
export default function AccountantDashboard() {
  const navigate = useNavigate();

  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<{
    key: number;
    data: AccountantDashboardData | null;
    error: string;
  }>({ key: -1, data: null, error: "" });

  useEffect(() => {
    const controller = new AbortController();
    getAccountantDashboard({
      recentLimit: PANEL_ROWS,
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) {
          setLoaded({ key: reloadKey, data, error: "" });
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const message =
          err instanceof Error ? err.message : "Could not load the dashboard.";
        // Session ended or access removed: never keep showing old figures
        const accessLost =
          err instanceof DashboardApiError &&
          (err.status === 401 || err.status === 403);
        // Other errors: keep the last good data on screen with the error above it
        setLoaded((prev) => ({
          key: reloadKey,
          data: accessLost ? null : prev.data,
          error: message,
        }));
      });
    return () => controller.abort();
  }, [reloadKey]);

  const loading = loaded.key !== reloadKey;
  const data = loaded.data;
  const retry = () => setReloadKey((k) => k + 1);

  if (!data && loading) {
    return <AccountantPageLoader label="Loading dashboard" />;
  }

  // First load failed: error with retry
  if (!data) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <div className={`${panel} max-w-md p-6 text-center`}>
          <p className="text-base font-bold text-slate-800">
            Could not load the dashboard
          </p>
          <p className="mt-2 text-sm text-slate-500">{loaded.error}</p>
          <button
            type="button"
            onClick={retry}
            disabled={loading}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
          >
            {loading ? <DotsLoader size="sm" tone="inherit" decorative /> : <span className="inline-flex"><FaSyncAlt /></span>}
            {loading ? "Retrying..." : "Try again"}
          </button>
        </div>
      </div>
    );
  }

  // ---------- Feature access ----------
  // Fail closed: a module is shown only when the API says it is enabled
  const isEnabled = (code: FinanceFeature) =>
    data.feature_access?.[code] === true;
  const feesOn = isEnabled("FEES");
  const expenseOn = isEnabled("EXPENSE");
  const payrollOn = isEnabled("PAYROLL");
  const disabledModules = (["FEES", "EXPENSE", "PAYROLL"] as FinanceFeature[])
    .filter((code) => !isEnabled(code))
    .map((code) => MODULE_LABEL[code]);

  const money = makeMoney(data.school.currency);
  const today = data.today;
  const shortDay = (iso: string) =>
    new Date(iso.slice(0, 10) + "T00:00:00").toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });
  const monthStart = data.reporting_month.slice(0, 10);
  const reportMonth = new Date(monthStart + "T00:00:00Z");
  const monthLabel = reportMonth.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const monthEnd = new Date(Date.UTC(reportMonth.getUTCFullYear(), reportMonth.getUTCMonth() + 1, 0))
    .toISOString().slice(0, 10);

  // ---------- Summary values ----------
  const todayTotal = Number(data.collections.today_collection) || 0;
  const todayCount = data.collections.today_payment_count;
  const monthTotal = Number(data.collections.monthly_collection) || 0;
  const monthCount = data.collections.monthly_payment_count;
  const totalPending = Number(data.fee_overview.total_outstanding) || 0;
  const pendingStudents = data.fee_overview.students_with_dues;

  const run = data.payroll.selected_month_run;
  const payrollTotal = Number(data.payroll.monthly_payable) || 0;

  // ---------- Last seven days ----------
  const last7 = data.daily_collection.map((day) => ({
    date: day.date,
    total: Number(day.collection) || 0,
  }));
  const maxDay = Math.max(1, ...last7.map((day) => day.total));
  const weekTotal = last7.reduce((sum, day) => sum + day.total, 0);

  // ---------- Panels ----------
  const defaulters = data.top_pending_students;
  const recent = data.recent_fee_payments;

  // Every payment method, including ones not used this month
  const modeRows = data.charts?.payment_modes ?? [];
  const methods = PAYMENT_MODES.map(({ value, label }) => {
    const row = modeRows.find((item) => item.payment_mode === value);
    return { value, label, amount: Number(row?.amount) || 0, count: row?.payment_count ?? 0 };
  });
  const methodsTotal = methods.reduce((sum, method) => sum + method.amount, 0);

  const classes = data.class_collection.map((row) => {
    const total = Number(row.total_billed) || 0;
    const paid = Number(row.total_collected) || 0;
    return {
      key: row.class_id ?? "unassigned",
      className: row.class_name ?? "No class assigned",
      total,
      paid,
      rate: total ? Math.min(100, Math.round((paid / total) * 100)) : 0,
    };
  });

  // ---------- Cash flow (partial when a module is disabled) ----------
  const inflow = Number(data.financial_summary.monthly_inflow) || 0;
  const outflow = Number(data.financial_summary.monthly_outflow) || 0;
  const net = Number(data.financial_summary.collections_less_outflow) || 0;
  const excluded = [
    !feesOn && "fee collections",
    !expenseOn && "expenses",
    !payrollOn && "salary payments",
  ].filter(Boolean) as string[];

  // ---------- Quick actions (only for enabled modules) ----------
  const quickActions = [
    { label: "Collect Fees", to: "/feeCollection", color: "border-emerald-700 bg-emerald-50 text-emerald-900", icon: <FaRegListAlt />, on: feesOn },
    { label: "Pending Dues", to: "/pendingdues", color: "border-amber-500 bg-amber-50 text-amber-900", icon: <FaThList />, on: feesOn },
    { label: "Student Fee-Bill", to: "/studentFeeBill", color: "border-blue-700 bg-blue-50 text-blue-900", icon: <FaBars />, on: feesOn },
    { label: "Daybook", to: "/daybookReport", color: "border-amber-700 bg-amber-50 text-amber-900", icon: <FaBook />, on: feesOn },
    { label: "Monthly Payroll", to: "/monthlyPayroll", color: "border-violet-700 bg-violet-50 text-violet-900", icon: <FaCalendarAlt />, on: payrollOn },
  ].filter((action) => action.on);

  return (
    <div className="min-h-screen space-y-7 bg-gradient-to-b from-indigo-50/60 via-slate-50 to-sky-50/50 p-4 sm:p-6 lg:p-8">
      {/* Dashboard heading */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-indigo-950 sm:text-3xl">
            Accountant Dashboard
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            {data.school.name} ({data.school.school_code})
            {data.academic_year
              ? ` · Academic year ${data.academic_year.name}`
              : " · All academic years"}
          </p>
        </div>

        <button
          type="button"
          onClick={retry}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-indigo-800 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-900 disabled:opacity-60"
        >
          {loading ? <DotsLoader size="sm" tone="inherit" decorative /> : <span className="inline-flex"><FaSyncAlt /></span>}
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {loaded.error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
        >
          <span>Could not refresh the dashboard: {loaded.error}</span>
          <button
            type="button"
            onClick={retry}
            disabled={loading}
            className="font-semibold underline disabled:opacity-60"
          >
            Try again
          </button>
        </div>
      )}

      {!data.feature_access && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Module access could not be confirmed, so finance figures are hidden.
          Please refresh or contact your administrator.
        </div>
      )}

      {data.feature_access && disabledModules.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Not enabled for your school: {disabledModules.join(", ")}. Related
          figures are hidden and totals below exclude them.
        </div>
      )}

      {!data.academic_year && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          No current academic year is set, so fee figures cover all academic years.
        </div>
      )}

      {/* Summary cards: two per row */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-800">
            Financial Overview
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            A summary of your school's fee and payroll activities.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StatBox
            label="Collected Today"
            value={feesOn ? money(todayTotal) : "—"}
            note={feesOn ? `${todayCount} payment(s) collected today` : "Fees module is not enabled"}
            disabled={!feesOn}
            to="/daybookReport"
            icon={<FaRupeeSign />}
            color="bg-emerald-50 border-emerald-700 text-emerald-900"
            iconColor="text-emerald-600"
          />

          <StatBox
            label="Total Pending"
            value={feesOn ? money(totalPending) : "—"}
            note={feesOn ? `${pendingStudents} student(s) with outstanding dues` : "Fees module is not enabled"}
            disabled={!feesOn}
            to="/pendingdues"
            icon={<FaWallet />}
            color="bg-amber-50 border-amber-500 text-amber-900"
            iconColor="text-amber-700"
          />

          <StatBox
            label="Collected This Month"
            value={feesOn ? money(monthTotal) : "—"}
            note={feesOn ? `${monthCount} payment(s) in ${monthLabel}` : "Fees module is not enabled"}
            disabled={!feesOn}
            to={`/receipts?from=${monthStart}&to=${monthEnd}`}
            icon={<FaMoneyBillWave />}
            color="bg-blue-50 border-blue-700 text-blue-900"
            iconColor="text-blue-600"
          />

          <StatBox
            label="This Month's Payroll"
            value={
              !payrollOn
                ? "—"
                : run
                ? money(payrollTotal)
                : "Not generated"
            }
            note={
              !payrollOn
                ? "Payroll module is not enabled"
                : run
                ? `Status: ${titleCase(run.status)}`
                : "Open monthly payroll to generate"
            }
            disabled={!payrollOn}
            to="/monthlyPayroll"
            icon={<FaUsers />}
            color="bg-violet-50 border-violet-700 text-violet-900"
            iconColor="text-violet-600"
          />
        </div>

        {/* Monthly cash flow (partial when modules are disabled) */}
        {(feesOn || expenseOn || payrollOn) && (
        <div className="mt-4">
          <dl className="grid grid-flow-col auto-cols-[minmax(max-content,1fr)] gap-2 overflow-x-auto rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
            {[
              { label: "Month", value: monthLabel, Icon: FaCalendarAlt, color: "from-indigo-700 to-indigo-600 text-white" },
              { label: "Inflow", value: money(inflow), Icon: FaArrowDown, color: "from-emerald-100 to-teal-50 text-emerald-800" },
              { label: "Outflow", value: money(outflow), Icon: FaArrowUp, color: "from-rose-100 to-orange-50 text-rose-800" },
              { label: "Net", value: money(net), Icon: FaWallet, color: net < 0
                ? "from-rose-700 to-rose-600 text-white"
                : "from-blue-100 to-sky-50 text-blue-800" },
            ].map(({ label, value, Icon, color }) => (
              <div key={label} className={`rounded-lg bg-gradient-to-br px-4 py-3 ${color}`}>
                <dt className="flex items-center gap-2 text-sm font-medium">
                  <Icon aria-hidden="true" />
                  {label}
                </dt>
                <dd className="mt-1 whitespace-nowrap text-lg font-bold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {excluded.length > 0 && (
            <span className="w-full text-xs text-amber-700">
              Partial figures: excludes {excluded.join(", ")} (module not enabled).
            </span>
          )}
        </div>
        )}
      </section>

{/* Quick Actions */}
<section>
  <div className="mb-4">
    <h2 className="text-xl font-bold text-slate-900">
      Quick Actions
    </h2>
  </div>

  {quickActions.length === 0 ? (
    <p className="text-sm text-slate-500">
      No finance modules are enabled for your school.
    </p>
  ) : (
  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
    {quickActions.map((action) => (
      <button
        key={action.to}
        onClick={() => navigate(action.to)}
        className={`flex items-center gap-3 rounded-xl border p-3 text-left text-sm font-semibold shadow-sm transition-shadow hover:shadow-md ${action.color}`}
      >
        <span className="inline-flex shrink-0 rounded-lg bg-white/80 p-2 text-lg">{action.icon}</span>
        <span>{action.label}</span>
      </button>
    ))}
  </div>
  )}
</section>


      {/* Dashboard details */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-800">
            Collection & Reports
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Monitor collection trends, pending fees, and class-wise progress.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Collection chart */}
          <Panel
            title="Collection in the Last 7 Days"
            to={feesOn && last7.length ? `/receipts?from=${last7[0].date.slice(0, 10)}&to=${today.slice(0, 10)}` : undefined}
            linkText="View Receipts"
          >
            {!feesOn ? (
              <ModuleDisabled module="Fees" />
            ) : (
            <>
            <div className="mb-5 rounded-lg bg-indigo-50 p-4">
              <p className="text-sm text-slate-500">
                Total collection over the last seven days
              </p>

              <p className="mt-1 text-2xl font-bold text-indigo-800">
                {money(weekTotal)}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                {last7.filter((day) => day.total > 0).length} day(s)
                with payments
              </p>
            </div>

            <div className="flex h-48 items-end gap-2 sm:gap-3">
              {last7.map((day) => (
                <div
                  key={day.date}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                >
                  {/* Short form (₹11.8K, ₹1.2L) fits narrow bars; the exact amount is on hover */}
                  <span className="max-w-full truncate text-[10px] tabular-nums text-slate-500 sm:text-xs" title={day.total ? money(day.total) : undefined}>
                    {day.total ? compactMoney(day.total) : "—"}
                  </span>

                  <div className="flex h-32 w-full items-end">
                    <div
                      className={`w-full rounded-t-md transition-all ${
                        day.date === today
                          ? "bg-indigo-700"
                          : "bg-indigo-300"
                      }`}
                      style={{
                        height: day.total
                          ? `${Math.max(
                              5,
                              (day.total / maxDay) * 100
                            )}%`
                          : "0%",
                      }}
                      title={`${shortDay(day.date)}: ${money(day.total)}`}
                    />
                  </div>

                  <span className="max-w-full truncate whitespace-nowrap text-[10px] text-slate-500 sm:text-xs">
                    {shortDay(day.date)}
                  </span>
                </div>
              ))}
            </div>
            </>
            )}
          </Panel>

          {/* Highest pending fees */}
          <Panel
            title="Highest Pending Fees"
            to={feesOn ? "/pendingdues" : undefined}
            linkText="View All"
          >
            {!feesOn ? (
              <ModuleDisabled module="Fees" />
            ) : defaulters.length === 0 ? (
              <div className="py-10 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-xl text-emerald-600">
                  ✓
                </div>

                <p className="mt-3 text-sm font-semibold text-slate-700">
                  No pending fees
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  All students have cleared their recorded dues.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {defaulters.map((student) => {
                  const overdue = student.is_overdue;

                  return (
                    <li
                      key={student.student_id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-sm font-bold text-rose-600">
                          {(student.student_name || "?")
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-800">
                            {student.student_name}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {student.class_name ?? "No class assigned"}
                            {student.earliest_due_date
                              ? ` · Due ${shortDay(student.earliest_due_date)}`
                              : ""}
                          </p>

                          {overdue && (
                            <span className="mt-1 inline-block rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600">
                              Overdue
                            </span>
                          )}
                        </div>
                      </div>

                      <span className="shrink-0 text-sm font-bold text-rose-600">
                        {money(student.outstanding_amount)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          {/* Latest payments */}
          <Panel
            title="Latest Payments"
            to={feesOn ? "/receipts" : undefined}
            linkText="All Receipts"
          >
            {!feesOn ? (
              <ModuleDisabled module="Fees" />
            ) : recent.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  No payments yet
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  Record a payment to see it here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recent.map((payment) => (
                  <li
                    key={payment.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                        <FaMoneyBillWave />
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {payment.student_name}
                        </p>

                        {/* Long receipt numbers are cut short (full number on hover) so they never run under the amount */}
                        <p className="mt-1 flex min-w-0 text-xs text-slate-500" title={payment.receipt_no ?? undefined}>
                          <span className="truncate">{payment.receipt_no ?? "—"}</span>
                          <span className="shrink-0 whitespace-pre"> · {shortDay(payment.payment_date)}</span>
                        </p>

                        {payment.payment_mode && (
                          <p className="mt-1 text-xs text-slate-400">
                            {modeLabel(payment.payment_mode)}
                          </p>
                        )}
                      </div>
                    </div>

                    <span className="shrink-0 text-sm font-bold text-emerald-600">
                      +{money(payment.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {/* Collection by payment method (reporting month) */}
          <Panel
            title={`Payment Methods · ${monthLabel}`}
            to={feesOn ? `/receipts?from=${monthStart}&to=${monthEnd}` : undefined}
            linkText="View Receipts"
          >
            {!feesOn ? (
              <ModuleDisabled module="Fees" />
            ) : (
              <>
                <div className="mb-5 rounded-lg bg-emerald-50 p-4">
                  <p className="text-sm text-slate-500">Collected this month</p>
                  <p className="mt-1 text-2xl font-bold text-emerald-700">{money(methodsTotal)}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {methods.reduce((sum, method) => sum + method.count, 0)} payment(s)
                  </p>
                </div>

                <ul className="space-y-4">
                  {methods.map((method) => {
                    const share = methodsTotal ? Math.round((method.amount / methodsTotal) * 100) : 0;
                    return (
                      <li key={method.value}>
                        <div className="mb-1.5 flex items-center justify-between gap-3">
                          <p className="text-sm font-semibold text-slate-800">
                            {method.label}
                            <span className="ml-2 text-xs font-normal text-slate-400">
                              {method.count} payment(s)
                            </span>
                          </p>
                          <p className="text-sm font-bold text-slate-700">
                            {money(method.amount)}
                            <span className="ml-2 text-xs font-normal text-slate-400">{share}%</span>
                          </p>
                        </div>
                        <div
                          className="h-2 overflow-hidden rounded-full bg-slate-100"
                          role="progressbar"
                          aria-label={`${method.label} share of collection`}
                          aria-valuenow={share}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <div className="h-full rounded-full bg-amber-500" style={{ width: `${share}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </Panel>

          {/* Class-wise collection */}
          <Panel
            title="Class-Wise Collection"
            to={feesOn ? "/misStatus" : undefined}
            linkText="MIS Status"
          >
            {!feesOn ? (
              <ModuleDisabled module="Fees" />
            ) : classes.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No class collection data available.
              </p>
            ) : (
              <ul className="space-y-5">
                {classes.map((classItem) => (
                  <li key={classItem.key}>
                    <div className="mb-2 flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-800">
                          {classItem.className}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          Collected {money(classItem.paid)}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-sm font-bold text-slate-700">
                          {classItem.rate}%
                        </p>

                        <p className="text-xs text-slate-400">
                          of {money(classItem.total)}
                        </p>
                      </div>
                    </div>

                    <div
                      className="h-2.5 overflow-hidden rounded-full bg-slate-100"
                      role="progressbar"
                      aria-label={`${classItem.className} collection progress`}
                      aria-valuenow={classItem.rate}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                        style={{ width: `${classItem.rate}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </section>
    </div>
  );
}
