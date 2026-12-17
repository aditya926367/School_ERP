import { CalendarDays, ClipboardCheck, Users, Wallet, CalendarRange } from "lucide-react";
import { Badge, editor, panel, Metrics, pageStyle, PayrollHeader, StaffName } from "./PayrollUI";
import { useState } from "react";
import {
  approvePayroll, generatePayroll, getFinanceUser, getPayrollItems, getPayrollRuns, submitPayroll, updatePayrollItem,
} from "../../../../api/accountant/payrollApi";
import type { PayrollItem } from "../../../../api/accountant/payrollApi";
import { Printer, Pencil } from "lucide-react";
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
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [edit, setEdit] = useState<PayrollItem>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const user = useAccountantData(getFinanceUser, []);
  const runs = useAccountantData(() => getPayrollRuns(month), [month]);
  const payroll = runs.data?.find(row => row.status !== "cancelled");
  const payrollId = payroll?.id;
  const items = useAccountantData(async () => {
    if (!payrollId) return [];
    const first = await getPayrollItems(payrollId, 1, 100);
    const rows = [...first.items];
    for (let page = 2; page <= first.pagination.totalPages; page++) {
      rows.push(...(await getPayrollItems(payrollId, page, 100)).items);
    }
    return rows;
  }, [payrollId], Boolean(payrollId));
  const designation = (row: PayrollItem) => row.designation || row.staff_type;
  const roles = [...new Set(items.data?.map(designation))].filter(Boolean).sort();
  const visible = items.data?.filter(row => (!role || role === designation(row)) &&
    (row.staff_name + " " + row.staff_code).toLowerCase().includes(query.trim().toLowerCase()));
  const period = new Date(month + "-01T12:00:00").toLocaleDateString("en-IN", {month:"long", year:"numeric"});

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
    <PayrollHeader icon={CalendarRange} title="Monthly Payroll / Add Salary" sub="Generate payroll, review attendance and submit for approval.">
    <label className="grid gap-1 text-sm font-medium text-slate-700">Payroll month <input className={inputCls} type="month" value={month} max={previousMonth()} disabled={busy} onChange={event => {
      if (event.target.value) { setMonth(event.target.value); setRole(""); setQuery(""); setEdit(undefined); setError(""); }
    }} />
      <span className="text-xs font-normal text-slate-500">Only completed months. The current month opens on the 1st of next month.</span></label>
    {payroll && <div className="flex flex-wrap gap-2">
      <select aria-label="Designation" className={inputCls} value={role} disabled={busy || !!edit} onChange={e => setRole(e.target.value)}>
        <option value="">All designations</option>
        {roles.map(name => <option key={name}>{name}</option>)}
      </select>
      <input className={inputCls} type="search" placeholder="Search by name or code" aria-label="Search staff" value={query} disabled={busy || !!edit} onChange={e => setQuery(e.target.value)} />
    </div>}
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
      <div className="flex flex-wrap items-center gap-3 rounded-lg bg-blue-900 px-4 py-3 text-white print:bg-white print:text-black">
        <h2 className="mr-auto font-semibold">Staff salary for {period} {visible && <span>({visible.length})</span>}</h2>
        <div className="flex gap-2 print:hidden">
          {payroll.status === "draft" && <button className={btn} disabled={busy || !!edit || !items.data?.length} onClick={() => void save(() => submitPayroll(payroll.id))}>Submit all for approval</button>}
          {payroll.status === "submitted" && user.data?.roles.includes("admin") &&
            <button className={btn} disabled={busy} onClick={() => void save(() => approvePayroll(payroll.id))}>Approve payroll</button>}
          <button className="flex items-center gap-2 rounded-lg bg-white px-3 text-sm font-semibold text-blue-900 h-10" disabled={!visible?.length || !!edit} onClick={() => window.print()}><Printer size={16}/> Print</button>
        </div>
      </div>
      <RequestStatus {...items} />
      {visible?.length === 0 && <p className="p-6 text-center text-slate-500">No matching staff.</p>}
      <div className="grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3 print:grid-cols-2">
        {visible?.map((row, index) => <article key={row.id} className="min-w-0 break-inside-avoid overflow-hidden rounded-xl border border-slate-200 bg-white text-sm shadow-sm">
          <div className="flex items-start gap-3 bg-slate-100 p-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-900 font-bold text-white">{index+1}</span>
            <div className="min-w-0 flex-1">
              <StaffName name={row.staff_name} code={row.staff_code} />
              <p className="mt-1 text-xs text-slate-600">{designation(row)}</p>
            </div>
            <Badge text={row.attendance_reviewed ? "reviewed" : "pending"} />
          </div>
          <div className="flex flex-wrap gap-2 px-4 pt-3 text-xs font-semibold">
            <span className="rounded bg-emerald-50 px-2 py-1 text-emerald-800">Present {Number(row.present_days)}</span>
            <span className="rounded bg-rose-50 px-2 py-1 text-rose-800">Unpaid {Number(row.unpaid_days)}</span>
            <span className="rounded bg-blue-50 px-2 py-1 text-blue-800">Working days {payroll.working_days}</span>
          </div>
          <dl className="grid grid-cols-3 gap-3 p-4 tabular-nums">
            {[["Basic salary",row.basic],["Allowances",row.allowances],["Deductions",row.deductions],
              ["Extra earnings",row.additional_earnings],["Extra deductions",row.additional_deductions]].map(([label,value]) =>
              <div key={label} className="min-w-0"><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 break-words font-semibold">{money(value)}</dd></div>)}
          </dl>
          <div className="flex items-center justify-between border-t border-slate-200 p-4">
            <strong className="text-emerald-800">Net pay &nbsp; {money(row.net_pay)}</strong>
            {payroll.status === "draft" && edit?.id !== row.id && <button className={btn + " inline-flex items-center gap-2 print:hidden"} disabled={busy || !!edit} onClick={() => setEdit(row)}><Pencil size={14}/> Review</button>}
          </div>
          {edit?.id === row.id && <form key={edit.id} className={editor + " print:hidden"} onSubmit={event => {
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
        </article>)}
      </div>
    </>}
  </div>;
}
