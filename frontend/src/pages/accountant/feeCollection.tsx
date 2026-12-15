import { useRef, useState } from "react";
import Pagination from "../../components/common/Pagination";
import { collectPayment, getFeeStudents, getStudentOutstanding, PAYMENT_MODES } from "../../../api/accountantApi";
import type { FeeStudent, OutstandingInvoice, PaymentMode } from "../../../api/accountantApi";
import { money, todayISO } from "./feeFormat";
import { AccountantPageLoader, btn, card, Head, inputCls, RecordsTable, RequestStatus, Stat } from "./feesShared";
import { errorMessage, useAccountantData } from "./useAccountantData";

export default function FeeCollection() {
  const [search, setSearch] = useState("");
  const [student, setStudent] = useState<FeeStudent>();
  const [invoice, setInvoice] = useState<OutstandingInvoice>();
  const [receipt, setReceipt] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const students = useAccountantData(async () => getFeeStudents({ search, limit: 50 }), [search]);
  const outstanding = useAccountantData(async () =>
    student ? getStudentOutstanding(student.id, page, limit) : undefined, [student, page, limit]);
  const pagination = outstanding.data?.pagination;

  if (students.initialLoading) return <AccountantPageLoader label="Loading fee collection" />;

  return <div className="space-y-6 bg-slate-50 p-6">
    <Head title="Fee Collection" sub="Find a student and record a payment against an outstanding invoice." />
    <label className="block">Student name or admission number <input className={inputCls} value={search} onChange={event => setSearch(event.target.value)} /></label>
    <RequestStatus {...students} />
    {students.data && <select aria-label="Student" className={inputCls} value={student?.id ?? ""} onChange={event => {
      setStudent(students.data?.find(row => row.id === event.target.value)); setInvoice(undefined); setReceipt(""); setPage(1);
    }}>
      <option value="">Select a student</option>
      {student && !students.data.some(row => row.id === student.id) && <option value={student.id}>{student.name}</option>}
      {students.data.map(row => <option key={row.id} value={row.id}>{row.name} · {row.admission_no} · {row.class.name}</option>)}
    </select>}
    {student && <h2 className="text-lg font-semibold">{student.name} · {student.admission_no}</h2>}
    {receipt && <p role="status">Payment recorded. Receipt {receipt}.</p>}
    <RequestStatus {...outstanding} />
    {outstanding.data && <>
      <Stat label="Total outstanding" value={money(outstanding.data.summary.total_outstanding)} />
      <RecordsTable columns={["Invoice", "Due date", "Outstanding", "Action"]} rows={outstanding.data.invoices.map(row => ({
        id: row.id, cells: [row.invoice_no, row.due_date?.slice(0, 10) ?? "—", money(row.outstanding_amount),
          <button className={btn} onClick={() => { setInvoice(row); setReceipt(""); }}>Collect payment</button>],
      }))} />
    </>}
    {pagination && <Pagination currentPage={page} pageSize={limit} totalPages={pagination.totalPages} totalItems={pagination.total}
      onPageChange={value => { setPage(value); setInvoice(undefined); }} onPageSizeChange={setLimit} />}
    {student && invoice && <PaymentForm key={invoice.id} invoice={invoice} studentId={student.id} onSuccess={(receiptNo, paidAmount) => {
      setInvoice(undefined); setReceipt(receiptNo); outstanding.reload();
      if (page > 1 && outstanding.data?.invoices.length === 1 && Number(invoice.outstanding_amount) === Number(paidAmount)) setPage(page - 1);
    }} />}
  </div>;
}

// Every mode except cash needs a reference (the server rejects it otherwise)
const REFERENCE_LABELS: Record<Exclude<PaymentMode, "cash">, string> = {
  upi: "UPI transaction ID",
  bank_transfer: "Bank UTR / reference no.",
  cheque: "Cheque no.",
  card: "Card transaction / approval no.",
  dd: "Demand draft no.",
};

function PaymentForm({ invoice, studentId, onSuccess }: {
  invoice: OutstandingInvoice; studentId: string; onSuccess: (receipt: string, amount: string) => void;
}) {
  const [mode, setMode] = useState<PaymentMode>("cash");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const attempt = useRef<{ signature: string; key: string } | undefined>(undefined);
  return <form className={card + " flex flex-wrap items-end gap-4 p-4"} onSubmit={async event => {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const amount = String(fields.get("amount"));
    const reference = String(fields.get("reference") ?? "").trim();
    if (mode !== "cash" && !reference) {
      setError(`${REFERENCE_LABELS[mode]} is required for ${PAYMENT_MODES.find(option => option.value === mode)?.label ?? mode} payments.`);
      return;
    }
    const input = {
      student_id: studentId, payment_date: String(fields.get("date")), amount,
      payment_mode: mode, transaction_reference: mode === "cash" ? reference || null : reference,
      allocations: [{ invoice_id: invoice.id, amount }],
    };
    const signature = JSON.stringify(input);
    if (attempt.current?.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() };
    setBusy(true);
    setError("");
    try {
      const result = await collectPayment({ ...input, idempotency_key: attempt.current.key });
      onSuccess(result.payment.receipt_no, amount);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }}>
    <p className="w-full font-semibold">{invoice.invoice_no}</p>
    <label>Amount <input className={inputCls} name="amount" type="number" min="0.01" max={invoice.outstanding_amount} step="0.01" defaultValue={invoice.outstanding_amount} required disabled={busy} /></label>
    <label>Date <input className={inputCls} name="date" type="date" defaultValue={todayISO()} max={todayISO()} required disabled={busy} /></label>
    <label>Payment mode <select className={inputCls} value={mode} onChange={event => setMode(event.target.value as PaymentMode)} disabled={busy}>
      {PAYMENT_MODES.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select></label>
    {mode !== "cash" && <label>{REFERENCE_LABELS[mode]} * <input key={mode} className={inputCls} name="reference" maxLength={120} required
      pattern=".*\S.*" title="Enter the transaction reference" disabled={busy} /></label>}
    <button className={btn} disabled={busy}>{busy ? "Saving…" : "Record payment"}</button>
    {error && <p role="alert" className="w-full text-red-700">{error}</p>}
  </form>;
}
