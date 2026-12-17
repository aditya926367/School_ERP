import { CalendarDays, ClipboardCheck, Users, Wallet, CalendarRange } from "lucide-react";
import { Badge, editor, panel, Metrics, pageStyle, PayrollHeader, PayrollTable, StaffName } from "./PayrollUI";
import { useState } from "react";
import {
  approvePayroll, generatePayroll, getFinanceUser, getPayrollItems, getPayrollRuns, submitPayroll, updatePayrollItem,
} from "../../../../api/accountant/payrollApi";
import type { PayrollItem } from "../../../../api/accountant/payrollApi";
import Pagination from "../../../components/common/Pagination";
import { money, todayISO } from "../feeFormat";
import { AccountantPageLoader, btn, inputCls, RequestStatus } from "../feesShared";
import { errorMessage, useAccountantData } from "../useAccountantData";

function previousMonth() {
  const [year, month] = todayISO().split("-").map(Number);
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
}

export default function MonthlyPayroll() {
  // Payroll can only be generated for a completed month, so start on last month
  const [month, setMonth] = useState(previousMonth);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [edit, setEdit] = useState<PayrollItem>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const user = useAccountantData(getFinanceUser, []);
  const runs = useAccountantData(() => getPayrollRuns(month), [month]);
  const payroll = runs.data?.find(row => row.status !== "cancelled");
  const payrollId = payroll?.id;
  const items = useAccountantData(async () => payrollId ? getPayrollItems(payrollId, page, limit) : undefined, [payrollId, page, limit], Boolean(payrollId));
  const pagination = items.data?.pagination;

  async function save(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
      setEdit(undefined);
      runs.reload();
      items.reload();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  if (runs.initialLoading || user.initialLoading || items.initialLoading) return <AccountantPageLoader label="Loading monthly payroll" />;

  return <div className={pageStyle}>
    <PayrollHeader icon={CalendarRange} title="Monthly Payroll" sub="Generate payroll, review attendance and submit for approval.">
    <label className="grid gap-1 text-sm font-medium text-slate-700">Payroll month <input className={inputCls} type="month" value={month} max={previousMonth()} disabled={busy} onChange={event => {
      if (event.target.value) { setMonth(event.target.value); setPage(1); setEdit(undefined); setError(""); }
    }} />
      <span className="text-xs font-normal text-slate-500">Only completed months. The current month opens on the 1st of next month.</span></label>
    </PayrollHeader>
    <RequestStatus {...runs} />
    {user.error && <RequestStatus {...user} />}
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-800">{error}</p>}
    {runs.data && !payroll && <form className={panel} onSubmit={event => {
      event.preventDefault();
      const days = Number(new FormData(event.currentTarget).get("days"));
      void save(() => generatePayroll(month, days));
    }}>
      <div className="w-full rounded-lg bg-blue-50 p-4 text-blue-900"><h2 className="font-semibold">Prepare payroll for {month}</h2><p className="mt-1 font-normal">Enter the working days for this month to create a draft for review.</p></div>
      <label>Working days <input className={inputCls} type="number" name="days" min="1" max="31" required /></label>
      <button className={btn} disabled={busy}>Generate payroll</button>
    </form>}
    {payroll && <>
      <Metrics items={[
        { label: "Payroll status", value: <span className="capitalize">{payroll.status}</span>, icon: ClipboardCheck, tone: payroll.status === "approved" ? "green" : "amber" },
        { label: "Working days", value: payroll.working_days, icon: CalendarDays, tone: "blue" },
        { label: "Staff included", value: payroll.staff_count, icon: Users, tone: "violet" },
        { label: "Net payable", value: money(payroll.net_payable), icon: Wallet, tone: "green" },
      ]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Attendance and pay</h2>
      {payroll.status === "draft" && <button className={btn} disabled={busy} onClick={() => void save(() => submitPayroll(payroll.id))}>Submit for approval</button>}
      {payroll.status === "submitted" && user.data?.roles.includes("admin") &&
        <button className={btn} disabled={busy} onClick={() => void save(() => approvePayroll(payroll.id))}>Approve payroll</button>}
      </div>
      <RequestStatus {...items} />
      {items.data && <PayrollTable columns={["Staff", "Present days", "Unpaid days", "Reviewed", "Net pay", "Action"]} rows={items.data.items.map(row => ({
        id: row.id, cells: [<StaffName name={row.staff_name} code={row.staff_code} />, row.present_days, row.unpaid_days, <Badge text={row.attendance_reviewed ? "reviewed" : "pending"} />, <strong className="text-emerald-800">{money(row.net_pay)}</strong>,
          payroll.status === "draft" ? <button className={btn} disabled={busy} onClick={() => setEdit(row)}>Review</button> : "—"],
      }))} />}
      {pagination && <Pagination currentPage={page} pageSize={limit} totalPages={pagination.totalPages} totalItems={pagination.total}
        onPageChange={value => { setPage(value); setEdit(undefined); }} onPageSizeChange={setLimit} />}
      {edit && <form key={edit.id} className={editor} onSubmit={event => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        void save(() => updatePayrollItem(payroll.id, edit.id, {
          unpaid_days: Number(fields.get("days")), additional_earnings: String(fields.get("earnings")),
          additional_deductions: String(fields.get("deductions")), remarks: String(fields.get("remarks")), attendance_reviewed: true,
        }));
      }}>
        <h2 className="w-full font-semibold">Review {edit.staff_name}</h2>
        <label>Unpaid days <input autoFocus className={inputCls} name="days" type="number" min="0" max={payroll.working_days} step="0.5" defaultValue={edit.unpaid_days} required /></label>
        <label>Additional earnings <input className={inputCls} name="earnings" type="number" min="0" step="0.01" defaultValue={edit.additional_earnings} required /></label>
        <label>Additional deductions <input className={inputCls} name="deductions" type="number" min="0" step="0.01" defaultValue={edit.additional_deductions} required /></label>
        <label>Review remarks <input className={inputCls} name="remarks" defaultValue={edit.remarks ?? ""} minLength={3} maxLength={2000} required /></label>
        <button className={btn} disabled={busy}>Save review</button>
        <button className="h-10 rounded-lg border border-slate-300 px-4" type="button" disabled={busy} onClick={() => setEdit(undefined)}>Cancel</button>
      </form>}
    </>}
  </div>;
}
