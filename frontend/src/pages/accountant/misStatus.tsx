import { getClassWiseFinance, getFinanceSummary } from "../../../api/accountantApi";
import { money } from "./feeFormat";
import { AccountantPageLoader, Head, RecordsTable, RequestStatus, Stat } from "./feesShared";
import { useAccountantData } from "./useAccountantData";

export default function MisStatus() {
  const request = useAccountantData(async () => {
    const [summary, classes] = await Promise.all([getFinanceSummary(), getClassWiseFinance()]);
    return { summary, classes: classes.classes };
  }, []);
  const summary = request.data?.summary;
  if (request.initialLoading) return <AccountantPageLoader label="Loading MIS status" />;

  return <div className="min-h-screen space-y-6 bg-slate-50 p-6">
    <Head title="MIS Status" sub="School fee collection and outstanding balances." />
    <RequestStatus {...request} />
    {summary && <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label="Total billed" value={money(Number(summary.total_billed))} />
      <Stat label="Collected" value={money(Number(summary.total_collected))} />
      <Stat label="Outstanding" value={money(Number(summary.total_outstanding))} />
      <Stat label="Collection rate" value={summary.collection_efficiency + "%"} />
    </div>}
    {request.data && <RecordsTable columns={["Academic year", "Class", "Billed", "Collected", "Outstanding", "Collection rate"]} rows={request.data.classes.map(row => ({
      id: `${row.academic_year}-${row.class_id}`,
      cells: [row.academic_year, row.class_name ?? "—", money(Number(row.total_billed)), money(Number(row.total_collected)), money(Number(row.total_outstanding)), row.collection_efficiency + "%"],
    }))} />}
  </div>;
}
