// Buses: bus no. 1, 2, 3 ..., name, model, registration, fuel type, driver
import { useState } from "react";
import type { FormEvent } from "react";
import { Bus, Pencil, Plus } from "lucide-react";
import { createVehicle, FUEL_TYPES, fuelLabel, updateVehicle } from "../../../api/accountant/transportApi";
import type { FuelType, Vehicle, VehicleFields } from "../../../api/accountant/transportApi";
import { errorMessage } from "../accountant/useAccountantData";
import { Field, Modal } from "./shared";
import { btn, card, ghostBtn, inputCls, km, numberOrNull, textOrNull } from "./utils";

type Form = {
  bus_no: string; name: string; model: string; registration_no: string; fuel_type: FuelType;
  seating_capacity: string; driver_name: string; driver_phone: string; status: "active" | "inactive";
};

const toForm = (bus?: Vehicle, nextNo = 1): Form => ({
  bus_no: String(bus?.bus_no ?? nextNo),
  name: bus?.name ?? "",
  model: bus?.model ?? "",
  registration_no: bus?.registration_no ?? "",
  fuel_type: bus?.fuel_type ?? "diesel",
  seating_capacity: bus?.seating_capacity == null ? "" : String(bus.seating_capacity),
  driver_name: bus?.driver_name ?? "",
  driver_phone: bus?.driver_phone ?? "",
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
      driver_name: textOrNull(form.driver_name),
      driver_phone: textOrNull(form.driver_phone),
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
        <Field label="Driver name">
          <input className={inputCls} maxLength={120} value={form.driver_name} onChange={(e) => set("driver_name")(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Driver phone">
          <input className={inputCls} type="tel" inputMode="tel" pattern="[0-9+\- ]{7,20}" title="7–20 digits" value={form.driver_phone} onChange={(e) => set("driver_phone")(e.target.value)} disabled={busy} />
        </Field>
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
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(17rem,1fr))]">
          {buses.map((bus) => (
            <article key={bus.id} className={`${card} min-w-0 p-5 ${bus.status === "inactive" ? "opacity-70" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-amber-100 text-lg font-extrabold text-amber-800">{bus.bus_no}</span>
                  <div className="min-w-0">
                    <h3 className="truncate font-bold text-slate-900">{bus.name}</h3>
                    <p className="truncate font-mono text-xs text-slate-500">{bus.registration_no}</p>
                  </div>
                </div>
                <button title="Edit bus" aria-label={`Edit bus ${bus.bus_no}`} onClick={() => setEditing({ bus })} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Pencil size={16} /></button>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                <dt className="text-slate-500">Model</dt><dd className="truncate text-right font-medium">{bus.model ?? "—"}</dd>
                <dt className="text-slate-500">Fuel</dt><dd className="text-right font-medium">{fuelLabel(bus.fuel_type)}</dd>
                <dt className="text-slate-500">Seats</dt><dd className="text-right font-medium">{bus.seating_capacity ?? "—"}</dd>
                <dt className="text-slate-500">Students</dt>
                <dd className={`text-right font-medium ${bus.seating_capacity && bus.student_count > bus.seating_capacity ? "text-red-700" : ""}`}>{bus.student_count}</dd>
                <dt className="text-slate-500">Driver</dt><dd className="truncate text-right font-medium" title={bus.driver_phone ?? undefined}>{bus.driver_name ?? "—"}</dd>
                <dt className="text-slate-500">Odometer</dt><dd className="text-right font-medium" title={bus.last_log_date ? `Last log ${bus.last_log_date}` : undefined}>{km(bus.last_closing_km)}</dd>
              </dl>
              <p className="mt-3 truncate text-xs text-slate-500" title={bus.route_names.join(", ")}>
                {bus.route_names.length ? `Routes: ${bus.route_names.join(", ")}` : "No route yet"}
              </p>
              {bus.status === "inactive" && <span className="mt-2 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Inactive</span>}
            </article>
          ))}
        </div>
      )}

      {editing && (
        <BusForm bus={editing.bus} nextNo={nextNo} onClose={() => setEditing(null)}
          onDone={(message) => { setEditing(null); onChanged(message); }} />
      )}
    </div>
  );
}
