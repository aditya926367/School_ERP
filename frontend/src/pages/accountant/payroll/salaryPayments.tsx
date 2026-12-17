import DotsLoader from "../../../components/common/DotsLoader";
import { Banknote, CircleCheck, Clock3, History, WalletCards } from "lucide-react";
import { editor, Metrics, pageStyle, PayrollHeader, PayrollTable, StaffName } from "./PayrollUI";
import { useRef, useState } from "react";
import { modeLabel, PAYMENT_MODES } from "../../../../api/accountant/accountantApi";
import type { PaymentMode } from "../../../../api/accountant/accountantApi";
import { getPendingSalaries, getSalaryPayments, recordSalaryPayment } from "../../../../api/accountant/payrollApi";
import type { PendingSalary } from "../../../../api/accountant/payrollApi";
import Pagination from "../../../components/common/Pagination";
import { money, todayISO } from "../feeFormat";
import { AccountantPageLoader, btn, inputCls, LongId, RequestStatus } from "../feesShared";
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

  return <div className={pageStyle}>
    <PayrollHeader icon={WalletCards} title="Salary Payments" sub="Record payments for approved payroll and review payment history." />
    <div role="group" aria-label="Salary payment view" className="inline-flex flex-wrap gap-1 rounded-xl border border-indigo-100 bg-white p-1 shadow-sm">
      {["Outstanding salaries", "Payment history"].map((label, index) => (
        <button key={label} aria-pressed={history === Boolean(index)}
          className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-indigo-50 aria-pressed:bg-indigo-800 aria-pressed:text-white"
          onClick={() => {
            if (history === Boolean(index)) return;
            setHistory(Boolean(index)); setPage(1); setSelected(undefined); setNotice("");
          }}>{label}</button>
      ))}
    </div>
    {notice && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-900">{notice}</p>}
    <RequestStatus {...(history ? paid : pending)} />
    {pending.data && <Metrics items={[
      { label: "Outstanding salaries", value: pending.data.pagination.total, icon: Clock3, tone: "amber" },
      { label: "Paid on this page", value: money(pending.data.salaries.reduce((sum, row) => sum + Number(row.paid_amount), 0)), icon: CircleCheck, tone: "green" },
      { label: "Due on this page", value: money(pending.data.salaries.reduce((sum, row) => sum + Number(row.outstanding_amount), 0)), icon: Banknote, tone: "rose" },
    ]} />}
    {pending.data && <PayrollTable columns={["Staff", "Month", "Net pay", "Paid", "Outstanding", "Action"]} rows={pending.data.salaries.map(row => ({
      id: row.payroll_item_id, cells: [<StaffName name={row.staff_name} code={row.staff_code} />, row.payroll_month.slice(0, 7), money(row.net_pay),
        <span className="text-emerald-800">{money(row.paid_amount)}</span>, <strong className="text-rose-800">{money(row.outstanding_amount)}</strong>, <button className={btn} onClick={() => { setSelected(row); setNotice(""); }}>Record payment</button>],
    }))} />}
    {paid.data && <>
      <Metrics items={[
        { label: "Payments recorded", value: paid.data.pagination.total, icon: History, tone: "blue" },
        { label: "Total paid", value: money(paid.data.summary.total_paid), icon: CircleCheck, tone: "green" },
      ]} />
      <PayrollTable columns={["Payment", "Staff", "Date", "Mode", "Amount"]} rows={paid.data.payments.map(row => ({
        id: row.id, cells: [<LongId value={row.payment_no} />, row.staff_name, row.payment_date.slice(0, 10), <span className="rounded-full bg-violet-50 px-3 py-1 text-violet-900">{modeLabel(row.payment_mode)}</span>, <strong className="text-emerald-800">{money(row.amount)}</strong>],
      }))} />
    </>}
    {pagination && <Pagination currentPage={page} pageSize={limit} totalPages={pagination.totalPages} totalItems={pagination.total}
      onPageChange={value => { setPage(value); setSelected(undefined); }} onPageSizeChange={setLimit} />}
    {selected && <SalaryPaymentForm key={selected.payroll_item_id} salary={selected} onCancel={() => setSelected(undefined)} onSaved={amount => {
      setSelected(undefined); setNotice("Salary payment recorded."); pending.reload();
      if (page > 1 && pending.data?.salaries.length === 1 && Number(amount) === Number(selected.outstanding_amount)) {
        setPage(page - 1);
      }
    }} />}
  </div>;
}

function SalaryPaymentForm({ salary, onSaved, onCancel }: { salary: PendingSalary; onCancel: () => void; onSaved: (amount: string) => void }) {
  const [mode, setMode] = useState<PaymentMode>("bank_transfer");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const attempt = useRef<{ signature: string; key: string } | undefined>(undefined);

  return <form className={editor} onSubmit={async event => {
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
    <label>Amount (₹) <input autoFocus className={inputCls} name="amount" type="number" min="0.01" max={salary.outstanding_amount} step="0.01" defaultValue={salary.outstanding_amount} required disabled={busy} /></label>
    <label>Date <input className={inputCls} name="date" type="date" defaultValue={todayISO()} max={todayISO()} required disabled={busy} /></label>
    <label>Mode <select className={inputCls} value={mode} onChange={event => setMode(event.target.value as PaymentMode)} disabled={busy}>
      {PAYMENT_MODES.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select></label>
    {mode !== "cash" && <label>Reference <input className={inputCls} name="reference" maxLength={120} required disabled={busy} /></label>}
    <button className={btn} disabled={busy}>{busy ? <DotsLoader size="sm" tone="inherit" label="Saving" /> : "Save payment"}</button>
    <button type="button" className="h-10 rounded-lg border border-slate-300 px-4" onClick={onCancel} disabled={busy}>Cancel</button>
    {error && <p role="alert" className="w-full text-red-700">{error}</p>}
  </form>;
}
