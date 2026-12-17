// Transport: the accountant records bus running, fuel and expenses (with receipts);
// the admin also manages routes and which student travels on which bus.
// Backend: /api/accountant/transport (api/transportApi.ts)
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BarChart3, Bus, Fuel, MapPinned, Wrench } from "lucide-react";
import { getVehicles } from "../../../api/accountant/transportApi";
import { AccountantPageLoader, RequestStatus } from "../accountant/feesShared";
import { useAccountantData } from "../accountant/useAccountantData";
import BusesTab from "./BusesTab";
import DailyLogTab from "./DailyLogTab";
import ExpensesTab from "./ExpensesTab";
import OverviewTab from "./OverviewTab";
import RoutesTab from "./RoutesTab";
import { isAdminUser } from "./utils";

const TABS = [
  { id: "overview", label: "Overview", icon: BarChart3 },
  { id: "buses", label: "Buses", icon: Bus },
  { id: "daily", label: "Daily log & fuel", icon: Fuel },
  { id: "expenses", label: "Bus expenses", icon: Wrench },
  { id: "routes", label: "Routes & students", icon: MapPinned },
] as const;

type TabId = (typeof TABS)[number]["id"];

export default function TransportPage() {
  const admin = isAdminUser();
  const [query, setQuery] = useSearchParams();
  const tab: TabId = TABS.some((t) => t.id === query.get("tab")) ? (query.get("tab") as TabId) : "overview";
  const buses = useAccountantData(getVehicles, []);
  const [notice, setNotice] = useState("");

  // A success message disappears after a few seconds
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  if (buses.initialLoading) return <AccountantPageLoader label="Loading transport" />;

  // Every change can alter the odometer / student counts shown on the buses
  const changed = (message: string) => { setNotice(message); buses.reload(); };
  const list = buses.data ?? [];

  return (
    <div className="space-y-6 bg-slate-50 p-6">
      <div>
        <p className="text-sm text-gray-500">{admin ? "Fees & Finance" : "Transport"}</p>
        <h1 className="mt-1 text-2xl font-bold text-gray-900">Transport</h1>
        <p className="mt-1 text-sm text-gray-500">
          {admin
            ? "School buses, their daily running, fuel and expenses, routes and which student travels on which bus."
            : "Record each bus's daily km and fuel, and every bus expense with its receipt."}
        </p>
      </div>

      <nav className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1" aria-label="Transport sections">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setQuery({ tab: id }, { replace: true })}
            aria-current={tab === id ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              tab === id ? "bg-[#27348b] text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </nav>

      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</p>}
      <RequestStatus {...buses} />

      {buses.data && <>
        {list.length === 0 && tab !== "buses" && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Add the school's buses first (Buses tab).
          </p>
        )}
        {tab === "overview" && <OverviewTab />}
        {tab === "buses" && <BusesTab buses={list} onChanged={changed} />}
        {tab === "daily" && <DailyLogTab buses={list} onChanged={changed} />}
        {tab === "expenses" && <ExpensesTab buses={list} onChanged={changed} />}
        {tab === "routes" && <RoutesTab buses={list} admin={admin} onChanged={changed} />}
      </>}
    </div>
  );
}
