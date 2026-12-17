import { DataTable as RecordsTable, KpiCard as Stat } from "../../components/common/ErpUI";
import { useEffect, useState, type ReactNode } from "react";
import { Bus, Download, FileText } from "lucide-react";
import { Link } from "react-router-dom";
import { categoryLabel, getTransportSummary } from "../../../api/accountant/transportApi";
import { downloadCsv } from "./exportCsv";
import { getCashFlowSummary, getDailyCollection, getPaymentModeReport, modeLabel } from "../../../api/accountant/accountantApi";
import { getSchoolHeader } from "../../../api/admin/schoolProfileApi";
import { DateRangeFields } from "./DateRangeFields";
import { errorMessage, useAccountantData, useMonthRange } from "./useAccountantData";
import { money } from "./feeFormat";
import { AccountantPageLoader, Head, RequestStatus } from "./feesShared";
import {
  financeReportCsvRows, printFinanceReport, reportDate, reportFileName, type FinanceReportData,
} from "./financeReportExport";

function loginSchoolName() {
  try { return JSON.parse(localStorage.getItem("logged_in_user") || "{}").schoolName || ""; }
  catch { return ""; }
}

// School name and address for the report heading (same source as the main header).
function useSchoolHeading() {
  const [school, setSchool] = useState({ name: loginSchoolName() || "School", address: "" });
  useEffect(() => {
    let cancelled = false;
    getSchoolHeader().then(data => {
      if (cancelled || !data) return;
      const address = [data.address, data.city, data.state, data.postal_code]
        .map(part => part?.trim()).filter(Boolean).join(", ");
      setSchool({ name: data.name || loginSchoolName() || "School", address });
    }).catch(() => { /* keep the login name */ });
    return () => { cancelled = true; };
  }, []);
  return school;
}

const btnBase = "inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60";

function ExportButton({ icon, label, className, disabled, onClick }: {
  icon: ReactNode; label: string; className: string; disabled?: boolean; onClick: () => void;
}) {
  return <button type="button" className={`${btnBase} ${className}`} disabled={disabled} onClick={onClick}>
    {icon}{label}
  </button>;
}

export default function FinanceReports() {
  const dates = useMonthRange();
  const { from, to } = dates;
  const school = useSchoolHeading();
  const [exportError, setExportError] = useState("");
  const request = useAccountantData(async () => {
    if (!from || !to) return undefined;
    const range = { from_date: from, to_date: to };
    const [daily, modes, cashFlow] = await Promise.all([
      getDailyCollection(range), getPaymentModeReport(range), getCashFlowSummary(range),
    ]);
    // Transport costs per bus for the same dates (only when the school has the module)
    const transport = cashFlow.feature_access?.TRANSPORT
      ? await getTransportSummary(from, to).catch(() => null)
      : null;
    return { daily, modes: modes.records, cashFlow, transport };
  }, [from, to]);
  const report = request.data;

  if (request.initialLoading) return <AccountantPageLoader label="Loading finance reports" />;

  // Exports use the figures shown on screen, for the dates they were loaded for.
  const exportData = (): FinanceReportData | null => report ? {
    schoolName: school.name,
    schoolAddress: school.address,
    from: report.daily.from_date?.slice(0, 10) || from,
    to: report.daily.to_date?.slice(0, 10) || to,
    daily: report.daily.records,
    modes: report.modes,
    cashFlow: report.cashFlow,
    transport: report.transport,
  } : null;

  const run = (action: (data: FinanceReportData) => void) => () => {
    const data = exportData();
    if (!data) return;
    setExportError("");
    try { action(data); }
    catch (error) { setExportError(errorMessage(error)); }
  };

  const totalPayments = report?.daily.records.reduce((sum, row) => sum + row.payment_count, 0) ?? 0;
  const busy = !report || request.loading;

  return <div className="space-y-6 bg-slate-50 p-6">
    <Head title="Finance Reports" sub="Collections, expenses, salary payments and transport costs for the selected dates." />
    <DateRangeFields {...dates}>
      <div className="ml-auto flex flex-wrap gap-3">
        <ExportButton icon={<FileText size={16} />} label="Export PDF" disabled={busy}
          className="bg-utility text-white hover:bg-blue-800"
          onClick={run(data => printFinanceReport(data, reportFileName(data, "pdf").replace(/\.pdf$/, "")))} />
        <ExportButton icon={<Download size={16} />} label="Export CSV" disabled={busy}
          className="bg-utility text-white hover:bg-blue-800"
          onClick={run(data => downloadCsv(reportFileName(data, "csv"), financeReportCsvRows(data)))} />
      </div>
    </DateRangeFields>
    {exportError && <p role="alert" className="text-sm text-red-700">{exportError}</p>}
    <RequestStatus {...request} />
    {report && <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total fee collection" value={money(report.cashFlow.total_fee_collections)} tone="text-[#27348b]" />
        <Stat label="Total outflow" value={money(report.cashFlow.total_outflow)} tone="text-[#27348b]" />
        <Stat label="Net cash flow" value={money(report.cashFlow.collections_less_total_outflow)} tone="text-[#27348b]" />
        <Stat label="Total payments" value={String(totalPayments)} tone="text-[#27348b]" />
      </div>
      <h2 className="text-lg font-semibold">Daily fee collection</h2>
      <RecordsTable columns={["Date", "Payments", "Collected"]} rows={report.daily.records.map(row => ({
        id: row.payment_date, cells: [reportDate(row.payment_date), row.payment_count, money(row.total_collected)],
      }))} />
      <h2 className="text-lg font-semibold">Payment modes</h2>
      <RecordsTable columns={["Mode", "Payments", "Collected"]} rows={report.modes.map(row => ({
        id: row.payment_mode, cells: [modeLabel(row.payment_mode), row.payment_count, money(row.total_collected)],
      }))} />
      <h2 className="text-lg font-semibold">Income and outflow summary</h2>
      <RecordsTable columns={["Particular", "Amount"]} rows={[
        { id: "fee", cells: ["Fee collection", money(report.cashFlow.total_fee_collections)] },
        { id: "exp", cells: ["Paid expenses", money(report.cashFlow.total_paid_expenses)] },
        { id: "sal", cells: ["Salary payments", money(report.cashFlow.total_salary_payments)] },
        { id: "trn", cells: ["Transport (fuel + bus expenses)", money(report.cashFlow.total_transport_expenses ?? "0")] },
        { id: "out", total: "subtotal", cells: ["Total outflow", money(report.cashFlow.total_outflow)] },
        { id: "net", total: "grand", cells: ["Net cash flow", money(report.cashFlow.collections_less_total_outflow)] },
      ]} />

      {report.transport && <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><Bus size={18} className="text-amber-600" /> Transport costs</h2>
          <Link to="/transport" className="text-sm font-semibold text-[#27348b] hover:underline">Open Transport</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Total transport cost" value={money(report.transport.totals.total_cost)} tone="text-rose-700" />
          <Stat label="Fuel cost" value={money(report.transport.totals.fuel_cost)} />
          <Stat label="Other bus expenses" value={money(report.transport.totals.other_expenses)} />
          <Stat label="Distance covered" value={`${Number(report.transport.totals.distance_km).toLocaleString("en-IN")} km`} />
        </div>
        <RecordsTable columns={["Bus", "Distance", "Fuel filled", "Fuel cost", "Other expenses", "Total", "Cost / km"]} rows={report.transport.buses.map(bus => ({
          id: bus.id, cells: [
            <span className="whitespace-nowrap font-medium">Bus {bus.bus_no} · {bus.name}</span>,
            `${Number(bus.distance_km).toLocaleString("en-IN")} km`,
            `${Number(bus.fuel_litres).toLocaleString("en-IN")} L`,
            money(bus.fuel_cost), money(bus.other_expenses),
            <strong>{money(bus.total_cost)}</strong>,
            bus.cost_per_km ? money(bus.cost_per_km) : "—",
          ],
        }))} />
        {report.transport.categories.length > 0 && (
          <RecordsTable columns={["Bus expense type", "Entries", "Amount"]} rows={report.transport.categories.map(row => ({
            id: row.category, cells: [categoryLabel(row.category), row.count, money(row.amount)],
          }))} />
        )}
      </>}
    </>}
  </div>;
}
