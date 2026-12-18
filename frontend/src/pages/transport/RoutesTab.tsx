// Routes (which bus, stops, timings) and which student travels on which route.
// The admin edits; the accountant can only look.
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Clock, MapPin, Pencil, Plus, UserPlus } from "lucide-react";
import Pagination from "../../components/common/Pagination";
import {
  assignStudent, createRoute, getAssignments, getRoutes, searchTransportStudents, unassignStudent, updateRoute,
} from "../../../api/accountant/transportApi";
import type { Assignment, Route, RouteFields, StudentOption, Vehicle } from "../../../api/accountant/transportApi";
import { RecordsTable, RequestStatus } from "../accountant/feesShared";
import { errorMessage, useAccountantData } from "../accountant/useAccountantData";
import { BusSelect, Field, Modal } from "./shared";
import { btn, busLabel, card, dangerBtn, ghostBtn, inputCls, km, minutesLabel, numberOrNull, routeEnds, textOrNull } from "./utils";

const stopList = (stops: string | null) => (stops ?? "").split("\n").map((s) => s.trim()).filter(Boolean);

function RouteForm({ route, buses, onDone, onClose }: {
  route?: Route; buses: Vehicle[]; onDone: (message: string) => void; onClose: () => void;
}) {
  const [name, setName] = useState(route?.name ?? "");
  const [vehicleId, setVehicleId] = useState(route?.vehicle_id ?? "");
  const [startPoint, setStartPoint] = useState(route?.start_point ?? "");
  const [endPoint, setEndPoint] = useState(route?.end_point ?? "");
  const [distance, setDistance] = useState(route?.distance_km == null ? "" : String(Number(route.distance_km)));
  const [minutes, setMinutes] = useState(route?.travel_minutes == null ? "" : String(route.travel_minutes));
  const [stops, setStops] = useState(route?.stops ?? "");
  const [pickup, setPickup] = useState(route?.pickup_time ?? "");
  const [drop, setDrop] = useState(route?.drop_time ?? "");
  const [status, setStatus] = useState<RouteFields["status"]>(route?.status ?? "active");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Active buses, plus the route's current bus even if it was made inactive
  const choices = buses.filter((b) => b.status === "active" || b.id === route?.vehicle_id);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const fields: RouteFields = {
      name: name.trim(),
      vehicle_id: vehicleId || null,
      start_point: textOrNull(startPoint),
      end_point: textOrNull(endPoint),
      distance_km: numberOrNull(distance),
      travel_minutes: numberOrNull(minutes),
      stops: textOrNull(stopList(stops).join("\n")),
      pickup_time: pickup || null,
      drop_time: drop || null,
      status,
    };
    setBusy(true);
    setError("");
    try {
      if (route) await updateRoute(route.id, fields);
      else await createRoute(fields);
      onDone(route ? `Route ${fields.name} updated.` : `Route ${fields.name} added.`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title={route ? `Edit route ${route.name}` : "Add route"} onClose={onClose}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <Field label="Route name *">
          <input className={inputCls} required maxLength={120} placeholder="e.g. Route 1 – Sector 12" value={name} onChange={(e) => setName(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Bus">
          <BusSelect buses={choices} value={vehicleId} allowEmpty emptyLabel="No bus yet" onChange={setVehicleId} disabled={busy} />
        </Field>
        <Field label="From (starting point)">
          <input className={inputCls} maxLength={150} placeholder="e.g. Sector 12 market" value={startPoint} onChange={(e) => setStartPoint(e.target.value)} disabled={busy} />
        </Field>
        <Field label="To (end point)">
          <input className={inputCls} maxLength={150} placeholder="e.g. School gate" value={endPoint} onChange={(e) => setEndPoint(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Distance (km, one way)">
          <input className={inputCls} type="number" min={0} max={2000} step="0.1" value={distance} onChange={(e) => setDistance(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Travel time (minutes, one way)" hint={minutes ? minutesLabel(Number(minutes)) : undefined}>
          <input className={inputCls} type="number" min={1} max={600} step={1} value={minutes} onChange={(e) => setMinutes(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Morning pickup starts">
          <input className={inputCls} type="time" value={pickup} onChange={(e) => setPickup(e.target.value)} disabled={busy} />
        </Field>
        <Field label="Afternoon drop starts">
          <input className={inputCls} type="time" value={drop} onChange={(e) => setDrop(e.target.value)} disabled={busy} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Stops (one per line, in order)">
            <textarea className={inputCls + " h-auto py-2"} rows={5} maxLength={4000} placeholder={"School gate\nSector 12 market\nRailway road"} value={stops} onChange={(e) => setStops(e.target.value)} disabled={busy} />
          </Field>
        </div>
        {route && (
          <Field label="Status" hint="Students cannot be added to an inactive route.">
            <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as RouteFields["status"])} disabled={busy}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </Field>
        )}
        {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
        <div className="flex gap-2 sm:col-span-2">
          <button className={btn} disabled={busy}>{busy ? "Saving…" : route ? "Save changes" : "Add route"}</button>
          <button type="button" className={ghostBtn} onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

// Pick a student (search by name or admission no.), a route and a stop
function AssignForm({ routes, current, onDone, onClose }: {
  routes: Route[]; current?: Assignment; onDone: (message: string) => void; onClose: () => void;
}) {
  const activeRoutes = routes.filter((r) => r.status === "active");
  const [student, setStudent] = useState<Pick<StudentOption, "id" | "student_name" | "admission_no"> | null>(
    current ? { id: current.student_id, student_name: current.student_name, admission_no: current.admission_no } : null,
  );
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<StudentOption[]>([]);
  const [searching, setSearching] = useState(false);
  const [routeId, setRouteId] = useState(current?.route_id ?? "");
  const [stop, setStop] = useState(current?.stop_name ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const route = routes.find((r) => r.id === routeId);
  const stops = stopList(route?.stops ?? null);

  // Search once typing pauses
  useEffect(() => {
    const text = query.trim();
    if (student || text.length < 2) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setSearching(true);
      searchTransportStudents(text).then(
        (rows) => { if (active) { setResults(rows); setSearching(false); } },
        (err) => { if (active) { setError(errorMessage(err)); setSearching(false); } },
      );
    }, 350);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, student]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || !student || !routeId) return;
    setBusy(true);
    setError("");
    try {
      await assignStudent({ student_id: student.id, route_id: routeId, stop_name: textOrNull(stop) });
      onDone(`${student.student_name} now travels on ${route?.name}${route?.bus_no ? ` (bus ${route.bus_no})` : ""}.`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title={current ? `Change route for ${current.student_name}` : "Add student to a bus route"} onClose={onClose}>
      <form onSubmit={save} className="grid gap-4">
        {student ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm">
            <span className="min-w-0 truncate font-semibold text-indigo-900">{student.student_name} · {student.admission_no}</span>
            {!current && <button type="button" className="text-xs font-semibold text-indigo-700 underline" onClick={() => { setStudent(null); setResults([]); }}>Change</button>}
          </div>
        ) : (
          <Field label="Student *" hint="Type at least 2 letters of the name or admission number">
            <input className={inputCls} autoFocus value={query} onChange={(e) => { setQuery(e.target.value); if (e.target.value.trim().length < 2) setResults([]); }} placeholder="Search student" />
            {searching && <span className="text-xs text-slate-500">Searching…</span>}
            {results.length > 0 && (
              <ul className="max-h-56 overflow-y-auto rounded-lg border border-slate-200">
                {results.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => setStudent(s)} className="flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50">
                      <span><strong>{s.student_name}</strong> · {s.admission_no}{s.class_name ? ` · ${s.class_name}${s.section_name ? ` ${s.section_name}` : ""}` : ""}</span>
                      {s.current_route_name && <span className="text-xs text-amber-700">now on {s.current_route_name}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!searching && query.trim().length >= 2 && results.length === 0 && <span className="text-xs text-slate-500">No active student found.</span>}
          </Field>
        )}
        <Field label="Route *">
          <select className={inputCls} required value={routeId} onChange={(e) => { setRouteId(e.target.value); setStop(""); }} disabled={busy}>
            <option value="">Select route</option>
            {activeRoutes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} — {busLabel(r)}{r.seating_capacity ? ` (${r.student_count}/${r.seating_capacity} seats)` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Stop">
          {stops.length ? (
            <select className={inputCls} value={stop} onChange={(e) => setStop(e.target.value)} disabled={busy}>
              <option value="">Not set</option>
              {stops.map((s) => <option key={s} value={s}>{s}</option>)}
              {stop && !stops.includes(stop) && <option value={stop}>{stop}</option>}
            </select>
          ) : (
            <input className={inputCls} maxLength={120} value={stop} onChange={(e) => setStop(e.target.value)} disabled={busy} placeholder="Pickup / drop point" />
          )}
        </Field>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex gap-2">
          <button className={btn + " disabled:opacity-60"} disabled={busy || !student || !routeId}>{busy ? "Saving…" : "Save"}</button>
          <button type="button" className={ghostBtn} onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

export default function RoutesTab({ buses, admin, onChanged }: {
  buses: Vehicle[]; admin: boolean; onChanged: (message: string) => void;
}) {
  const routes = useAccountantData(getRoutes, []);
  const [routeFilter, setRouteFilter] = useState("");
  const [busFilter, setBusFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [editingRoute, setEditingRoute] = useState<{ route?: Route } | null>(null);
  const [assigning, setAssigning] = useState<{ current?: Assignment } | null>(null);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const next = searchInput.trim();
    if (next === search) return;
    const timer = window.setTimeout(() => { setSearch(next); setPage(1); }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  const students = useAccountantData(
    () => getAssignments({ route_id: routeFilter || undefined, vehicle_id: busFilter || undefined, search: search || undefined, page, limit }),
    [routeFilter, busFilter, search, page, limit],
  );

  function changed(message: string) {
    routes.reload();
    students.reload();
    onChanged(message);
  }

  async function remove(row: Assignment) {
    if (!window.confirm(`Remove ${row.student_name} from ${row.route_name}?`)) return;
    setBusyId(row.student_id);
    setError("");
    try {
      await unassignStudent(row.student_id);
      changed(`${row.student_name} removed from transport.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId("");
    }
  }

  const routeList = routes.data ?? [];
  return (
    <div className="space-y-6">
      {/* ---------- Routes ---------- */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">Routes</h2>
          {admin && <button className={btn + " inline-flex items-center gap-2"} onClick={() => setEditingRoute({})}><Plus size={16} /> Add route</button>}
        </div>
        <RequestStatus {...routes} />
        {routes.data && (routeList.length === 0 ? (
          <p className={card + " p-6 text-center text-sm text-slate-500"}>{admin ? "No routes yet. Add the first route." : "The admin has not added any routes yet."}</p>
        ) : (
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(18rem,1fr))]">
            {routeList.map((route) => {
              const stops = stopList(route.stops);
              const full = route.seating_capacity != null && route.student_count > route.seating_capacity;
              return (
                <article key={route.id} className={`${card} min-w-0 p-5 ${route.status === "inactive" ? "opacity-70" : ""}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-bold text-slate-900">{route.name}</h3>
                      <p className="text-sm text-slate-600">{busLabel(route)}</p>
                      {route.driver_name && <p className="text-xs text-slate-500">Driver: {route.driver_name}{route.driver_phone ? ` · ${route.driver_phone}` : ""}</p>}
                    </div>
                    {admin && <button title="Edit route" aria-label={`Edit route ${route.name}`} onClick={() => setEditingRoute({ route })} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Pencil size={16} /></button>}
                  </div>
                  <p className={`mt-2 text-sm font-semibold ${full ? "text-red-700" : "text-indigo-800"}`}>
                    {route.student_count} student{route.student_count === 1 ? "" : "s"}{route.seating_capacity ? ` / ${route.seating_capacity} seats` : ""}
                  </p>
                  {(routeEnds(route) || route.distance_km || route.travel_minutes) && (
                    <p className="mt-1 text-xs text-slate-700">
                      {routeEnds(route) && <strong className="font-semibold">{routeEnds(route)}</strong>}
                      {route.distance_km && <>{routeEnds(route) ? " · " : ""}{km(route.distance_km)}</>}
                      {route.travel_minutes && <>{routeEnds(route) || route.distance_km ? " · " : ""}{minutesLabel(route.travel_minutes)}</>}
                    </p>
                  )}
                  {(route.pickup_time || route.drop_time) && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                      <Clock size={12} /> {route.pickup_time ? `Pickup ${route.pickup_time}` : ""}{route.pickup_time && route.drop_time ? " · " : ""}{route.drop_time ? `Drop ${route.drop_time}` : ""}
                    </p>
                  )}
                  {stops.length > 0 && (
                    <p className="mt-2 flex items-start gap-1 text-xs text-slate-600" title={stops.join(" → ")}>
                      <MapPin size={12} className="mt-0.5 shrink-0" /> <span className="line-clamp-2">{stops.join(" → ")}</span>
                    </p>
                  )}
                  {route.status === "inactive" && <span className="mt-2 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Inactive</span>}
                </article>
              );
            })}
          </div>
        ))}
      </section>

      {/* ---------- Students ---------- */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <h2 className="mr-auto text-lg font-semibold text-slate-900">Students on buses</h2>
          <Field label="Bus"><BusSelect buses={buses} value={busFilter} allowEmpty emptyLabel="All buses" onChange={(v) => { setBusFilter(v); setPage(1); }} /></Field>
          <Field label="Route">
            <select className={inputCls} value={routeFilter} onChange={(e) => { setRouteFilter(e.target.value); setPage(1); }}>
              <option value="">All routes</option>
              {routeList.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </Field>
          <Field label="Search"><input className={inputCls} placeholder="Name or admission no." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} /></Field>
          {admin && (
            <button className={btn + " inline-flex items-center gap-2 disabled:opacity-60"} disabled={!routeList.some((r) => r.status === "active")} onClick={() => setAssigning({})}>
              <UserPlus size={16} /> Add student
            </button>
          )}
        </div>
        <RequestStatus {...students} />
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {students.data && (
          <RecordsTable
            columns={admin ? ["Student", "Class", "Bus", "Route", "Stop", "Action"] : ["Student", "Class", "Bus", "Route", "Stop"]}
            rows={students.data.records.map((row) => ({
              id: row.id,
              cells: [
                <span className="whitespace-nowrap"><strong>{row.student_name}</strong> <span className="text-xs text-slate-500">{row.admission_no}</span></span>,
                row.class_name ? `${row.class_name}${row.section_name ? ` ${row.section_name}` : ""}` : "—",
                <span className="whitespace-nowrap">{busLabel(row)}</span>,
                row.route_name,
                row.stop_name ?? "—",
                ...(admin ? [
                  <span className="inline-flex gap-1">
                    <button className="rounded-lg px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50" onClick={() => setAssigning({ current: row })}>Change</button>
                    <button className={dangerBtn} disabled={busyId === row.student_id} onClick={() => remove(row)}>Remove</button>
                  </span>,
                ] : []),
              ],
            }))}
          />
        )}
        {students.data && students.data.pagination.total > 0 && (
          <Pagination currentPage={page} pageSize={limit} totalPages={students.data.pagination.totalPages} totalItems={students.data.pagination.total}
            onPageChange={setPage} onPageSizeChange={(size) => { setLimit(size); setPage(1); }} />
        )}
      </section>

      {editingRoute && (
        <RouteForm route={editingRoute.route} buses={buses} onClose={() => setEditingRoute(null)}
          onDone={(message) => { setEditingRoute(null); changed(message); }} />
      )}
      {assigning && (
        <AssignForm routes={routeList} current={assigning.current} onClose={() => setAssigning(null)}
          onDone={(message) => { setAssigning(null); changed(message); }} />
      )}
    </div>
  );
}
