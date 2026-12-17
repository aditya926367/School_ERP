import { DataTable as RecordsTable } from "../../components/common/ErpUI";
import { useState } from "react";
import { ClipboardList, FileText, Receipt, UserCheck } from "lucide-react";
import { getFeeLogs } from "../../../api/accountant/accountantApi";
import { AccountantPageLoader, Head, inputCls, RequestStatus } from "./feesShared";
import { DateRangeFields } from "./DateRangeFields";
import { useAccountantData, useMonthRange } from "./useAccountantData";

const metrics = [
  { label: "Entries shown", action: null, Icon: ClipboardList, color: "border-blue-700 bg-blue-50 text-blue-900" },
  { label: "Payments collected", action: "Payment collected", Icon: Receipt, color: "border-emerald-700 bg-emerald-50 text-emerald-900" },
  { label: "Bills generated", action: "Bill generated", Icon: FileText, color: "border-violet-700 bg-violet-50 text-violet-900" },
  { label: "Fees assigned", action: "Fee assigned", Icon: UserCheck, color: "border-amber-700 bg-amber-50 text-amber-900" },
];

function actionColor(action: string) {
  if (action === "Bill cancelled" || action === "Payment failed") return "bg-rose-50 text-rose-800";
  return metrics.find(metric => metric.action === action)?.color ?? "bg-slate-100 text-slate-700";
}

export default function FeeLogs() {
  const range = useMonthRange();
  const { from, to } = range;
  const [search, setSearch] = useState("");
  const request = useAccountantData(async () =>
    from && to ? getFeeLogs({ from_date: from, to_date: to, search }) : undefined,
    [from, to, search],
  );

  if (request.initialLoading) return <AccountantPageLoader label="Loading fee logs" />;

  const logs = request.data?.logs;
  return <div className="min-h-screen min-w-0 space-y-6 bg-slate-50 p-3 sm:p-6">
    <Head title="Fee Logs" sub="Fee activity recorded by the school." />
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-indigo-100 bg-white p-4 text-sm font-medium text-indigo-950 shadow-sm">
      <DateRangeFields {...range} />
      <input type="search" className={inputCls + " min-w-0 flex-1 basis-56"} aria-label="Search fee logs" placeholder="Search by user, action or details" value={search} onChange={event => setSearch(event.target.value)} />
    </div>
    <RequestStatus {...request} />
    {request.data?.truncated && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Counts cover only the entries shown. Narrow the date range to see older entries.</p>}
    {logs && <>
      <dl aria-label="Counts for displayed fee logs" className="grid grid-flow-col auto-cols-[minmax(max-content,1fr)] gap-4 overflow-x-auto pb-2">
        {metrics.map(({ label, action, Icon, color }) => (
          <div key={label} className={`rounded-xl border p-5 shadow-sm ${color}`}>
            <dt className="flex items-center gap-2 text-sm font-medium">
              <span className="rounded-lg bg-white/80 p-2"><Icon size={18} aria-hidden="true" /></span>
              {label}
            </dt>
            <dd className="mt-3 text-2xl font-bold tabular-nums">
              {action ? logs.filter(log => log.action === action).length : logs.length}
            </dd>
          </div>
        ))}
      </dl>
      <div className="[&_th]:bg-indigo-50 [&_th]:text-indigo-900 [&_tbody_tr:hover]:bg-slate-50">
        <RecordsTable columns={["Time", "User", "Action", "Details"]} rows={logs.map((log, index) => ({
          id: `${log.time}-${log.reference}-${index}`,
          cells: [
            <span className="whitespace-nowrap tabular-nums">{new Date(log.time).toLocaleString()}</span>,
            <span className="font-medium text-indigo-900">{log.user ?? "—"}</span>,
            <span className={`inline-block rounded-lg px-3 py-1 text-xs font-semibold ${actionColor(log.action)}`}>{log.action}</span>,
            <span className="block min-w-[14rem] max-w-[32rem] [overflow-wrap:anywhere]">{log.detail}</span>,
          ],
        }))} />
      </div>
    </>}
  </div>;
}
