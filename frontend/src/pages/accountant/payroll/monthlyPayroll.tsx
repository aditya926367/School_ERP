import { useState } from "react";
import {
  approvePayroll, generatePayroll, getFinanceUser, getPayrollItems, getPayrollRuns, submitPayroll, updatePayrollItem,
} from "../../../../api/payrollApi";
import type { PayrollItem } from "../../../../api/payrollApi";
import Pagination from "../../../components/common/Pagination";
import { money, todayISO } from "../feeFormat";
import { AccountantPageLoader, btn, card, Head, inputCls, RecordsTable, RequestStatus, Stat } from "../feesShared";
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

  return <div className="space-y-6 bg-slate-50 p-6">
    <Head title="Monthly Payroll" sub="Generate payroll, review attendance and submit for approval." />
    <label>Payroll month <input className={inputCls} type="month" value={month} max={previousMonth()} disabled={busy} onChange={event => {
      if (event.target.value) { setMonth(event.target.value); setPage(1); setEdit(undefined); setError(""); }
    }} /></label>
    <RequestStatus {...runs} />
    {user.error && <RequestStatus {...user} />}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {runs.data && !payroll && <form className={card + " flex flex-wrap gap-4 p-4"} onSubmit={event => {
      event.preventDefault();
      const days = Number(new FormData(event.currentTarget).get("days"));
      void save(() => generatePayroll(month, days));
    }}>
      <label>Working days <input className={inputCls} type="number" name="days" min="1" max="31" required /></label>
      <button className={btn} disabled={busy}>Generate payroll</button>
    </form>}
    {payroll && <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Status" value={payroll.status} /><Stat label="Working days" value={String(payroll.working_days)} />
        <Stat label="Net payable" value={money(payroll.net_payable)} />
      </div>
      {payroll.status === "draft" && <button className={btn} disabled={busy} onClick={() => void save(() => submitPayroll(payroll.id))}>Submit for approval</button>}
      {payroll.status === "submitted" && user.data?.roles.includes("admin") &&
        <button className={btn} disabled={busy} onClick={() => void save(() => approvePayroll(payroll.id))}>Approve payroll</button>}
      <RequestStatus {...items} />
      {items.data && <RecordsTable columns={["Staff", "Present days", "Unpaid days", "Reviewed", "Net pay", "Action"]} rows={items.data.items.map(row => ({
        id: row.id, cells: [`${row.staff_name} · ${row.staff_code}`, row.present_days, row.unpaid_days, row.attendance_reviewed ? "Yes" : "No", money(row.net_pay),
          payroll.status === "draft" ? <button className={btn} disabled={busy} onClick={() => setEdit(row)}>Review</button> : "—"],
      }))} />}
      {pagination && <Pagination currentPage={page} pageSize={limit} totalPages={pagination.totalPages} totalItems={pagination.total}
        onPageChange={value => { setPage(value); setEdit(undefined); }} onPageSizeChange={setLimit} />}
      {edit && <form key={edit.id} className={card + " flex flex-wrap items-end gap-3 p-4"} onSubmit={event => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        void save(() => updatePayrollItem(payroll.id, edit.id, {
          unpaid_days: Number(fields.get("days")), additional_earnings: String(fields.get("earnings")),
          additional_deductions: String(fields.get("deductions")), remarks: String(fields.get("remarks")), attendance_reviewed: true,
        }));
      }}>
        <h2 className="w-full font-semibold">Review {edit.staff_name}</h2>
        <label>Unpaid days <input className={inputCls} name="days" type="number" min="0" max={payroll.working_days} step="0.5" defaultValue={edit.unpaid_days} required /></label>
        <label>Additional earnings <input className={inputCls} name="earnings" type="number" min="0" step="0.01" defaultValue={edit.additional_earnings} required /></label>
        <label>Additional deductions <input className={inputCls} name="deductions" type="number" min="0" step="0.01" defaultValue={edit.additional_deductions} required /></label>
        <label>Review remarks <input className={inputCls} name="remarks" defaultValue={edit.remarks ?? ""} minLength={3} maxLength={2000} required /></label>
        <button className={btn} disabled={busy}>Save review</button>
        <button type="button" disabled={busy} onClick={() => setEdit(undefined)}>Cancel</button>
      </form>}
    </>}
  </div>;
}
