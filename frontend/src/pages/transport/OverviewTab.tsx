// Transport costs for a period: per bus and per type of expense
import { useState } from "react";
import { Download } from "lucide-react";
import { downloadCsv } from "../accountant/exportCsv";
import { categoryLabel, fuelLabel, getTransportSummary } from "../../../api/accountant/transportApi";
import { money, todayISO } from "../accountant/feeFormat";
import { RecordsTable, RequestStatus, Stat } from "../accountant/feesShared";
import { useAccountantData } from "../accountant/useAccountantData";
import { Field } from "./shared";
import { inputCls, km, litres, monthStart } from "./utils";

export default function OverviewTab() {
  const today = todayISO();
  const [from, setFrom] = useState(monthStart(today));
  const [to, setTo] = useState(today);
  const valid = !!from && !!to && from <= to;
  const summary = useAccountantData(() => getTransportSummary(from, to), [from, to], valid);
  const data = summary.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="From"><input className={inputCls} type="date" value={from} max={to || undefined} onChange={(e) => e.target.value && setFrom(e.target.value)} /></Field>
        <Field label="To"><input className={inputCls} type="date" value={to} min={from || undefined} onChange={(e) => e.target.value && setTo(e.target.value)} /></Field>
        <p className="pb-2 text-sm text-slate-500">Fuel from the daily logs plus every other bus expense.</p>
        <button type="button" disabled={!data} onClick={() => data && downloadCsv(`transport-report-${data.from_date}-to-${data.to_date}.csv`, [
          ["Transport Report"], ["From", data.from_date], ["To", data.to_date], [],
          ["Bus", "Registration", "Fuel", "Days run", "Distance (km)", "Fuel (litres)", "Mileage (km/L)", "Fuel cost", "Other expenses", "Total", "Cost per km"],
          ...data.buses.map((b) => [`Bus ${b.bus_no} · ${b.name}`, b.registration_no, fuelLabel(b.fuel_type), b.days, Number(b.distance_km), Number(b.fuel_litres), b.km_per_litre ? Number(b.km_per_litre) : "", Number(b.fuel_cost), Number(b.other_expenses), Number(b.total_cost), b.cost_per_km ? Number(b.cost_per_km) : ""]),
          ["Total", "", "", "", Number(data.totals.distance_km), Number(data.totals.fuel_litres), "", Number(data.totals.fuel_cost), Number(data.totals.other_expenses), Number(data.totals.total_cost), data.totals.cost_per_km ? Number(data.totals.cost_per_km) : ""],
          [],
          ["Bus expense type", "Entries", "Amount"],
          ...data.categories.map((r) => [categoryLabel(r.category), r.count, Number(r.amount)]),
        ])} className="ml-auto inline-flex h-10 items-center gap-2 rounded-lg bg-green-700 px-4 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60">
          <Download size={16} /> Export CSV
        </button>
      </div>

      <RequestStatus {...summary} />
      {data && <>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Total transport cost" value={money(data.totals.total_cost)} tone="text-rose-700" />
          <Stat label="Fuel cost" value={money(data.totals.fuel_cost)} />
          <Stat label="Other bus expenses" value={money(data.totals.other_expenses)} />
          <Stat label="Distance covered" value={km(data.totals.distance_km)} />
        </div>
        <p className="text-sm text-slate-600">
          Fuel filled: <strong>{litres(data.totals.fuel_litres)}</strong>
          {data.totals.cost_per_km && <> · Cost per km: <strong>{money(data.totals.cost_per_km)}</strong></>}
        </p>

        <h2 className="text-lg font-semibold text-slate-900">Per bus</h2>
        <RecordsTable
          columns={["Bus", "Fuel", "Days run", "Distance", "Fuel filled", "Mileage", "Fuel cost", "Other expenses", "Total", "Cost / km"]}
          rows={data.buses.map((bus) => ({
            id: bus.id,
            cells: [
              <span className="whitespace-nowrap font-medium">Bus {bus.bus_no} · {bus.name}{bus.status === "inactive" && <span className="ml-1 text-xs text-slate-400">(inactive)</span>}</span>,
              fuelLabel(bus.fuel_type),
              bus.days,
              <span className="whitespace-nowrap tabular-nums">{km(bus.distance_km)}</span>,
              <span className="whitespace-nowrap tabular-nums">{litres(bus.fuel_litres)}</span>,
              <span className="whitespace-nowrap tabular-nums">{bus.km_per_litre ? `${bus.km_per_litre} km/L` : "—"}</span>,
              <span className="whitespace-nowrap tabular-nums">{money(bus.fuel_cost)}</span>,
              <span className="whitespace-nowrap tabular-nums">{money(bus.other_expenses)}</span>,
              <strong className="whitespace-nowrap tabular-nums text-rose-700">{money(bus.total_cost)}</strong>,
              <span className="whitespace-nowrap tabular-nums">{bus.cost_per_km ? money(bus.cost_per_km) : "—"}</span>,
            ],
          }))}
        />

        <h2 className="text-lg font-semibold text-slate-900">Other expenses by type</h2>
        <RecordsTable
          columns={["Type", "Entries", "Amount"]}
          rows={data.categories.map((row) => ({
            id: row.category,
            cells: [categoryLabel(row.category), row.count, <strong className="tabular-nums">{money(row.amount)}</strong>],
          }))}
        />
      </>}
    </div>
  );
}
