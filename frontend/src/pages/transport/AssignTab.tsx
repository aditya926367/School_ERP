// Assign driver & route: for each bus the admin picks its driver (a real staff
// member from Admin > Staff: type to search or pick from the list) and the
// routes it runs (from -> to, distance, travel time, pickup / drop).
// The accountant can look but not change.
// Backend: GET /drivers, GET /routes, PUT /vehicles/:id/assignment
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronDown, Clock, MapPinned, Phone, Plus, UserCog, UserPlus, X } from "lucide-react";
import { assignVehicle, getDrivers, getRoutes } from "../../../api/accountant/transportApi";
import type { Driver, Route, Vehicle } from "../../../api/accountant/transportApi";
import { RecordsTable, RequestStatus } from "../accountant/feesShared";
import { errorMessage, useAccountantData } from "../accountant/useAccountantData";
import { Modal } from "./shared";
import { btn, card, ghostBtn, inputCls, km, minutesLabel, routeEnds } from "./utils";

// Type to search, or open the list and pick: one staff member or "No driver"
function DriverPicker({ drivers, value, busId, onChange, disabled }: {
  drivers: Driver[]; value: string; busId: string; onChange: (id: string) => void; disabled?: boolean;
}) {
  const chosen = drivers.find((d) => d.id === value);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Close the list when clicking outside it
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const words = text.trim().toLowerCase();
  const shown = drivers.filter((d) =>
    !words || `${d.name} ${d.staff_code} ${d.phone ?? ""}`.toLowerCase().includes(words));

  const pick = (id: string) => { onChange(id); setText(""); setOpen(false); };

  return (
    <div ref={box} className="relative">
      <div className="relative">
        <input
          className={inputCls + " w-full pr-16"}
          role="combobox" aria-expanded={open} aria-controls="driver-options" aria-autocomplete="list"
          placeholder={chosen ? "" : "Type driver name, employee ID or phone"}
          value={open ? text : chosen ? `${chosen.name} · ${chosen.staff_code}` : text}
          onFocus={() => setOpen(true)}
          onChange={(e) => { setText(e.target.value); setOpen(true); }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
            if (e.key === "Enter" && open) { e.preventDefault(); if (shown[0]) pick(shown[0].id); }
          }}
          disabled={disabled}
        />
        <span className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1 text-slate-400">
          {value && !disabled && (
            <button type="button" aria-label="Remove driver" className="rounded p-0.5 hover:bg-slate-100 hover:text-slate-700" onClick={() => pick("")}><X size={15} /></button>
          )}
          <button type="button" aria-label="Show drivers" tabIndex={-1} className="rounded p-0.5 hover:bg-slate-100" onClick={() => setOpen((o) => !o)} disabled={disabled}><ChevronDown size={16} /></button>
        </span>
      </div>
      {open && (
        <ul id="driver-options" role="listbox" className="absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          <li>
            <button type="button" role="option" aria-selected={!value} onClick={() => pick("")}
              className="w-full px-3 py-2 text-left text-sm text-slate-500 hover:bg-slate-50">No driver</button>
          </li>
          {shown.map((d) => (
            <li key={d.id}>
              <button type="button" role="option" aria-selected={d.id === value} onClick={() => pick(d.id)}
                className={`flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50 ${d.id === value ? "bg-indigo-50" : ""}`}>
                <span>
                  <strong>{d.name}</strong> <span className="text-xs text-slate-500">{d.staff_code}{d.phone ? ` · ${d.phone}` : ""}</span>
                  {d.designation && !/driver/i.test(d.designation) && <span className="ml-1 text-xs text-slate-400">({d.designation})</span>}
                </span>
                {d.bus_no != null && d.vehicle_id !== busId && <span className="text-xs text-amber-700">drives bus {d.bus_no} now</span>}
              </button>
            </li>
          ))}
          {shown.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">No staff found.</li>}
        </ul>
      )}
    </div>
  );
}

function AssignForm({ bus, routes, onDone, onClose }: {
  bus: Vehicle; routes: Route[]; onDone: (message: string) => void; onClose: () => void;
}) {
  const [allStaff, setAllStaff] = useState(false);
  const drivers = useAccountantData(() => getDrivers(allStaff), [allStaff]);
  const [driverId, setDriverId] = useState(bus.driver_staff_id ?? "");
  const [routeIds, setRouteIds] = useState(() => routes.filter((r) => r.vehicle_id === bus.id).map((r) => r.id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Active routes, plus inactive ones still on this bus (so they can be taken off)
  const choices = routes.filter((r) => r.status === "active" || r.vehicle_id === bus.id);
  const list = drivers.data ?? [];
  const chosen = list.find((d) => d.id === driverId);

  const toggle = (id: string) => setRouteIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await assignVehicle(bus.id, { driver_staff_id: driverId || null, route_ids: routeIds });
      const b = result.bus;
      onDone([
        `Bus ${b.bus_no}: driver ${b.driver_name ?? "not set"}, ${b.route_names.length ? `routes ${b.route_names.join(", ")}` : "no route"}.`,
        ...result.moved,
      ].join(" "));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title={`Assign driver & route · Bus ${bus.bus_no} (${bus.name})`} onClose={onClose} wide>
      <form onSubmit={save} className="grid gap-5">
        <section className="grid gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-slate-900">Driver</h3>
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input type="checkbox" checked={allStaff} onChange={(e) => setAllStaff(e.target.checked)} disabled={busy} />
              Show all staff (not only Drivers)
            </label>
          </div>
          <RequestStatus {...drivers} />
          {drivers.data && (
            list.length === 0 && !driverId ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                No active staff with the role Driver. <Link to="/admin/add-staff?add=1" className="font-semibold underline">Add the driver in Admin → Staff</Link> (role "Driver"), then come back.
              </p>
            ) : (
              <DriverPicker drivers={list} value={driverId} busId={bus.id} onChange={setDriverId} disabled={busy} />
            )
          )}
          {!drivers.data && bus.driver_staff_id == null && bus.driver_name && (
            <p className="text-xs text-slate-500">Typed earlier: {bus.driver_name}. Pick the driver from staff to link them.</p>
          )}
          {chosen && (
            <p className="flex flex-wrap items-center gap-x-3 text-xs text-slate-600">
              <span>{chosen.designation ?? "Staff"} · {chosen.staff_code}</span>
              {chosen.phone && <span className="inline-flex items-center gap-1"><Phone size={12} /> {chosen.phone}</span>}
              {chosen.bus_no != null && chosen.vehicle_id !== bus.id && <span className="font-semibold text-amber-700">Will be moved from bus {chosen.bus_no} to this bus.</span>}
            </p>
          )}
        </section>

        <section className="grid gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-slate-900">Routes this bus runs</h3>
            <Link to="/transport/routes" className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline"><Plus size={13} /> Add or edit routes</Link>
          </div>
          {choices.length === 0 ? (
            <p className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-500">
              No routes yet. Add a route (from, to, distance, time, stops) on <Link to="/transport/routes" className="font-semibold text-indigo-700 underline">Bus Routes &amp; Students</Link>.
            </p>
          ) : (
            <ul className="grid max-h-80 gap-2 overflow-y-auto">
              {choices.map((r) => {
                const on = routeIds.includes(r.id);
                const elsewhere = r.vehicle_id && r.vehicle_id !== bus.id;
                return (
                  <li key={r.id}>
                    <label className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2 text-sm ${on ? "border-indigo-400 bg-indigo-50" : "border-slate-200 hover:bg-slate-50"}`}>
                      <input type="checkbox" className="mt-1" checked={on} onChange={() => toggle(r.id)} disabled={busy} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          <strong>{r.name}</strong>
                          {elsewhere && <span className={`text-xs ${on ? "font-semibold text-amber-700" : "text-slate-500"}`}>{on ? `will move from bus ${r.bus_no}` : `on bus ${r.bus_no}`}</span>}
                          {r.status === "inactive" && <span className="text-xs text-slate-500">inactive</span>}
                        </span>
                        <span className="block text-xs text-slate-600">
                          {[routeEnds(r), r.distance_km && km(r.distance_km), r.travel_minutes && minutesLabel(r.travel_minutes)].filter(Boolean).join(" · ") || "From / to not set"}
                          {(r.pickup_time || r.drop_time) && ` · ${r.pickup_time ? `pickup ${r.pickup_time}` : ""}${r.pickup_time && r.drop_time ? ", " : ""}${r.drop_time ? `drop ${r.drop_time}` : ""}`}
                          {` · ${r.student_count} student${r.student_count === 1 ? "" : "s"}`}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex gap-2">
          <button className={btn + " disabled:opacity-60"} disabled={busy || !drivers.data}>{busy ? "Saving…" : "Save"}</button>
          <button type="button" className={ghostBtn} onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

export default function AssignTab({ buses, admin, onChanged }: {
  buses: Vehicle[]; admin: boolean; onChanged: (message: string) => void;
}) {
  const routes = useAccountantData(getRoutes, []);
  const [query, setQuery] = useSearchParams();
  const [picked, setPicked] = useState<Vehicle | null>(null);
  const routeList = useMemo(() => routes.data ?? [], [routes.data]);

  // ?bus=3 (from the Buses page) opens bus 3 straight away
  const wanted = query.get("bus");
  const fromLink = admin && wanted ? buses.find((b) => String(b.bus_no) === wanted && b.status === "active") : undefined;
  const editing = picked ?? (routes.data ? fromLink : undefined) ?? null;
  const close = () => {
    setPicked(null);
    if (wanted) setQuery((q) => { const n = new URLSearchParams(q); n.delete("bus"); return n; }, { replace: true });
  };

  const unassigned = routeList.filter((r) => r.status === "active" && !r.vehicle_id);
  const noDriver = buses.filter((b) => b.status === "active" && !b.driver_name);

  return (
    <div className="space-y-4">
      <div className={`${card} flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-sm text-slate-600`}>
        <span className="inline-flex items-center gap-2"><UserCog size={16} className="text-indigo-600" /> Pick each bus's driver from staff and the routes it runs.</span>
        {noDriver.length > 0 && <span className="font-semibold text-amber-700">{noDriver.length} bus{noDriver.length === 1 ? "" : "es"} without a driver</span>}
        {unassigned.length > 0 && <span className="font-semibold text-amber-700">{unassigned.length} route{unassigned.length === 1 ? "" : "s"} without a bus</span>}
        <span className="ml-auto flex flex-wrap gap-3">
          {admin && <Link to="/admin/add-staff?add=1" className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline"><UserPlus size={14} /> Add driver (staff)</Link>}
          <Link to="/transport/routes" className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline"><MapPinned size={14} /> Routes</Link>
        </span>
      </div>

      <RequestStatus {...routes} />
      {routes.data && (
        <RecordsTable
          columns={admin ? ["Bus", "Driver", "Routes (from → to · distance · time)", "Students", "Action"] : ["Bus", "Driver", "Routes (from → to · distance · time)", "Students"]}
          rows={buses.map((bus) => {
            const own = routeList.filter((r) => r.vehicle_id === bus.id);
            return {
              id: bus.id,
              cells: [
                <span className="whitespace-nowrap">
                  <strong>Bus {bus.bus_no}</strong> · {bus.name}
                  <span className="block font-mono text-xs text-slate-500">{bus.registration_no}{bus.status === "inactive" ? " · inactive" : ""}</span>
                </span>,
                bus.driver_name ? (
                  <span className="whitespace-nowrap">
                    {bus.driver_name}
                    <span className="block text-xs text-slate-500">
                      {bus.driver_staff_code ?? "typed, not linked to staff"}{bus.driver_phone ? ` · ${bus.driver_phone}` : ""}
                    </span>
                  </span>
                ) : <span className="text-amber-700">Not assigned</span>,
                own.length ? (
                  <ul className="space-y-1">
                    {own.map((r) => (
                      <li key={r.id} className="text-sm">
                        <strong>{r.name}</strong>{r.status === "inactive" && <span className="text-xs text-slate-400"> (inactive)</span>}
                        <span className="block text-xs text-slate-600">
                          {[routeEnds(r), r.distance_km && km(r.distance_km), r.travel_minutes && minutesLabel(r.travel_minutes)].filter(Boolean).join(" · ") || "—"}
                          {r.pickup_time && <span className="ml-2 inline-flex items-center gap-1 text-slate-500"><Clock size={11} /> {r.pickup_time}{r.drop_time ? ` / ${r.drop_time}` : ""}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : <span className="text-slate-400">No route</span>,
                bus.seating_capacity ? `${bus.student_count} / ${bus.seating_capacity}` : bus.student_count,
                ...(admin ? [
                  bus.status === "active"
                    ? <button type="button" className="whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50" onClick={() => setPicked(bus)}>
                        {bus.driver_staff_id || own.length ? "Change" : "Assign"}
                      </button>
                    : <span className="text-xs text-slate-400">Inactive</span>,
                ] : []),
              ],
            };
          })}
        />
      )}

      {editing && (
        <AssignForm key={editing.id} bus={editing} routes={routeList} onClose={close}
          onDone={(message) => { close(); routes.reload(); onChanged(message); }} />
      )}
    </div>
  );
}
