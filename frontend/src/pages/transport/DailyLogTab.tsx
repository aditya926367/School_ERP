// Daily running: km driven by each bus each day and the fuel filled (with the slip)
import { useState } from "react";
import type { FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import Pagination from "../../components/common/Pagination";
import { createDailyLog, deleteDailyLog, fuelLabel, getDailyLogs } from "../../../api/accountant/transportApi";
import type { ReceiptUpload, Vehicle } from "../../../api/accountant/transportApi";
import { money, todayISO } from "../accountant/feeFormat";
import { RecordsTable, RequestStatus, Stat } from "../accountant/feesShared";
import { errorMessage, useAccountantData } from "../accountant/useAccountantData";
import { BusSelect, Field, Modal, ReceiptInput, ReceiptLink } from "./shared";
import { btn, dangerBtn, ghostBtn, inputCls, km, litres, monthStart, numberOrNull, textOrNull } from "./utils";

function LogForm({ buses, onDone, onClose }: { buses: Vehicle[]; onDone: (message: string) => void; onClose: () => void }) {
  const active = buses.filter((b) => b.status === "active");
  const [vehicleId, setVehicleId] = useState(active.length === 1 ? active[0]!.id : "");
  const bus = buses.find((b) => b.id === vehicleId);
  const [date, setDate] = useState(todayISO());
  // Today's opening reading is normally yesterday's closing reading
  const [opening, setOpening] = useState(bus?.last_closing_km ?? "");
  const [closing, setClosing] = useState("");
  const [fuelLitres, setFuelLitres] = useState("");
  const [fuelCost, setFuelCost] = useState("");
  const [notes, setNotes] = useState("");
  const [receipt, setReceipt] = useState<ReceiptUpload | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const distance = opening !== "" && closing !== "" ? Number(closing) - Number(opening) : null;
  const fuelHalf = (fuelLitres.trim() === "") !== (fuelCost.trim() === "");
  const problem =
    distance != null && distance < 0 ? "Closing km cannot be less than opening km."
      : fuelHalf ? "Enter both fuel litres and fuel cost, or leave both empty."
        : "";

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || problem) return;
    setBusy(true);
    setError("");
    try {
      await createDailyLog({
        vehicle_id: vehicleId,
        log_date: date,
        opening_km: Number(opening),
        closing_km: Number(closing),
        fuel_litres: numberOrNull(fuelLitres),
        fuel_cost: numberOrNull(fuelCost),
        notes: textOrNull(notes),
        receipt,
      });
      onDone(`Daily log saved for bus ${bus?.bus_no} on ${date}.`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title="Add daily log" onClose={onClose}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <Field label="Bus *">
          <BusSelect buses={active} value={vehicleId} disabled={busy} onChange={(id) => {
            setVehicleId(id);
            setOpening(buses.find((b) => b.id === id)?.last_closing_km ?? "");
          }} />
        </Field>
        <Field label="Date *">
          <input className={inputCls} type="date" required max={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Opening km (start of day) *" hint={bus?.last_closing_km ? `Last closing: ${km(bus.last_closing_km)} on ${bus.last_log_date}` : undefined}>
          <input className={inputCls} type="number" min={0} step="0.1" required value={opening} onChange={(e) => setOpening(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Closing km (end of day) *" hint={distance != null && distance >= 0 ? `Distance today: ${km(distance)}` : undefined}>
          <input className={inputCls} type="number" min={0} step="0.1" required value={closing} onChange={(e) => setClosing(e.target.value)} disabled={busy} />
        </Field>
        <Field label={`Fuel filled (litres${bus ? `, ${fuelLabel(bus.fuel_type)}` : ""})`} hint="Leave empty if no fuel was filled today">
          <input className={inputCls} type="number" min={0.01} step="0.01" value={fuelLitres} onChange={(e) => setFuelLitres(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Fuel cost (₹)">
          <input className={inputCls} type="number" min={0} step="0.01" value={fuelCost} onChange={(e) => setFuelCost(e.target.value)} disabled={busy} />
        </Field>
        <div className="sm:col-span-2"><ReceiptInput value={receipt} onChange={setReceipt} disabled={busy} /></div>
        <div className="sm:col-span-2">
          <Field label="Notes">
            <textarea className={inputCls + " h-auto py-2"} rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} disabled={busy} />
          </Field>
        </div>
        {(problem || error) && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{problem || error}</p>}
        <div className="flex gap-2 sm:col-span-2">
          <button className={btn + " disabled:opacity-60"} disabled={busy || !!problem || !vehicleId}>{busy ? "Saving…" : "Save log"}</button>
          <button type="button" className={ghostBtn} onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

export default function DailyLogTab({ buses, onChanged }: { buses: Vehicle[]; onChanged: (message: string) => void }) {
  const today = todayISO();
  const [vehicleId, setVehicleId] = useState("");
  const [from, setFrom] = useState(monthStart(today));
  const [to, setTo] = useState(today);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const logs = useAccountantData(
    () => getDailyLogs({ vehicle_id: vehicleId || undefined, from_date: from || undefined, to_date: to || undefined, page, limit }),
    [vehicleId, from, to, page, limit],
  );

  async function remove(id: string, label: string) {
    if (!window.confirm(`Delete the daily log of ${label}? Its fuel slip is deleted too.`)) return;
    setBusyId(id);
    setError("");
    try {
      await deleteDailyLog(id);
      logs.reload();
      onChanged(`Deleted the daily log of ${label}.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId("");
    }
  }

  const data = logs.data;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Bus"><BusSelect buses={buses} value={vehicleId} allowEmpty emptyLabel="All buses" onChange={(v) => { setVehicleId(v); setPage(1); }} /></Field>
        <Field label="From"><input className={inputCls} type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} /></Field>
        <Field label="To"><input className={inputCls} type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} /></Field>
        <button className={btn + " ml-auto inline-flex items-center gap-2 disabled:opacity-60"} disabled={!buses.some((b) => b.status === "active")} onClick={() => setAdding(true)}>
          <Plus size={16} /> Add daily log
        </button>
      </div>

      {data && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Distance" value={km(data.totals.distance_km)} />
          <Stat label="Fuel filled" value={litres(data.totals.fuel_litres)} />
          <Stat label="Fuel cost" value={money(data.totals.fuel_cost)} tone="text-rose-700" />
        </div>
      )}
      <RequestStatus {...logs} />
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {data && (
        <RecordsTable
          columns={["Date", "Bus", "Opening", "Closing", "Distance", "Fuel", "Fuel cost", "Slip", "Action"]}
          rows={data.records.map((log) => ({
            id: log.id,
            cells: [
              <span className="whitespace-nowrap">{log.log_date}</span>,
              <span className="whitespace-nowrap font-medium">Bus {log.bus_no} · {log.bus_name}</span>,
              <span className="tabular-nums">{km(log.opening_km)}</span>,
              <span className="tabular-nums">{km(log.closing_km)}</span>,
              <strong className="tabular-nums">{km(log.distance_km)}</strong>,
              <span className="tabular-nums">{litres(log.fuel_litres)}</span>,
              <span className="tabular-nums">{log.fuel_cost == null ? "—" : money(log.fuel_cost)}</span>,
              <ReceiptLink fileId={log.receipt_file_id} fileName={log.receipt_file_name} />,
              <button className={dangerBtn + " inline-flex items-center gap-1"} disabled={busyId === log.id}
                title={log.notes ?? undefined}
                onClick={() => remove(log.id, `bus ${log.bus_no} on ${log.log_date}`)}>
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
        <LogForm buses={buses} onClose={() => setAdding(false)}
          onDone={(message) => { setAdding(false); logs.reload(); onChanged(message); }} />
      )}
    </div>
  );
}
