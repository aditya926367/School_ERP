import { DataTable as RecordsTable } from "../../components/common/ErpUI";
import { getFeeProjection } from "../../../api/accountant/accountantApi";
import { money } from "./feeFormat";
import { AccountantPageLoader, Head, RequestStatus } from "./feesShared";
import { useAccountantData } from "./useAccountantData";

export default function MonthlyProjection() {
  const request = useAccountantData(async () => getFeeProjection(), []);

  if (request.initialLoading) return <AccountantPageLoader label="Loading monthly projection" />;

  return <div className="min-h-screen space-y-6 bg-slate-50 p-6">
    <Head title="Monthly Projection" sub={request.data?.academic_year.name ?? "Fee totals by month."} />
    <RequestStatus {...request} />
    {request.data && <RecordsTable columns={["Month", "Billed", "Collected", "Outstanding", "Overdue"]} rows={request.data.months.map(month => ({
      id: month.month,
      cells: [month.month, money(Number(month.billed)), money(Number(month.collected)), money(Number(month.outstanding)), money(Number(month.overdue))],
    }))} />}
  </div>;
}
