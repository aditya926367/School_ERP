// One bus's costs: type the bus number and see its fuel + other expenses
// day by day and month by month for the chosen period.
// Backend: GET /api/accountant/transport/bus-report
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarDays, CalendarRange, Download, Search } from "lucide-react";
import { categoryLabel, fuelLabel, getBusExpenseReport } from "../../../api/accountant/transportApi";
import type { BusExpenseReport, Vehicle } from "../../../api/accountant/transportApi";
import { downloadCsv } from "../accountant/exportCsv";
import { money, todayISO } from "../accountant/feeFormat";
import { RecordsTable, RequestStatus, Stat } from "../accountant/feesShared";
import { useAccountantData } from "../accountant/useAccountantData";
import { Field } from "./shared";
import { card, inputCls, km, litres } from "./utils";

type View = "month" | "day";

// First day of the month `back` months before `today` ("YYYY-MM-DD")
function monthsBack(today: string, back: number) {
  const [y, m] = today.split("-").map(Number);
  const date = new Date(Date.UTC(y!, m! - 1 - back, 1));
  return date.toISOString().slice(0, 10);
}

const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

const dayName = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });

const num = (value: string | null) => (value == null ? "" : Number(value));

function exportReport(data: BusExpenseReport) {
  const { bus, totals } = data;
  downloadCsv(`bus-${bus.bus_no}-expenses-${data.from_date}-to-${data.to_date}.csv`, [
    [`Bus ${bus.bus_no} · ${bus.name}`, bus.registration_no], ["From", data.from_date], ["To", data.to_date], [],
    ["Month", "Days run", "Distance (km)", "Fuel (litres)", "Fuel cost", "Other expenses", "Total", "Cost per km"],
    ...data.months.map((m) => [monthName(m.month), m.days_run, num(m.distance_km), num(m.fuel_litres), num(m.fuel_cost), num(m.other_expenses), num(m.total_cost), num(m.cost_per_km)]),
    ["Total", totals.days_run, num(totals.distance_km), num(totals.fuel_litres), num(totals.fuel_cost), num(totals.other_expenses), num(totals.total_cost), num(totals.cost_per_km)],
    [],
    ["Date", "Ran", "Distance (km)", "Fuel (litres)", "Fuel cost", "Other expenses", "Expense types", "Total"],
    ...data.days.map((d) => [d.date, d.ran ? "Yes" : "No", num(d.distance_km), num(d.fuel_litres), num(d.fuel_cost), num(d.other_expenses), d.categories.map(categoryLabel).join(", "), num(d.total_cost)]),
    [],
    ["Expense type", "Entries", "Amount"],
    ...data.categories.map((c) => [categoryLabel(c.category), c.count, num(c.amount)]),
  ]);
}

export default function BusReportTab({ buses }: { buses: Vehicle[] }) {
  const today = todayISO();
  const [query, setQuery] = useSearchParams();
  // ?bus=3 opens straight on bus 3 (the Buses tab links here)
  const [busInput, setBusInput] = useState(query.get("bus") ?? (buses.length === 1 ? String(buses[0]!.bus_no) : ""));
  const [busNo, setBusNo] = useState(busInput);
  const [from, setFrom] = useState(monthsBack(today, 5));
  const [to, setTo] = useState(today);
  const [view, setView] = useState<View>("month");
  const [month, setMonth] = useState(""); // day view: "" = every month

  // Look the bus up once typing pauses
  useEffect(() => {
    const next = busInput.trim();
    if (next === busNo) return;
    const timer = window.setTimeout(() => {
      setBusNo(next);
      setMonth("");
      setQuery((q) => { const n = new URLSearchParams(q); if (next) n.set("bus", next); else n.delete("bus"); return n; }, { replace: true });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [busInput, busNo, setQuery]);

  const busNumber = Number(busNo);
  const valid = /^\d+$/.test(busNo) && busNumber >= 1 && !!from && !!to && from <= to;
  const report = useAccountantData(() => getBusExpenseReport(busNumber, from, to), [busNumber, from, to], valid);
  const data = report.data;
  const days = data ? data.days.filter((d) => !month || d.date.startsWith(month)) : [];

  const presets: [string, string, string][] = [
    ["This month", monthsBack(today, 0), today],
    ["Last 3 months", monthsBack(today, 2), today],
    ["Last 6 months", monthsBack(today, 5), today],
    ["This year", `${today.slice(0, 4)}-01-01`, today],
  ];

  return (
    <div className="space-y-5">
      <div className={`${card} flex flex-wrap items-end gap-3 p-4`}>
        <Field label="Bus number">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className={inputCls + " w-40 pl-9"}
              type="number" min={1} inputMode="numeric" list="transport-bus-numbers"
              placeholder="e.g. 3" autoFocus={!busInput}
              value={busInput} onChange={(e) => setBusInput(e.target.value)}
            />
            <datalist id="transport-bus-numbers">
              {buses.map((b) => <option key={b.id} value={b.bus_no}>{b.name} ({b.registration_no})</option>)}
            </datalist>
          </div>
        </Field>
        <Field label="From"><input className={inputCls} type="date" value={from} max={to || undefined} onChange={(e) => e.target.value && setFrom(e.target.value)} /></Field>
        <Field label="To"><input className={inputCls} type="date" value={to} min={from || undefined} max={today} onChange={(e) => e.target.value && setTo(e.target.value)} /></Field>
        <div className="flex flex-wrap gap-1 pb-1">
          {presets.map(([label, f, t]) => (
            <button key={label} type="button" onClick={() => { setFrom(f); setTo(t); setMonth(""); }}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${from === f && to === t ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" disabled={!data} onClick={() => data && exportReport(data)}
          className="ml-auto inline-flex h-10 items-center gap-2 rounded-lg bg-green-700 px-4 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60">
          <Download size={16} /> Export CSV
        </button>
        {buses.length > 0 && (
          <div className="flex w-full flex-wrap items-center gap-1 text-xs text-slate-500">
            Quick pick:
            {buses.map((b) => (
              <button key={b.id} type="button" onClick={() => setBusInput(String(b.bus_no))}
                className={`rounded-md border px-2 py-0.5 font-semibold ${busNo === String(b.bus_no) ? "border-indigo-600 bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
                Bus {b.bus_no}
              </button>
            ))}
          </div>
        )}
      </div>

      {!busNo && <p className={`${card} p-6 text-center text-sm text-slate-500`}>Enter a bus number to see all its expenses day by day and month by month.</p>}
      {valid && <RequestStatus {...report} />}

      {data && <>
        <div className={`${card} flex flex-wrap items-center gap-x-6 gap-y-1 p-4 text-sm text-slate-600`}>
          <span className="text-base font-bold text-slate-900">Bus {data.bus.bus_no} · {data.bus.name}</span>
          <span>{data.bus.registration_no}</span>
          <span>{fuelLabel(data.bus.fuel_type)}</span>
          {data.bus.driver_name && <span>Driver: {data.bus.driver_name}{data.bus.driver_phone ? ` (${data.bus.driver_phone})` : ""}</span>}
          <span>Routes: {data.bus.route_names.length ? data.bus.route_names.join(", ") : "none"}</span>
          <span>{data.bus.student_count} student{data.bus.student_count === 1 ? "" : "s"}{data.bus.seating_capacity ? ` / ${data.bus.seating_capacity} seats` : ""}</span>
          {data.bus.status === "inactive" && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold">Inactive</span>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Total cost" value={money(data.totals.total_cost)} tone="text-rose-700" />
          <Stat label="Fuel cost" value={money(data.totals.fuel_cost)} />
          <Stat label="Other expenses" value={money(data.totals.other_expenses)} />
          <Stat label="Distance" value={km(data.totals.distance_km)} />
        </div>
        <p className="text-sm text-slate-600">
          Ran <strong>{data.totals.days_run}</strong> day{data.totals.days_run === 1 ? "" : "s"} · Fuel filled <strong>{litres(data.totals.fuel_litres)}</strong>
          {data.totals.km_per_litre && <> · Mileage <strong>{data.totals.km_per_litre} km/L</strong></>}
          {data.totals.cost_per_km && <> · Cost per km <strong>{money(data.totals.cost_per_km)}</strong></>}
          {data.totals.days_run > 0 && <> · Average per day run <strong>{money(Number(data.totals.total_cost) / data.totals.days_run)}</strong></>}
        </p>

        {data.days.length === 0 ? (
          <p className={`${card} p-6 text-center text-sm text-slate-500`}>No running or expenses recorded for this bus in the chosen period.</p>
        ) : <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1" role="tablist" aria-label="Report view">
              {([["month", "Month-wise", CalendarRange], ["day", "Day-wise", CalendarDays]] as const).map(([id, label, Icon]) => (
                <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)}
                  className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-semibold ${view === id ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
                  <Icon size={15} /> {label}
                </button>
              ))}
            </div>
            {view === "day" && (
              <select className={inputCls} value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month">
                <option value="">All months</option>
                {data.months.map((m) => <option key={m.month} value={m.month}>{monthName(m.month)}</option>)}
              </select>
            )}
          </div>

          {view === "month" ? (
            <RecordsTable
              columns={["Month", "Days run", "Distance", "Fuel filled", "Fuel cost", "Other expenses", "Total", "Cost / km", "Days"]}
              rows={[
                ...data.months.map((m) => ({
                  id: m.month,
                  cells: [
                    <span className="whitespace-nowrap font-medium">{monthName(m.month)}</span>,
                    m.days_run,
                    <span className="whitespace-nowrap tabular-nums">{km(m.distance_km)}</span>,
                    <span className="whitespace-nowrap tabular-nums">{litres(m.fuel_litres)}</span>,
                    <span className="whitespace-nowrap tabular-nums">{money(m.fuel_cost)}</span>,
                    <span className="whitespace-nowrap tabular-nums">{money(m.other_expenses)}</span>,
                    <strong className="whitespace-nowrap tabular-nums text-rose-700">{money(m.total_cost)}</strong>,
                    <span className="whitespace-nowrap tabular-nums">{m.cost_per_km ? money(m.cost_per_km) : "—"}</span>,
                    <button type="button" className="whitespace-nowrap text-xs font-semibold text-indigo-700 hover:underline"
                      onClick={() => { setMonth(m.month); setView("day"); }}>View days</button>,
                  ],
                })),
                {
                  id: "total",
                  cells: [
                    <strong>Total</strong>, <strong>{data.totals.days_run}</strong>,
                    <strong className="whitespace-nowrap tabular-nums">{km(data.totals.distance_km)}</strong>,
                    <strong className="whitespace-nowrap tabular-nums">{litres(data.totals.fuel_litres)}</strong>,
                    <strong className="whitespace-nowrap tabular-nums">{money(data.totals.fuel_cost)}</strong>,
                    <strong className="whitespace-nowrap tabular-nums">{money(data.totals.other_expenses)}</strong>,
                    <strong className="whitespace-nowrap tabular-nums text-rose-700">{money(data.totals.total_cost)}</strong>,
                    <strong className="whitespace-nowrap tabular-nums">{data.totals.cost_per_km ? money(data.totals.cost_per_km) : "—"}</strong>,
                    "",
                  ],
                },
              ]}
            />
          ) : (
            <RecordsTable
              columns={["Date", "Distance", "Fuel filled", "Fuel cost", "Other expenses", "Expense types", "Total"]}
              rows={days.map((d) => ({
                id: d.date,
                cells: [
                  <span className="whitespace-nowrap font-medium">{dayName(d.date)}{!d.ran && <span className="ml-1 text-xs font-normal text-slate-400">(did not run)</span>}</span>,
                  <span className="whitespace-nowrap tabular-nums">{d.ran ? km(d.distance_km) : "—"}</span>,
                  <span className="whitespace-nowrap tabular-nums">{Number(d.fuel_litres) ? litres(d.fuel_litres) : "—"}</span>,
                  <span className="whitespace-nowrap tabular-nums">{Number(d.fuel_cost) ? money(d.fuel_cost) : "—"}</span>,
                  <span className="whitespace-nowrap tabular-nums">{Number(d.other_expenses) ? money(d.other_expenses) : "—"}</span>,
                  d.categories.length ? d.categories.map(categoryLabel).join(", ") : "—",
                  <strong className="whitespace-nowrap tabular-nums text-rose-700">{money(d.total_cost)}</strong>,
                ],
              }))}
            />
          )}

          {data.categories.length > 0 && <>
            <h2 className="text-lg font-semibold text-slate-900">Other expenses by type</h2>
            <RecordsTable
              columns={["Type", "Entries", "Amount"]}
              rows={data.categories.map((row) => ({
                id: row.category,
                cells: [categoryLabel(row.category), row.count, <strong className="tabular-nums">{money(row.amount)}</strong>],
              }))}
            />
          </>}
        </>}
      </>}
    </div>
  );
}
