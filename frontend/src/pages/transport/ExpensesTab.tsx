// Bus expenses other than daily fuel: tyre, puncture, engine oil, battery, service ... with the bill
import { useState } from "react";
import type { FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import Pagination from "../../components/common/Pagination";
import {
  categoryLabel, createTransportExpense, deleteTransportExpense, EXPENSE_CATEGORIES, getTransportExpenses,
} from "../../../api/accountant/transportApi";
import type { ExpenseCategory, ReceiptUpload, Vehicle } from "../../../api/accountant/transportApi";
import { money, todayISO } from "../accountant/feeFormat";
import { RecordsTable, RequestStatus, Stat } from "../accountant/feesShared";
import { errorMessage, useAccountantData } from "../accountant/useAccountantData";
import { BusSelect, Field, Modal, ReceiptInput, ReceiptLink } from "./shared";
import { btn, dangerBtn, ghostBtn, inputCls, km, monthStart, numberOrNull, textOrNull } from "./utils";

function ExpenseForm({ buses, onDone, onClose }: { buses: Vehicle[]; onDone: (message: string) => void; onClose: () => void }) {
  const active = buses.filter((b) => b.status === "active");
  const [vehicleId, setVehicleId] = useState(active.length === 1 ? active[0]!.id : "");
  const [date, setDate] = useState(todayISO());
  const [category, setCategory] = useState<ExpenseCategory>("tyre");
  const [amount, setAmount] = useState("");
  const [vendor, setVendor] = useState("");
  const [billNo, setBillNo] = useState("");
  const [odometer, setOdometer] = useState("");
  const [description, setDescription] = useState("");
  const [receipt, setReceipt] = useState<ReceiptUpload | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bus = buses.find((b) => b.id === vehicleId);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await createTransportExpense({
        vehicle_id: vehicleId,
        expense_date: date,
        category,
        amount: Number(amount),
        vendor: textOrNull(vendor),
        bill_no: textOrNull(billNo),
        description: textOrNull(description),
        odometer_km: numberOrNull(odometer),
        receipt,
      });
      onDone(`${categoryLabel(category)} expense of ${money(amount)} saved for bus ${bus?.bus_no}.`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title="Add bus expense" onClose={onClose}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <Field label="Bus *"><BusSelect buses={active} value={vehicleId} disabled={busy} onChange={setVehicleId} /></Field>
        <Field label="Date *">
          <input className={inputCls} type="date" required max={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Type of expense *">
          <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} disabled={busy}>
            {EXPENSE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </Field>
        <Field label="Amount (₹) *">
          <input className={inputCls} type="number" min={0.01} step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Shop / vendor">
          <input className={inputCls} maxLength={150} value={vendor} onChange={(e) => setVendor(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Bill / slip number">
          <input className={inputCls} maxLength={80} value={billNo} onChange={(e) => setBillNo(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Odometer (km)" hint={bus?.last_closing_km ? `Last daily log: ${km(bus.last_closing_km)}` : undefined}>
          <input className={inputCls} type="number" min={0} step="0.1" value={odometer} onChange={(e) => setOdometer(e.target.value)} disabled={busy} />
        </Field>
        <div className="sm:col-span-2"><ReceiptInput value={receipt} onChange={setReceipt} disabled={busy} /></div>
        <div className="sm:col-span-2">
          <Field label="Details">
            <textarea className={inputCls + " h-auto py-2"} rows={2} maxLength={1000} placeholder="e.g. Rear left tyre replaced" value={description} onChange={(e) => setDescription(e.target.value)} disabled={busy} />
          </Field>
        </div>
        {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
        <div className="flex gap-2 sm:col-span-2">
          <button className={btn + " disabled:opacity-60"} disabled={busy || !vehicleId}>{busy ? "Saving…" : "Save expense"}</button>
          <button type="button" className={ghostBtn} onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

export default function ExpensesTab({ buses, onChanged }: { buses: Vehicle[]; onChanged: (message: string) => void }) {
  const today = todayISO();
  const [vehicleId, setVehicleId] = useState("");
  const [category, setCategory] = useState<ExpenseCategory | "">("");
  const [from, setFrom] = useState(monthStart(today));
  const [to, setTo] = useState(today);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const expenses = useAccountantData(
    () => getTransportExpenses({
      vehicle_id: vehicleId || undefined, category: category || undefined,
      from_date: from || undefined, to_date: to || undefined, page, limit,
    }),
    [vehicleId, category, from, to, page, limit],
  );

  async function remove(id: string, label: string) {
    if (!window.confirm(`Delete ${label}? Its bill is deleted too.`)) return;
    setBusyId(id);
    setError("");
    try {
      await deleteTransportExpense(id);
      expenses.reload();
      onChanged(`Deleted ${label}.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId("");
    }
  }

  const data = expenses.data;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Bus"><BusSelect buses={buses} value={vehicleId} allowEmpty emptyLabel="All buses" onChange={(v) => { setVehicleId(v); setPage(1); }} /></Field>
        <Field label="Type">
          <select className={inputCls} value={category} onChange={(e) => { setCategory(e.target.value as ExpenseCategory | ""); setPage(1); }}>
            <option value="">All types</option>
            {EXPENSE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </Field>
        <Field label="From"><input className={inputCls} type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} /></Field>
        <Field label="To"><input className={inputCls} type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} /></Field>
        <button className={btn + " ml-auto inline-flex items-center gap-2 disabled:opacity-60"} disabled={!buses.some((b) => b.status === "active")} onClick={() => setAdding(true)}>
          <Plus size={16} /> Add expense
        </button>
      </div>

      {data && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Stat label="Total of these expenses" value={money(data.totals.amount)} tone="text-rose-700" />
          <Stat label="Entries" value={String(data.pagination.total)} />
        </div>
      )}
      <RequestStatus {...expenses} />
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {data && (
        <RecordsTable
          columns={["Date", "Bus", "Type", "Amount", "Vendor / bill", "Details", "Bill", "Action"]}
          rows={data.records.map((row) => ({
            id: row.id,
            cells: [
              <span className="whitespace-nowrap">{row.expense_date}</span>,
              <span className="whitespace-nowrap font-medium">Bus {row.bus_no} · {row.bus_name}</span>,
              <span className="inline-block whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">{categoryLabel(row.category)}</span>,
              <strong className="whitespace-nowrap tabular-nums">{money(row.amount)}</strong>,
              <span className="block max-w-[12rem] truncate" title={[row.vendor, row.bill_no].filter(Boolean).join(" · ")}>
                {[row.vendor, row.bill_no && `#${row.bill_no}`].filter(Boolean).join(" · ") || "—"}
              </span>,
              <span className="block max-w-[16rem] truncate" title={row.description ?? undefined}>
                {row.description ?? "—"}{row.odometer_km ? ` (at ${km(row.odometer_km)})` : ""}
              </span>,
              <ReceiptLink fileId={row.receipt_file_id} fileName={row.receipt_file_name} />,
              <button className={dangerBtn + " inline-flex items-center gap-1"} disabled={busyId === row.id}
                onClick={() => remove(row.id, `the ${categoryLabel(row.category).toLowerCase()} expense of ${money(row.amount)} (bus ${row.bus_no}, ${row.expense_date})`)}>
                <Trash2 size={14} /> Delete
              </button>,
            ],
          }))}
        />
      )}
      {data && data.pagination.total > 0 && (
        <Pagination currentPage={page} pageSize={limit} totalPages={data.pagination.totalPages} totalItems={data.pagination.total}
          onPageChange={setPage} onPageSizeChange={(size) => { setLimit(size); setPage(1); }} />
      )}

      {adding && (
        <ExpenseForm buses={buses} onClose={() => setAdding(false)}
          onDone={(message) => { setAdding(false); expenses.reload(); onChanged(message); }} />
      )}
    </div>
  );
}
