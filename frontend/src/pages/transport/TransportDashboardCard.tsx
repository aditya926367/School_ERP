// Transport section on the admin dashboard: this month's bus costs, buses,
// routes and students on buses, with links into the Transport pages.
import { Bus, MapPinned, ReceiptIndianRupee, Route as RouteIcon, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getRoutes, getTransportSummary, getVehicles } from "../../../api/accountant/transportApi";
import DotsLoader from "../../components/common/DotsLoader";
import { money, todayISO } from "../accountant/feeFormat";
import { useAccountantData } from "../accountant/useAccountantData";
import { km, monthStart } from "./utils";

export default function TransportDashboardCard() {
  const navigate = useNavigate();
  const today = todayISO();
  const from = monthStart(today);
  const state = useAccountantData(
    () => Promise.all([getTransportSummary(from, today), getVehicles(), getRoutes()]),
    [from, today],
  );
  const [summary, buses, routes] = state.data ?? [];
  const monthLabel = new Date(`${from}T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  const activeRoutes = routes?.filter((r) => r.status === "active") ?? [];
  const students = activeRoutes.reduce((n, r) => n + r.student_count, 0);
  const topBuses = [...(summary?.buses ?? [])]
    .filter((b) => Number(b.total_cost) > 0)
    .sort((a, b) => Number(b.total_cost) - Number(a.total_cost))
    .slice(0, 4);

  const counts: [string, number, LucideIcon][] = [
    ["Active buses", buses?.filter((b) => b.status === "active").length ?? 0, Bus],
    ["Active routes", activeRoutes.length, RouteIcon],
    ["Students on buses", students, Users],
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">Transport</h2>
          <p className="mt-1 text-sm text-slate-500">Bus costs in {monthLabel}, routes and students on buses</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {([
            ["Bus routes & students", "/transport/routes", MapPinned],
            ["Bus-wise expenses", "/transport/bus-report", ReceiptIndianRupee],
            ["Open transport", "/transport/overview", Bus],
          ] as const).map(([label, to, Icon]) => (
            <button key={to} type="button" onClick={() => navigate(to)}
              className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-600 hover:text-white">
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>
      </div>

      {state.error ? (
        <p role="alert" className="mt-4 text-sm text-rose-700">
          Could not load transport: {state.error} <button type="button" className="underline" onClick={state.reload}>Retry</button>
        </p>
      ) : !state.data ? (
        <div className="mt-6 flex justify-center"><DotsLoader size="sm" label="Loading transport" /></div>
      ) : buses!.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">
          No buses added yet. <button type="button" className="font-semibold text-indigo-600 underline" onClick={() => navigate("/transport/buses")}>Add the school's buses</button>
        </p>
      ) : (
        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="col-span-2 rounded-lg bg-rose-50 p-4 sm:col-span-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-700/80">Total bus cost this month</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-rose-700">{money(summary!.totals.total_cost)}</p>
              <p className="mt-1 text-xs text-slate-600">
                Fuel {money(summary!.totals.fuel_cost)} · Other {money(summary!.totals.other_expenses)} · {km(summary!.totals.distance_km)}
              </p>
            </div>
            {counts.map(([label, value, Icon]) => (
              <div key={label} className="rounded-lg border border-slate-100 p-3">
                <p className="flex items-center gap-1.5 text-xs text-slate-500"><Icon size={13} /> {label}</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">{value}</p>
              </div>
            ))}
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold text-slate-700">Costliest buses this month</h3>
            {topBuses.length === 0 ? (
              <p className="text-sm text-slate-500">No bus expenses recorded this month.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {topBuses.map((b) => (
                  <li key={b.id}>
                    <button type="button" onClick={() => navigate(`/transport/bus-report?bus=${b.bus_no}`)}
                      className="flex w-full items-center justify-between gap-3 py-2 text-left text-sm hover:text-indigo-700">
                      <span className="min-w-0 truncate"><strong>Bus {b.bus_no}</strong> · {b.name}</span>
                      <span className="shrink-0 tabular-nums font-semibold">{money(b.total_cost)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
