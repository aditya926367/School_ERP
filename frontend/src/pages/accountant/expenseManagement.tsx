import Pagination from "../../components/common/Pagination";
import { DataTable as RecordsTable, KpiCard as Stat, ReportToolbar, StatusBadge } from "../../components/common/ErpUI";
import DotsLoader from "../../components/common/DotsLoader";
// Accountant (and Admin) > Expense Management
// Record school expenses; they become "outflow" on the Dashboard and Finance Reports once paid.
// Flow: accountant creates a draft -> submits -> admin approves -> accountant records the payment.
// Admins also see Approve / Cancel. Backend: api/expenseApi.ts
import { useState } from "react";
import type { FormEvent } from "react";
import { PAYMENT_MODES } from "../../../api/accountant/accountantApi";
import type { PaymentMode } from "../../../api/accountant/accountantApi";
import {
  approveExpense,
  cancelExpense,
  createExpense,
  EXPENSE_STATUSES,
  getExpenses,
  getExpenseSummary,
  payExpense,
  submitExpense,
  updateExpense,
} from "../../../api/accountant/expenseApi";
import type { Expense, ExpenseFields, ExpenseStatus } from "../../../api/accountant/expenseApi";
import { money, todayISO } from "./feeFormat";
import { AccountantPageLoader, btn, Head, inputCls, LongId, RequestStatus } from "./feesShared";
import { errorMessage, useAccountantData } from "./useAccountantData";

const outlineBtn = "h-9 rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50";

const STATUS_STYLE: Record<ExpenseStatus, string> = {
  draft: "bg-gray-100 text-gray-700",
  submitted: "bg-amber-50 text-amber-700",
  approved: "bg-blue-50 text-blue-700",
  paid: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-red-50 text-red-700",
};

const statusLabel = (status: ExpenseStatus) => EXPENSE_STATUSES.find((s) => s.value === status)?.label ?? status;
const modeLabel = (mode: string | null) => PAYMENT_MODES.find((m) => m.value === mode)?.label ?? mode ?? "";
const day = (iso: string | null) => (iso ? iso.slice(0, 10) : "");

// Admin sees Approve / Cancel (the backend checks the role again)
const isAdminUser = () => localStorage.getItem("role") === "admin";

type Dialog =
  | { kind: "form"; expense?: Expense }
  | { kind: "pay"; expense: Expense }
  | { kind: "cancel"; expense: Expense };

const emptyFields = (): ExpenseFields => ({ expense_date: todayISO(), category: "", payee: "", description: "", amount: "" });

function ExpenseForm({ expense, onDone, onClose }: { expense?: Expense; onDone: () => void; onClose: () => void }) {
  const [fields, setFields] = useState<ExpenseFields>(() =>
    expense
      ? { expense_date: day(expense.expense_date), category: expense.category, payee: expense.payee ?? "", description: expense.description ?? "", amount: expense.amount }
      : emptyFields()
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof ExpenseFields) => (value: string) => setFields((f) => ({ ...f, [key]: value }));

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const input = { ...fields, payee: fields.payee?.trim() ? fields.payee.trim() : null };
    try {
      if (expense) await updateExpense(expense.id, input);
      else await createExpense(input);
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <h2 className="text-lg font-bold text-gray-900">{expense ? `Edit ${expense.expense_no}` : "New expense"}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium text-gray-700">Expense date
          <input type="date" required max={todayISO()} value={fields.expense_date} onChange={(e) => set("expense_date")(e.target.value)} className={`${inputCls} mt-1 w-full`} />
        </label>
        <label className="text-sm font-medium text-gray-700">Amount (₹)
          <input type="number" required min="0.01" step="0.01" value={fields.amount} onChange={(e) => set("amount")(e.target.value)} className={`${inputCls} mt-1 w-full`} />
        </label>
        <label className="text-sm font-medium text-gray-700">Category
          <input required minLength={2} maxLength={100} placeholder="e.g. Electricity, Maintenance" value={fields.category} onChange={(e) => set("category")(e.target.value)} className={`${inputCls} mt-1 w-full`} />
        </label>
        <label className="text-sm font-medium text-gray-700">Paid to (optional)
          <input maxLength={180} value={fields.payee ?? ""} onChange={(e) => set("payee")(e.target.value)} className={`${inputCls} mt-1 w-full`} />
        </label>
      </div>
      <label className="block text-sm font-medium text-gray-700">Description
        <textarea required minLength={3} maxLength={5000} rows={3} value={fields.description} onChange={(e) => set("description")(e.target.value)}
          className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-600" />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} disabled={busy} className={outlineBtn}>Cancel</button>
        <button className={btn + " finance-action"} disabled={busy}>{busy ? <DotsLoader size="sm" tone="inherit" label="Saving" /> : expense ? "Save changes" : "Save as draft"}</button>
      </div>
    </form>
  );
}

function PayForm({ expense, onDone, onClose }: { expense: Expense; onDone: () => void; onClose: () => void }) {
  const [date, setDate] = useState(todayISO());
  const [mode, setMode] = useState<PaymentMode>("cash");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pay(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await payExpense(expense.id, { payment_date: date, payment_mode: mode, reference_no: reference.trim() || null });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={pay} className="space-y-4">
      <h2 className="text-lg font-bold text-gray-900">Record payment</h2>
      <p className="text-sm text-gray-600">{expense.expense_no} · {expense.category} · <strong>{money(expense.amount)}</strong></p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium text-gray-700">Payment date
          <input type="date" required min={day(expense.expense_date)} max={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} className={`${inputCls} mt-1 w-full`} />
        </label>
        <label className="text-sm font-medium text-gray-700">Payment mode
          <select value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)} className={`${inputCls} mt-1 w-full`}>
            {PAYMENT_MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </label>
      </div>
      <label className="block text-sm font-medium text-gray-700">Reference no.{mode === "cash" ? " (optional)" : ""}
        <input required={mode !== "cash"} maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} className={`${inputCls} mt-1 w-full`} />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} disabled={busy} className={outlineBtn}>Cancel</button>
        <button className={btn + " finance-action"} disabled={busy}>{busy ? <DotsLoader size="sm" tone="inherit" label="Saving" /> : "Record payment"}</button>
      </div>
    </form>
  );
}

function CancelForm({ expense, onDone, onClose }: { expense: Expense; onDone: () => void; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function cancel(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await cancelExpense(expense.id, reason.trim());
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={cancel} className="space-y-4">
      <h2 className="text-lg font-bold text-gray-900">Cancel {expense.expense_no}</h2>
      <label className="block text-sm font-medium text-gray-700">Reason
        <textarea required minLength={3} maxLength={2000} rows={3} value={reason} onChange={(e) => setReason(e.target.value)}
          className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-600" />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} disabled={busy} className={outlineBtn}>Back</button>
        <button className="h-10 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60" disabled={busy}>
          {busy ? <DotsLoader size="sm" tone="inherit" label="Saving" /> : "Cancel expense"}
        </button>
      </div>
    </form>
  );
}

export default function ExpenseManagement() {
  const isAdmin = isAdminUser();
  const [status, setStatus] = useState<ExpenseStatus | "">("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialog>();
  const [rowBusy, setRowBusy] = useState("");
  const [notice, setNotice] = useState("");

  const list = useAccountantData(() => getExpenses({ status: status || undefined, search: search.trim() || undefined, page }), [status, search, page]);
  const summary = useAccountantData(() => getExpenseSummary({}), []);
  const reloadAll = () => { list.reload(); summary.reload(); };

  async function rowAction(expense: Expense, action: () => Promise<unknown>, done: string) {
    setRowBusy(expense.id);
    setNotice("");
    try {
      await action();
      setNotice(done);
      reloadAll();
    } catch (err) {
      setNotice(errorMessage(err));
    } finally {
      setRowBusy("");
    }
  }

  const finish = (message: string) => () => { setDialog(undefined); setNotice(message); reloadAll(); };

  if (list.initialLoading) return <AccountantPageLoader label="Loading expenses" />;

  const totals = summary.data?.summary;
  const expenses = list.data?.expenses ?? [];
  const pagination = list.data?.pagination;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <Head
        title="Expense Management"
        sub="Record school expenses. Paid expenses count as outflow in the Dashboard and Finance Reports."

      />

      {totals && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Paid" value={money(totals.total_paid)} tone="text-emerald-700" />
          <Stat label="Approved, not paid" value={money(totals.total_approved)} tone="text-blue-700" />
          <Stat label="Waiting for approval" value={money(totals.total_submitted)} tone="text-amber-700" />
          <Stat label="Drafts" value={money(totals.total_draft)} />
        </div>
      )}

      <ReportToolbar>
        <label className="text-sm font-medium text-gray-700">Status
          <select value={status} onChange={(e) => { setStatus(e.target.value as ExpenseStatus | ""); setPage(1); }} className={`${inputCls} mt-1 block w-48`}>
            <option value="">All</option>
            {EXPENSE_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-gray-700">Search
          <input value={search} maxLength={120} placeholder="Expense no, category, payee…" onChange={(e) => { setSearch(e.target.value); setPage(1); }} className={`${inputCls} mt-1 block w-64`} />
        </label>
        <div className="ml-auto"><button type="button" className={btn + " finance-action"} onClick={() => setDialog({ kind: "form" })}>+ New expense</button></div>
      </ReportToolbar>

      {notice && <p role="status" className="rounded-lg bg-blue-50 px-4 py-2 text-sm text-blue-800">{notice}</p>}
      <RequestStatus loading={list.loading} error={list.error} reload={list.reload} />

      {list.data && <RecordsTable
        columns={["Expense no.", "Date", "Category", "Paid to", "Amount", "Status", "Action"]}
        rows={expenses.map((e) => ({
          id: e.id,
          cells: [
            <LongId value={e.expense_no} className="font-medium text-gray-900" />,
            day(e.expense_date),
            <span>{e.category}<span className="block text-xs text-gray-500">{e.description}</span></span>,
            e.payee ?? "—",
            <span className="font-semibold">{money(e.amount)}</span>,
            <span>
              <StatusBadge className={STATUS_STYLE[e.status]}>{statusLabel(e.status)}</StatusBadge>
              {e.status === "paid" && <span className="mt-1 block text-xs text-gray-500">{day(e.payment_date)} · {modeLabel(e.payment_mode)}{e.reference_no ? ` · ${e.reference_no}` : ""}</span>}
            </span>,
            <div className="flex flex-wrap justify-end gap-2">
              {e.status === "draft" && <>
                <button type="button" className={outlineBtn + " finance-action edit"} disabled={rowBusy === e.id} onClick={() => setDialog({ kind: "form", expense: e })}>Edit</button>
                <button type="button" className={outlineBtn + " finance-action"} disabled={rowBusy === e.id}
                  onClick={() => rowAction(e, () => submitExpense(e.id), `${e.expense_no} sent to the admin for approval.`)}>Submit</button>
              </>}
              {e.status === "submitted" && isAdmin &&
                <button type="button" className={outlineBtn + " finance-action"} disabled={rowBusy === e.id}
                  onClick={() => rowAction(e, () => approveExpense(e.id), `${e.expense_no} approved.`)}>Approve</button>}
              {e.status === "submitted" && !isAdmin && <span className="text-xs text-gray-500">Waiting for admin</span>}
              {e.status === "approved" &&
                <button type="button" className={outlineBtn + " finance-action"} disabled={rowBusy === e.id} onClick={() => setDialog({ kind: "pay", expense: e })}>Pay</button>}
              {isAdmin && e.status !== "paid" && e.status !== "cancelled" &&
                <button type="button" className={outlineBtn + " finance-action reject"} disabled={rowBusy === e.id} onClick={() => setDialog({ kind: "cancel", expense: e })}>Cancel</button>}
            </div>,
          ],
        }))}
      />}

      {pagination && <Pagination numbered currentPage={page} pageSize={pagination.limit} totalPages={pagination.totalPages}
        totalItems={pagination.total} onPageChange={setPage} />}

      {dialog && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            {dialog.kind === "form" && <ExpenseForm expense={dialog.expense} onClose={() => setDialog(undefined)}
              onDone={finish(dialog.expense ? "Expense updated." : "Expense saved as draft. Submit it for admin approval.")} />}
            {dialog.kind === "pay" && <PayForm expense={dialog.expense} onClose={() => setDialog(undefined)} onDone={finish("Payment recorded.")} />}
            {dialog.kind === "cancel" && <CancelForm expense={dialog.expense} onClose={() => setDialog(undefined)} onDone={finish("Expense cancelled.")} />}
          </div>
        </div>
      )}
    </div>
  );
}
