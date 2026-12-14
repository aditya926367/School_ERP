import { useState } from "react";
import { getFeeLogs } from "../../../api/accountantApi";
import { AccountantPageLoader, Head, inputCls, RecordsTable, RequestStatus } from "./feesShared";
import { DateRangeFields } from "./DateRangeFields";
import { useMonthRange } from "./useAccountantData";
import { useAccountantData } from "./useAccountantData";

export default function FeeLogs() {
  const range = useMonthRange();
  const { from, to } = range;
  const [search, setSearch] = useState("");
  const request = useAccountantData(async () =>
    from && to ? getFeeLogs({ from_date: from, to_date: to, search }) : undefined,
    [from, to, search],
  );

  if (request.initialLoading) return <AccountantPageLoader label="Loading fee logs" />;

  return <div className="min-h-screen space-y-6 bg-slate-50 p-6">
    <Head title="Fee Logs" sub="Fee activity recorded by the school." />
    <DateRangeFields {...range} />
    <input className={inputCls} aria-label="Search fee logs" placeholder="Search logs" value={search} onChange={event => setSearch(event.target.value)} />
    <RequestStatus {...request} />
    {request.data?.truncated && <p>Narrow the date range to see older entries.</p>}
    {request.data && <RecordsTable columns={["Time", "User", "Action", "Details"]} rows={request.data.logs.map((log, index) => ({
      id: `${log.time}-${log.reference}-${index}`,
      cells: [new Date(log.time).toLocaleString(), log.user ?? "—", log.action, log.detail],
    }))} />}
  </div>;
}
