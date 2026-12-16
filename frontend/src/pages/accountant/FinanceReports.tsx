import { useEffect, useState, type ReactNode } from "react";
import { Download, FileText } from "lucide-react";
import { downloadCsv } from "./exportCsv";
import { getCashFlowSummary, getDailyCollection, getPaymentModeReport, modeLabel } from "../../../api/accountantApi";
import { getSchoolHeader } from "../../../api/schoolProfileApi";
import { DateRangeFields } from "./DateRangeFields";
import { errorMessage, useAccountantData, useMonthRange } from "./useAccountantData";
import { money } from "./feeFormat";
import { AccountantPageLoader, Head, RecordsTable, RequestStatus, Stat } from "./feesShared";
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
    return { daily, modes: modes.records, cashFlow };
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
    <Head title="Finance Reports" sub="Collections, expenses and salary payments for the selected dates." />
    <DateRangeFields {...dates} />
    <div className="space-y-2">
      <div className="flex flex-wrap gap-3">
        <ExportButton icon={<FileText size={16} />} label="Export PDF" disabled={busy}
          className="bg-[#27348b] text-white hover:bg-[#1f2a73]"
          onClick={run(data => printFinanceReport(data, reportFileName(data, "pdf").replace(/\.pdf$/, "")))} />
        <ExportButton icon={<Download size={16} />} label="Export CSV" disabled={busy}
          className="bg-green-700 text-white hover:bg-green-800"
          onClick={run(data => downloadCsv(reportFileName(data, "csv"), financeReportCsvRows(data)))} />
      </div>
      {exportError && <p role="alert" className="text-sm text-red-700">{exportError}</p>}
    </div>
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
        { id: "out", cells: ["Total outflow", money(report.cashFlow.total_outflow)] },
        { id: "net", cells: ["Net cash flow", money(report.cashFlow.collections_less_total_outflow)] },
      ]} />
    </>}
  </div>;
}
