import { useRef, useState } from "react";
import { modeLabel, PAYMENT_MODES } from "../../../../api/accountantApi";
import type { PaymentMode } from "../../../../api/accountantApi";
import { getPendingSalaries, getSalaryPayments, recordSalaryPayment } from "../../../../api/payrollApi";
import type { PendingSalary } from "../../../../api/payrollApi";
import Pagination from "../../../components/common/Pagination";
import { money, todayISO } from "../feeFormat";
import { AccountantPageLoader, btn, card, Head, inputCls, RecordsTable, RequestStatus, Stat } from "../feesShared";
import { errorMessage, useAccountantData } from "../useAccountantData";

export default function SalaryPayments() {
  const [history, setHistory] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [selected, setSelected] = useState<PendingSalary>();
  const [notice, setNotice] = useState("");
  const pending = useAccountantData(async () => history ? undefined : getPendingSalaries(page, limit), [history, page, limit]);
  const paid = useAccountantData(async () => history ? getSalaryPayments(page, limit) : undefined, [history, page, limit]);
  const pagination = (history ? paid.data : pending.data)?.pagination;

  if (pending.initialLoading) return <AccountantPageLoader label="Loading salary payments" />;

  return <div className="space-y-6 bg-slate-50 p-6">
    <Head title="Salary Payments" sub="Record payments for approved payroll and review payment history." />
    <select className={inputCls} aria-label="Salary payment view" value={history ? "history" : "pending"} onChange={event => {
      setHistory(event.target.value === "history"); setPage(1); setSelected(undefined);
    }}><option value="pending">Outstanding salaries</option><option value="history">Payment history</option></select>
    {notice && <p role="status">{notice}</p>}
    <RequestStatus {...(history ? paid : pending)} />
    {pending.data && <RecordsTable columns={["Staff", "Month", "Net pay", "Paid", "Outstanding", "Action"]} rows={pending.data.salaries.map(row => ({
      id: row.payroll_item_id, cells: [`${row.staff_name} · ${row.staff_code}`, row.payroll_month.slice(0, 7), money(row.net_pay),
        money(row.paid_amount), money(row.outstanding_amount), <button className={btn} onClick={() => { setSelected(row); setNotice(""); }}>Record payment</button>],
    }))} />}
    {paid.data && <>
      <Stat label="Total paid" value={money(paid.data.summary.total_paid)} />
      <RecordsTable columns={["Payment", "Staff", "Date", "Mode", "Amount"]} rows={paid.data.payments.map(row => ({
        id: row.id, cells: [row.payment_no, row.staff_name, row.payment_date.slice(0, 10), modeLabel(row.payment_mode), money(row.amount)],
      }))} />
    </>}
    {pagination && <Pagination currentPage={page} pageSize={limit} totalPages={pagination.totalPages} totalItems={pagination.total}
      onPageChange={value => { setPage(value); setSelected(undefined); }} onPageSizeChange={setLimit} />}
    {selected && <SalaryPaymentForm key={selected.payroll_item_id} salary={selected} onSaved={amount => {
      setSelected(undefined); setNotice("Salary payment recorded."); pending.reload();
      if (page > 1 && pending.data?.salaries.length === 1 && Number(amount) === Number(selected.outstanding_amount)) {
        setPage(page - 1);
      }
    }} />}
  </div>;
}

function SalaryPaymentForm({ salary, onSaved }: { salary: PendingSalary; onSaved: (amount: string) => void }) {
  const [mode, setMode] = useState<PaymentMode>("bank_transfer");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const attempt = useRef<{ signature: string; key: string } | undefined>(undefined);

  return <form className={card + " flex flex-wrap items-end gap-4 p-4"} onSubmit={async event => {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const input = {
      payroll_item_id: salary.payroll_item_id, payment_date: String(fields.get("date")), amount: String(fields.get("amount")),
      payment_mode: mode, transaction_reference: String(fields.get("reference") ?? "").trim() || null,
    };
    const signature = JSON.stringify(input);
    if (attempt.current?.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() };
    setBusy(true);
    setError("");
    try {
      await recordSalaryPayment({ ...input, idempotency_key: attempt.current.key });
      onSaved(input.amount);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }}>
    <h2 className="w-full font-semibold">{salary.staff_name} · {salary.payroll_month.slice(0, 7)}</h2>
    <label>Amount <input className={inputCls} name="amount" type="number" min="0.01" max={salary.outstanding_amount} step="0.01" defaultValue={salary.outstanding_amount} required disabled={busy} /></label>
    <label>Date <input className={inputCls} name="date" type="date" defaultValue={todayISO()} max={todayISO()} required disabled={busy} /></label>
    <label>Mode <select className={inputCls} value={mode} onChange={event => setMode(event.target.value as PaymentMode)} disabled={busy}>
      {PAYMENT_MODES.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select></label>
    {mode !== "cash" && <label>Reference <input className={inputCls} name="reference" maxLength={120} required disabled={busy} /></label>}
    <button className={btn} disabled={busy}>{busy ? "Saving…" : "Save payment"}</button>
    {error && <p role="alert" className="w-full text-red-700">{error}</p>}
  </form>;
}
