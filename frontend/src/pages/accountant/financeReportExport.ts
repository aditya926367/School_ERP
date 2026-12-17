// Formatted Finance Report: one data shape, three outputs.
// - Print / PDF: a styled page printed from a hidden frame (PDF = "Save as PDF"
//   in the print dialog, so no PDF library is needed).
// - CSV: the same sections as plain rows.
import { modeLabel, type PaymentMode } from "../../../api/accountant/accountantApi";
import { money } from "./feeFormat";
import { categoryLabel, type TransportSummary } from "../../../api/accountant/transportApi";

export type FinanceReportData = {
  schoolName: string;
  schoolAddress: string;
  from: string; // YYYY-MM-DD
  to: string;
  daily: { payment_date: string; payment_count: number; total_collected: string }[];
  modes: { payment_mode: PaymentMode; payment_count: number; total_collected: string }[];
  cashFlow: {
    total_fee_collections: string;
    total_paid_expenses: string;
    total_salary_payments: string;
    total_transport_expenses?: string;
    total_outflow: string;
    collections_less_total_outflow: string;
  };
  // Transport module: per-bus costs for the same dates (absent when the module is off)
  transport?: TransportSummary | null;
};

const kmText = (value: string | number) => `${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 1 })} km`;

const num = (value: string | number) => Number(value) || 0;

export function reportDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(y, m - 1, d)));
}

function generatedOn() {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata",
  }).format(new Date());
}

function totals(report: FinanceReportData) {
  return {
    payments: report.daily.reduce((sum, row) => sum + row.payment_count, 0),
    collected: report.daily.reduce((sum, row) => sum + num(row.total_collected), 0),
    modePayments: report.modes.reduce((sum, row) => sum + row.payment_count, 0),
    modeCollected: report.modes.reduce((sum, row) => sum + num(row.total_collected), 0),
  };
}

export function reportFileName(report: FinanceReportData, extension: string) {
  return `finance-report-${report.from}-to-${report.to}.${extension}`;
}

// ---------- Print / PDF ----------

const esc = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function reportHtml(report: FinanceReportData, title: string) {
  const t = totals(report);
  const c = report.cashFlow;
  const stat = (label: string, value: string) =>
    `<div class="stat"><div class="label">${esc(label)}</div><div class="value">${esc(value)}</div></div>`;
  const row = (cells: string[], cls = "") =>
    `<tr class="${cls}">${cells.map(cell => `<td>${esc(cell)}</td>`).join("")}</tr>`;
  const empty = (cols: number) => `<tr><td colspan="${cols}" class="none">No payments in this period</td></tr>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: "Segoe UI", Arial, sans-serif; color: #111827; margin: 0; font-size: 12px; }
    .head { text-align: center; border-bottom: 1px solid #d1d5db; padding-bottom: 10px; }
    .head h1 { font-size: 20px; margin: 0; letter-spacing: .5px; }
    .head p { margin: 4px 0 0; color: #4b5563; }
    .title { text-align: center; margin: 14px 0 12px; }
    .title h2 { font-size: 16px; margin: 0 0 4px; }
    .title p { margin: 2px 0; color: #374151; }
    .stats { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; margin-bottom: 16px; }
    .stat { background: #f3f4f8; border-radius: 6px; padding: 10px 12px; }
    .stat .label { color: #4b5563; font-size: 11px; }
    .stat .value { color: #27348b; font-size: 16px; font-weight: 700; margin-top: 4px; }
    h3 { font-size: 13px; margin: 18px 0 6px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 6px 4px; border-bottom: 1px solid #e5e7eb; text-align: right; }
    th:first-child, td:first-child { text-align: left; }
    th { font-weight: 600; border-bottom: 1px solid #9ca3af; }
    tr.total td { font-weight: 700; border-top: 1px solid #9ca3af; }
    td.none { text-align: center; color: #6b7280; }
    .foot { display: flex; justify-content: space-between; margin-top: 48px; color: #374151; }
    .note { margin-top: 18px; color: #6b7280; font-size: 10px; text-align: center; }
    tr { break-inside: avoid; }
  </style></head><body>
    <div class="head"><h1>${esc(report.schoolName.toUpperCase())}</h1>${report.schoolAddress ? `<p>${esc(report.schoolAddress)}</p>` : ""}</div>
    <div class="title"><h2>Finance Report</h2>
      <p>Reporting Period: ${esc(reportDate(report.from))} – ${esc(reportDate(report.to))}</p>
      <p>Generated on: ${esc(generatedOn())}</p></div>
    <div class="stats">
      ${stat("Total Fee Collection", money(c.total_fee_collections))}
      ${stat("Total Outflow", money(c.total_outflow))}
      ${stat("Net Cash Flow", money(c.collections_less_total_outflow))}
    </div>
    <h3>Daily Fee Collection</h3>
    <table><thead><tr><th>Date</th><th>Payments</th><th>Amount</th></tr></thead><tbody>
      ${report.daily.length ? report.daily.map(r => row([reportDate(r.payment_date), String(r.payment_count), money(r.total_collected)])).join("") : empty(3)}
      ${row(["Total", String(t.payments), money(t.collected)], "total")}
    </tbody></table>
    <h3>Payment Mode Summary</h3>
    <table><thead><tr><th>Mode</th><th>Payments</th><th>Amount</th></tr></thead><tbody>
      ${report.modes.length ? report.modes.map(r => row([modeLabel(r.payment_mode), String(r.payment_count), money(r.total_collected)])).join("") : empty(3)}
      ${row(["Total", String(t.modePayments), money(t.modeCollected)], "total")}
    </tbody></table>
    <h3>Income and Outflow Summary</h3>
    <table><thead><tr><th>Particular</th><th>Amount</th></tr></thead><tbody>
      ${row(["Fee Collection", money(c.total_fee_collections)])}
      ${row(["Paid Expenses", money(c.total_paid_expenses)])}
      ${row(["Salary Payments", money(c.total_salary_payments)])}
      ${row(["Transport (fuel + bus expenses)", money(c.total_transport_expenses ?? "0")])}
      ${row(["Total Outflow", money(c.total_outflow)])}
      ${row(["Net Cash Flow", money(c.collections_less_total_outflow)], "total")}
    </tbody></table>
    ${report.transport ? `
    <h3>Transport Costs</h3>
    <table><thead><tr><th>Bus</th><th>Distance</th><th>Fuel cost</th><th>Other expenses</th><th>Total</th></tr></thead><tbody>
      ${report.transport.buses.length ? report.transport.buses.map(b => row([`Bus ${b.bus_no} · ${b.name}`, kmText(b.distance_km), money(b.fuel_cost), money(b.other_expenses), money(b.total_cost)])).join("") : `<tr><td colspan="5" class="none">No buses</td></tr>`}
      ${row(["Total", kmText(report.transport.totals.distance_km), money(report.transport.totals.fuel_cost), money(report.transport.totals.other_expenses), money(report.transport.totals.total_cost)], "total")}
    </tbody></table>
    ${report.transport.categories.length ? `<table><thead><tr><th>Bus expense type</th><th>Entries</th><th>Amount</th></tr></thead><tbody>
      ${report.transport.categories.map(r => row([categoryLabel(r.category), String(r.count), money(r.amount)])).join("")}
    </tbody></table>` : ""}` : ""}
    <div class="foot"><span>Prepared by: Accountant</span><span>Authorized Signature: ____________</span></div>
    <div class="note">This is a system-generated report.</div>
  </body></html>`;
}

// Prints the report from a hidden frame. The frame's title becomes the
// suggested file name when "Save as PDF" is chosen.
export function printFinanceReport(report: FinanceReportData, title: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) { frame.remove(); throw new Error("The browser could not open the print view."); }
  doc.open();
  doc.write(reportHtml(report, title));
  doc.close();
  const previousTitle = document.title;
  document.title = title; // some browsers name the PDF after the top page
  window.setTimeout(() => {
    win.focus();
    win.print();
    document.title = previousTitle;
    window.setTimeout(() => frame.remove(), 1000);
  }, 250);
}

// ---------- CSV ----------

// The whole report as CSV rows (sections one under another). Dates stay
// YYYY-MM-DD: downloadCsv writes them so Excel shows that exact text.
export function financeReportCsvRows(report: FinanceReportData): (string | number)[][] {
  const t = totals(report);
  const c = report.cashFlow;
  return [
    [report.schoolName],
    ...(report.schoolAddress ? [[report.schoolAddress]] : []),
    ["Finance Report"],
    ["From", report.from.slice(0, 10)],
    ["To", report.to.slice(0, 10)],
    ["Generated on", generatedOn()],
    [],
    ["Summary"],
    ["Total Fee Collection", num(c.total_fee_collections)],
    ["Total Outflow", num(c.total_outflow)],
    ["Net Cash Flow", num(c.collections_less_total_outflow)],
    ["Total Payments", t.payments],
    [],
    ["Daily Fee Collection"],
    ["Date", "Payments", "Amount"],
    ...report.daily.map(r => [r.payment_date.slice(0, 10), r.payment_count, num(r.total_collected)]),
    ["Total", t.payments, t.collected],
    [],
    ["Payment Mode Summary"],
    ["Mode", "Payments", "Amount"],
    ...report.modes.map(r => [modeLabel(r.payment_mode), r.payment_count, num(r.total_collected)]),
    ["Total", t.modePayments, t.modeCollected],
    [],
    ["Income and Outflow Summary"],
    ["Particular", "Amount"],
    ["Fee Collection", num(c.total_fee_collections)],
    ["Paid Expenses", num(c.total_paid_expenses)],
    ["Salary Payments", num(c.total_salary_payments)],
    ["Transport (fuel + bus expenses)", num(c.total_transport_expenses ?? "0")],
    ["Total Outflow", num(c.total_outflow)],
    ["Net Cash Flow", num(c.collections_less_total_outflow)],
    ...(report.transport ? [
      [],
      ["Transport Costs"],
      ["Bus", "Distance (km)", "Fuel (litres)", "Fuel cost", "Other expenses", "Total"],
      ...report.transport.buses.map(b => [`Bus ${b.bus_no} · ${b.name}`, num(b.distance_km), num(b.fuel_litres), num(b.fuel_cost), num(b.other_expenses), num(b.total_cost)]),
      ["Total", num(report.transport.totals.distance_km), num(report.transport.totals.fuel_litres), num(report.transport.totals.fuel_cost), num(report.transport.totals.other_expenses), num(report.transport.totals.total_cost)],
      [],
      ["Bus Expense Type", "Entries", "Amount"],
      ...report.transport.categories.map(r => [categoryLabel(r.category), r.count, num(r.amount)]),
    ] : []),
  ];
}
