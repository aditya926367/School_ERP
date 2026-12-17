import { DataTable as RecordsTable, EmptyState } from "../../components/common/ErpUI";
import { useRef, useState } from "react";
import Pagination from "../../components/common/Pagination";
import { getFeeOptions } from "../../../api/accountant/feeApi";
import { collectPayment, getFeeStudents, getStudentOutstanding, PAYMENT_MODES } from "../../../api/accountant/accountantApi";
import type { FeeStudent, OutstandingInvoice, PaymentMode } from "../../../api/accountant/accountantApi";
import { money, todayISO } from "./feeFormat";
import { FaSearch, FaUserGraduate, FaFileInvoiceDollar } from "react-icons/fa";
import { AccountantPageLoader, btn, card, Head, inputCls as baseInput, LongId, RequestStatus } from "./feesShared";
import { errorMessage, useAccountantData } from "./useAccountantData";

const inputCls = baseInput + " mt-2 block w-full min-w-0 font-normal text-slate-900 focus:ring-2 focus:ring-indigo-100";

export default function FeeCollection() {
  const options = useAccountantData(getFeeOptions, []);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const sections = options.data?.classes.find(item => item.id === classId)?.sections ?? [];
  const [search, setSearch] = useState("");
  const [student, setStudent] = useState<FeeStudent>();
  const [invoice, setInvoice] = useState<OutstandingInvoice>();
  const [receipt, setReceipt] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const students = useAccountantData(() => getFeeStudents({
    class_id: classId || undefined, section_id: sectionId || undefined, search, limit: 200,
  }), [classId, sectionId, search]);
  function resetSelection() {
    setStudent(undefined);
    setInvoice(undefined);
    setReceipt("");
    setPage(1);
  }
  const outstanding = useAccountantData(async () =>
    student ? getStudentOutstanding(student.id, page, limit) : undefined, [student, page, limit]);
  const pagination = outstanding.data?.pagination;

  if (students.initialLoading) return <AccountantPageLoader label="Loading fee collection" />;

  return <div className="min-h-[70vh] space-y-5 bg-slate-50 p-3 sm:p-6">
    <Head title="Fee Collection" sub="Find a student and record a payment against an outstanding invoice." />
    <div className="grid items-start gap-3 xl:grid-cols-[300px_minmax(0,1fr)]">
    <section className={card + " overflow-hidden"}>
      <h2 className="section-bar flex items-center gap-3 bg-gradient-to-r from-[#27348b] to-indigo-600 px-5 py-4 font-semibold text-white">
        <FaUserGraduate aria-hidden="true" /> Find a student
      </h2>
      <div className="grid gap-4 p-5 text-sm font-medium text-slate-700 md:grid-cols-2 xl:grid-cols-1">
        <label className="min-w-0">Class
          <select className={inputCls} value={classId} disabled={!options.data} onChange={event => {
            setClassId(event.target.value);
            setSectionId("");
            setSearch("");
            resetSelection();
          }}>
            <option value="">All classes</option>
            {options.data?.classes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="min-w-0">Section
          <select className={inputCls + " disabled:bg-slate-50"} value={sectionId} disabled={!sections.length} onChange={event => {
            setSectionId(event.target.value);
            setSearch("");
            resetSelection();
          }}>
            <option value="">All sections</option>
            {sections.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="relative">Student name or admission number
          <FaSearch aria-hidden="true" className="absolute bottom-3.5 left-3 text-slate-400" />
          <input type="search" className={inputCls + " pl-9"} placeholder="Search within results" maxLength={100} value={search} onChange={event => {
            setSearch(event.target.value);
            resetSelection();
          }} />
        </label>
        <label className="min-w-0">Student
          <select aria-label="Student" disabled={!students.data} className={inputCls} value={student?.id ?? ""} onChange={event => {
            setStudent(students.data?.find(row => row.id === event.target.value));
            setInvoice(undefined);
            setReceipt("");
            setPage(1);
          }}>
            <option value="">{students.loading ? "Searching…" : "Select a student"}</option>
            {student && !students.data?.some(row => row.id === student.id) && <option value={student.id}>{student.name}</option>}
            {students.data?.map(row => <option key={row.id} value={row.id}>{row.name} · {row.admission_no} · {row.class.name} {row.section?.name}</option>)}
          </select>
        </label>
      </div>
      {options.error && <div className="px-5 pb-4"><RequestStatus {...options} /></div>}
      {students.error && <div className="px-5 pb-4"><RequestStatus {...students} /></div>}
      {students.data?.length === 200 && <p className="px-5 pb-4 text-sm text-slate-600">Showing the first 200 matches. Narrow your search to find more students.</p>}
      {!students.loading && students.data?.length === 0 && <p className="px-5 pb-4 text-sm text-amber-800">No students found. Try another name or admission number.</p>}
    </section>
    <div className="min-w-0 space-y-3">
    {!student && <div className={card}><EmptyState>Select a student to view invoices and record a payment.</EmptyState></div>}
    {student && <section className={card + " grid overflow-hidden sm:grid-cols-3"}>
      <div className="bg-indigo-50 p-5">
        <h2 className="text-lg font-bold text-indigo-950">{student.name}</h2>
        <p className="text-sm text-indigo-700">Admission no. {student.admission_no}</p>
      </div>
      <div className="bg-sky-50 p-5 text-sky-900">
        <p className="text-sm">Class</p>
        <p className="text-lg font-bold">{student.class.name}</p>
      </div>
      <div className="bg-rose-50 p-5 text-rose-800">
        <p className="text-sm">Total outstanding</p>
        <p className="text-xl font-bold tabular-nums">{outstanding.data ? money(outstanding.data.summary.total_outstanding) : "—"}</p>
      </div>
    </section>}
    {receipt && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 font-medium text-emerald-800">Payment recorded. Receipt {receipt}.</p>}
    <RequestStatus {...outstanding} />
    {outstanding.data && <>
      <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900"><FaFileInvoiceDollar aria-hidden="true" className="text-indigo-600" /> Outstanding invoices</h2>
      <RecordsTable columns={["Invoice", "Due date", "Outstanding", "Action"]} rows={outstanding.data.invoices.map(row => ({
        id: row.id, cells: [<LongId value={row.invoice_no} />, row.due_date?.slice(0, 10) ?? "—", money(row.outstanding_amount),
          <button className={btn + " finance-action whitespace-nowrap"} onClick={() => { setInvoice(row); setReceipt(""); }}>Collect payment</button>],
      }))} />
    </>}
    {pagination && <Pagination numbered currentPage={page} pageSize={limit} totalPages={pagination.totalPages} totalItems={pagination.total}
      onPageChange={value => { setPage(value); setInvoice(undefined); }} onPageSizeChange={setLimit} />}
    {student && invoice && <PaymentForm key={invoice.id} invoice={invoice} studentId={student.id} onSuccess={(receiptNo, paidAmount) => {
      setInvoice(undefined); setReceipt(receiptNo); outstanding.reload();
      if (page > 1 && outstanding.data?.invoices.length === 1 && Number(invoice.outstanding_amount) === Number(paidAmount)) setPage(page - 1);
    }} onCancel={() => setInvoice(undefined)} />}
    </div>
    </div>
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

function PaymentForm({ invoice, studentId, onSuccess, onCancel }: {
  invoice: OutstandingInvoice; studentId: string; onSuccess: (receipt: string, amount: string) => void; onCancel: () => void;
}) {
  const [mode, setMode] = useState<PaymentMode>("cash");
  // Checked while typing: the server also rejects an amount above the outstanding balance
  const [amountText, setAmountText] = useState(String(invoice.outstanding_amount));
  const amountValue = Number(amountText);
  const outstandingValue = Number(invoice.outstanding_amount);
  const amountError = amountText.trim() === "" ? "Enter the amount."
    : !Number.isFinite(amountValue) || amountValue <= 0 ? "Amount must be more than ₹0."
    : Math.round(amountValue * 100) > Math.round(outstandingValue * 100) ? `Amount cannot be more than the outstanding ${money(outstandingValue)}.`
    : !/^\d+(\.\d{1,2})?$/.test(amountText.trim()) ? "Use at most 2 decimal places."
    : "";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const attempt = useRef<{ signature: string; key: string } | undefined>(undefined);
  return <form className={card + " grid items-end gap-4 p-5 text-sm font-medium text-slate-700 sm:grid-cols-2 xl:grid-cols-3 [&>label]:min-w-0"} onSubmit={async event => {
    event.preventDefault();
    if (busy || amountError) return;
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
    <h2 className="col-span-full border-b border-slate-100 pb-3 text-lg font-semibold text-indigo-900">Payment for invoice {invoice.invoice_no}</h2>
    <label>Amount <input className={inputCls + (amountError ? " border-red-400" : "")} name="amount" type="number" min="0.01" max={invoice.outstanding_amount} step="0.01"
      value={amountText} onChange={event => setAmountText(event.target.value)} required disabled={busy}
      aria-invalid={!!amountError} aria-describedby="amount-help" />
      <span id="amount-help" className={"mt-1 block text-xs " + (amountError ? "text-red-700" : "text-slate-500")}>
        {amountError || `Outstanding: ${money(outstandingValue)}`}</span></label>
    <label>Date <input className={inputCls} name="date" type="date" defaultValue={todayISO()} max={todayISO()} required disabled={busy} /></label>
    <label>Payment mode <select className={inputCls} value={mode} onChange={event => setMode(event.target.value as PaymentMode)} disabled={busy}>
      {PAYMENT_MODES.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select></label>
    {mode !== "cash" && <label>{REFERENCE_LABELS[mode]} * <input key={mode} className={inputCls} name="reference" maxLength={120} required
      pattern=".*\S.*" title="Enter the transaction reference" disabled={busy} /></label>}
    <div className="flex gap-2">
      <button className={btn + " finance-action disabled:cursor-not-allowed disabled:opacity-60"} disabled={busy || !!amountError}>{busy ? "Saving…" : "Record payment"}</button>
      <button type="button" onClick={onCancel} disabled={busy}
        className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">Cancel</button>
    </div>
    {error && <p role="alert" className="w-full text-red-700">{error}</p>}
  </form>;
}
