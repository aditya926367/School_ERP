import { DataTable as RecordsTable } from "../../components/common/ErpUI";
import { ChartNoAxesCombined, CircleCheck, Clock3, FileText, GraduationCap } from "lucide-react";
import { getClassWiseFinance, getFinanceSummary } from "../../../api/accountant/accountantApi";
import { money } from "./feeFormat";
import { AccountantPageLoader, Head, RequestStatus } from "./feesShared";
import { useAccountantData } from "./useAccountantData";

export default function MisStatus() {
  const request = useAccountantData(async () => {
    const [summary, classes] = await Promise.all([getFinanceSummary(), getClassWiseFinance()]);
    return { summary, classes: classes.classes };
  }, []);
  const summary = request.data?.summary;
  if (request.initialLoading) return <AccountantPageLoader label="Loading MIS status" />;

  return <div className="min-h-screen min-w-0 space-y-6 bg-slate-50 p-3 sm:p-6">
    <Head title="MIS Status" sub="School fee collection and outstanding balances." />
    <RequestStatus {...request} />
    {summary && <dl className="grid grid-flow-col auto-cols-[minmax(max-content,1fr)] gap-4 overflow-x-auto pb-2">
      {[
        { label: "Total billed", value: money(Number(summary.total_billed)), Icon: FileText, color: "border-blue-700 bg-blue-50 text-blue-900" },
        { label: "Collected", value: money(Number(summary.total_collected)), Icon: CircleCheck, color: "border-emerald-700 bg-emerald-50 text-emerald-900" },
        { label: "Outstanding", value: money(Number(summary.total_outstanding)), Icon: Clock3, color: "border-rose-700 bg-rose-50 text-rose-900" },
        { label: "Collection rate", value: summary.collection_efficiency + "%", Icon: ChartNoAxesCombined, color: "border-violet-700 bg-violet-50 text-violet-900" },
      ].map(({ label, value, Icon, color }) => (
        <div key={label} className={`rounded-xl border p-5 shadow-sm ${color}`}>
          <dt className="flex items-center gap-2 text-sm font-medium">
            <span className="rounded-lg bg-white/80 p-2"><Icon size={18} aria-hidden="true" /></span>
            {label}
          </dt>
          <dd className="mt-3 text-2xl font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>}
    {request.data && <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
        <GraduationCap className="text-indigo-600" aria-hidden="true" /> Class-wise collection
      </h2>
      <div className="tabular-nums [&_th]:whitespace-nowrap [&_th]:bg-indigo-50 [&_th]:text-indigo-900 [&_tbody_tr:hover]:bg-slate-50">
        <RecordsTable columns={["Academic year", "Class", "Billed", "Collected", "Outstanding", "Collection rate"]} rows={request.data.classes.map(row => ({
          id: `${row.academic_year}-${row.class_id}`,
          cells: [
            row.academic_year,
            <span className="inline-block whitespace-nowrap rounded-md bg-indigo-50 px-2 py-1 font-semibold text-indigo-800">{row.class_name ?? "—"}</span>,
            money(Number(row.total_billed)),
            <span className="font-semibold text-emerald-700">{money(Number(row.total_collected))}</span>,
            <span className={Number(row.total_outstanding) > 0 ? "font-semibold text-rose-700" : "text-slate-500"}>{money(Number(row.total_outstanding))}</span>,
            <div className="flex min-w-32 items-center gap-3">
              <div aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-violet-100">
                <div className="h-full rounded-full bg-violet-600" style={{ width: Math.min(100, Math.max(0, Number(row.collection_efficiency))) + "%" }} />
              </div>
              <span className="font-semibold text-violet-800">{row.collection_efficiency}%</span>
            </div>,
          ],
        }))} />
      </div>
    </section>}
  </div>;
}
