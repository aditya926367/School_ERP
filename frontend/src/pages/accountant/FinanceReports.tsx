import CsvExport from "./CsvExport";
import { downloadCsv } from "./exportCsv";
import { getCashFlowSummary, getDailyCollection, getPaymentModeReport, modeLabel } from "../../../api/accountantApi";
import { DateRangeFields } from "./DateRangeFields";
import { useMonthRange } from "./useAccountantData";
import { money } from "./feeFormat";
import { AccountantPageLoader, Head, RecordsTable, RequestStatus, Stat } from "./feesShared";
import { useAccountantData } from "./useAccountantData";

export default function FinanceReports() {
  const dates = useMonthRange();
  const { from, to } = dates;
  const request = useAccountantData(async () => {
    if (!from || !to) return undefined;
    const range = { from_date: from, to_date: to };
    const [daily, modes, cashFlow] = await Promise.all([
      getDailyCollection(range), getPaymentModeReport(range), getCashFlowSummary(range),
    ]);
    return { daily, modes: modes.records, cashFlow };
  }, [from, to]);
  const report = request.data;

  if (request.initialLoading) return <AccountantPageLoader label="Loading finance reports" />;

  return <div className="space-y-6 bg-slate-50 p-6">
    <Head title="Finance Reports" sub="Collections, expenses and salary payments for the selected dates." />
    <DateRangeFields {...dates} />
    <RequestStatus {...request} />
    {report && <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Fee collections" value={money(report.cashFlow.total_fee_collections)} />
        <Stat label="Total outflow" value={money(report.cashFlow.total_outflow)} />
        <Stat label="Collections less outflow" value={money(report.cashFlow.collections_less_total_outflow)} />
      </div>
      <CsvExport exportRows={() => downloadCsv("daily-collections.csv", [
        ["Date", "Payments", "Collected"],
        ...report.daily.records.map(row => [row.payment_date.slice(0, 10), row.payment_count, Number(row.total_collected)]),
      ])} />
      <h2 className="text-lg font-semibold">Daily collections</h2>
      <RecordsTable columns={["Date", "Payments", "Collected"]} rows={report.daily.records.map(row => ({
        id: row.payment_date, cells: [row.payment_date.slice(0, 10), row.payment_count, money(row.total_collected)],
      }))} />
      <h2 className="text-lg font-semibold">Payment modes</h2>
      <RecordsTable columns={["Mode", "Payments", "Collected"]} rows={report.modes.map(row => ({
        id: row.payment_mode, cells: [modeLabel(row.payment_mode), row.payment_count, money(row.total_collected)],
      }))} />
    </>}
  </div>;
}
