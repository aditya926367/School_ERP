// Transport: the accountant records bus running, fuel and expenses (with receipts);
// the admin also manages routes and which student travels on which bus.
// Each section has its own address (/transport/<tab>) so the sidebar can link to it.
// Backend: /api/accountant/transport (api/transportApi.ts)
import { useEffect, useState } from "react";
import { Navigate, NavLink, useParams, useSearchParams } from "react-router-dom";
import { getVehicles } from "../../../api/accountant/transportApi";
import { AccountantPageLoader, RequestStatus } from "../accountant/feesShared";
import { useAccountantData } from "../accountant/useAccountantData";
import AssignTab from "./AssignTab";
import BusesTab from "./BusesTab";
import BusReportTab from "./BusReportTab";
import DailyLogTab from "./DailyLogTab";
import ExpensesTab from "./ExpensesTab";
import OverviewTab from "./OverviewTab";
import RoutesTab from "./RoutesTab";
import { TRANSPORT_TABS, type TransportTabId } from "./tabs";
import { isAdminUser } from "./utils";

export default function TransportPage() {
  const { tab: tabParam } = useParams();
  const [query] = useSearchParams();
  const tab = TRANSPORT_TABS.find((t) => t.id === tabParam)?.id;

  // /transport and old /transport?tab=routes links land on the right section
  if (!tab) {
    const old = TRANSPORT_TABS.find((t) => t.id === query.get("tab"))?.id ?? "overview";
    return <Navigate to={`/transport/${old}`} replace />;
  }
  return <TransportSection tab={tab} />;
}

function TransportSection({ tab }: { tab: TransportTabId }) {
  const admin = isAdminUser();
  const buses = useAccountantData(getVehicles, []);
  const [notice, setNotice] = useState("");
  const current = TRANSPORT_TABS.find((t) => t.id === tab)!;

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
        <p className="text-sm text-gray-500">Transport</p>
        <h1 className="mt-1 text-2xl font-bold text-gray-900">{current.id === "overview" ? "Transport" : current.label}</h1>
        <p className="mt-1 text-sm text-gray-500">
          {admin ? current.adminHint : current.hint}
        </p>
      </div>

      {/* The admin / accountant layout already shows these links above the page (SubNav) */}
      <nav className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 [[data-erp]_&]:hidden" aria-label="Transport sections">
        {TRANSPORT_TABS.map(({ id, label, icon: Icon }) => (
          <NavLink
            key={id}
            to={`/transport/${id}`}
            replace
            className={({ isActive }) => `inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              isActive ? "bg-[#27348b] text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Icon size={16} /> {label}
          </NavLink>
        ))}
      </nav>

      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</p>}
      <RequestStatus {...buses} />

      {buses.data && <>
        {list.length === 0 && tab !== "buses" && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Add the school's buses first (<NavLink to="/transport/buses" className="font-semibold underline">Buses</NavLink>).
          </p>
        )}
        {tab === "overview" && <OverviewTab />}
        {tab === "buses" && <BusesTab buses={list} onChanged={changed} />}
        {tab === "assign" && <AssignTab buses={list} admin={admin} onChanged={changed} />}
        {tab === "daily" &&<DailyLogTab buses={list} onChanged={changed} />}
        {tab === "expenses" && <ExpensesTab buses={list} onChanged={changed} />}
        {tab === "bus-report" && <BusReportTab buses={list} />}
        {tab === "routes" && <RoutesTab buses={list} admin={admin} onChanged={changed} />}
      </>}
    </div>
  );
}
