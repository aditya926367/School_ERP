// Buses: bus no. 1, 2, 3 ..., name, model, registration, fuel type, driver
import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { Bus, Pencil, Plus, ReceiptIndianRupee, UserCog } from "lucide-react";
import { createVehicle, FUEL_TYPES, fuelLabel, updateVehicle } from "../../../api/accountant/transportApi";
import type { FuelType, Vehicle, VehicleFields } from "../../../api/accountant/transportApi";
import { errorMessage } from "../accountant/useAccountantData";
import { RecordsTable } from "../accountant/feesShared";
import { Field, Modal } from "./shared";
import { btn, card, ghostBtn, inputCls, isAdminUser, km, numberOrNull, textOrNull } from "./utils";

type Form = {
  bus_no: string; name: string; model: string; registration_no: string; fuel_type: FuelType;
  seating_capacity: string; status: "active" | "inactive";
};

const toForm = (bus?: Vehicle, nextNo = 1): Form => ({
  bus_no: String(bus?.bus_no ?? nextNo),
  name: bus?.name ?? "",
  model: bus?.model ?? "",
  registration_no: bus?.registration_no ?? "",
  fuel_type: bus?.fuel_type ?? "diesel",
  seating_capacity: bus?.seating_capacity == null ? "" : String(bus.seating_capacity),
  status: bus?.status ?? "active",
});

function BusForm({ bus, nextNo, onDone, onClose }: { bus?: Vehicle; nextNo: number; onDone: (message: string) => void; onClose: () => void }) {
  const [form, setForm] = useState<Form>(() => toForm(bus, nextNo));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof Form>(key: K) => (value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const fields: VehicleFields = {
      bus_no: Number(form.bus_no),
      name: form.name.trim(),
      model: textOrNull(form.model),
      registration_no: form.registration_no.trim(),
      fuel_type: form.fuel_type,
      seating_capacity: numberOrNull(form.seating_capacity),
      status: form.status,
    };
    setBusy(true);
    setError("");
    try {
      if (bus) await updateVehicle(bus.id, fields);
      else await createVehicle(fields);
      onDone(bus ? `Bus ${fields.bus_no} updated.` : `Bus ${fields.bus_no} added.`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title={bus ? `Edit bus ${bus.bus_no}` : "Add bus"} onClose={onClose}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <Field label="Bus number *" hint="1, 2, 3 … as painted on the bus">
          <input className={inputCls} type="number" min={1} max={9999} required value={form.bus_no} onChange={(e) => set("bus_no")(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Bus name *">
          <input className={inputCls} required maxLength={100} placeholder="e.g. Yellow Bus" value={form.name} onChange={(e) => set("name")(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Model">
          <input className={inputCls} maxLength={100} placeholder="e.g. Tata Starbus 40" value={form.model} onChange={(e) => set("model")(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Registration number *">
          <input className={inputCls + " uppercase"} required minLength={3} maxLength={30} placeholder="e.g. HR 30 A 1234" value={form.registration_no} onChange={(e) => set("registration_no")(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Fuel *">
          <select className={inputCls} value={form.fuel_type} onChange={(e) => set("fuel_type")(e.target.value as FuelType)} disabled={busy}>
            {FUEL_TYPES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
        </Field>
        <Field label="Seats">
          <input className={inputCls} type="number" min={1} max={200} value={form.seating_capacity} onChange={(e) => set("seating_capacity")(e.target.value)} disabled={busy} />
        </Field>
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 sm:col-span-2">
          The driver and the bus's routes are set on <strong>Transport → Assign Driver &amp; Route</strong>, from the staff added in Admin → Staff.
        </p>
        {bus && (
          <Field label="Status" hint="An inactive bus cannot get new logs, expenses or routes.">
            <select className={inputCls} value={form.status} onChange={(e) => set("status")(e.target.value as Form["status"])} disabled={busy}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </Field>
        )}
        {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
        <div className="flex gap-2 sm:col-span-2">
          <button className={btn} disabled={busy}>{busy ? "Saving…" : bus ? "Save changes" : "Add bus"}</button>
          <button type="button" className={ghostBtn} onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

export default function BusesTab({ buses, onChanged }: { buses: Vehicle[]; onChanged: (message: string) => void }) {
  const [editing, setEditing] = useState<{ bus?: Vehicle } | null>(null);
  const nextNo = buses.reduce((max, bus) => Math.max(max, bus.bus_no), 0) + 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">{buses.length} bus{buses.length === 1 ? "" : "es"} in the school</p>
        <button className={btn + " inline-flex items-center gap-2"} onClick={() => setEditing({})}><Plus size={16} /> Add bus</button>
      </div>

      {buses.length === 0 ? (
        <div className={card + " p-10 text-center text-slate-500"}>
          <Bus className="mx-auto mb-3 text-slate-300" size={40} />
          No buses yet. Add the school's first bus.
        </div>
      ) : (
        // One row per bus, in bus-number order (1, 2, 3 ...)
        <RecordsTable
          columns={["Bus No.", "Registration No.", "Bus name", "Model", "Fuel", "Seats", "Students", "Driver", "Routes", "Odometer", "Status", "Action"]}
          rows={[...buses].sort((a, b) => a.bus_no - b.bus_no).map((bus) => {
            const over = bus.seating_capacity != null && bus.student_count > bus.seating_capacity;
            return {
              id: bus.id,
              cells: [
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-amber-100 font-extrabold text-amber-800">{bus.bus_no}</span>,
                <span className="whitespace-nowrap font-mono text-sm font-semibold text-slate-800">{bus.registration_no}</span>,
                <span className="whitespace-nowrap font-medium text-slate-900">{bus.name}</span>,
                bus.model ?? "—",
                fuelLabel(bus.fuel_type),
                bus.seating_capacity ?? "—",
                <span className={over ? "font-semibold text-red-700" : ""}>{bus.student_count}</span>,
                bus.driver_name ? (
                  <span className="whitespace-nowrap">
                    {bus.driver_name}
                    {bus.driver_phone && <span className="block text-xs text-slate-500">{bus.driver_phone}</span>}
                  </span>
                ) : <span className="text-slate-400">Not assigned</span>,
                bus.route_names.length ? <span className="whitespace-nowrap">{bus.route_names.join(", ")}</span> : <span className="text-slate-400">No route</span>,
                <span className="whitespace-nowrap tabular-nums" title={bus.last_log_date ? `Last log ${bus.last_log_date}` : undefined}>{km(bus.last_closing_km)}</span>,
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${bus.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                  {bus.status === "active" ? "Active" : "Inactive"}
                </span>,
                <span className="inline-flex items-center gap-1">
                  <button type="button" title="Edit bus" aria-label={`Edit bus ${bus.bus_no}`} onClick={() => setEditing({ bus })}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"><Pencil size={15} /></button>
                  <Link to={`/transport/bus-report?bus=${bus.bus_no}`} title="Expenses per day / month" aria-label={`Expenses of bus ${bus.bus_no}`}
                    className="rounded-lg p-2 text-indigo-700 hover:bg-indigo-50"><ReceiptIndianRupee size={15} /></Link>
                  {isAdminUser() && bus.status === "active" && (
                    <Link to={`/transport/assign?bus=${bus.bus_no}`} title={bus.driver_staff_id ? "Change driver / route" : "Assign driver & route"}
                      aria-label={`Assign driver and route to bus ${bus.bus_no}`}
                      className="rounded-lg p-2 text-indigo-700 hover:bg-indigo-50"><UserCog size={15} /></Link>
                  )}
                </span>,
              ],
            };
          })}
        />
      )}

      {editing && (
        <BusForm bus={editing.bus} nextNo={nextNo} onClose={() => setEditing(null)}
          onDone={(message) => { setEditing(null); onChanged(message); }} />
      )}
    </div>
  );
}
