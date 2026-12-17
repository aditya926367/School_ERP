import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChartColumn, Inbox } from "lucide-react";

export function SessionSlot({ children }: { children: ReactNode }) {
  const target = document.getElementById("erp-session");
  return target ? createPortal(children, target) : children;
}

export function ReportToolbar({ children }: { children: ReactNode }) {
  return <div className="report-filters flex flex-wrap items-end gap-3">{children}</div>;
}

export function StatusBadge({ children, className }: { children: ReactNode; className: string }) {
  return <span className={"inline-block whitespace-nowrap rounded-full px-2 py-1 text-xs font-semibold " + className}>{children}</span>;
}

export function EmptyState({ children = "No data found" }: { children?: ReactNode }) {
  return <div className="grid justify-items-center gap-2 py-8 text-center text-sm text-slate-500">
    <Inbox aria-hidden size={24} />{children}
  </div>;
}

export function KpiCard({ label, value, tone = "text-slate-900", note, icon, iconColor }: {
  label: string; value: ReactNode; tone?: string; note?: ReactNode; icon?: ReactNode; iconColor?: string;
}) {
  return <span className="flex h-full min-w-0 items-start justify-between gap-2 rounded-lg border border-edge border-l-4 bg-surface p-3 text-left"
    style={{ borderLeftColor: "var(--kpi-accent, var(--color-utility))" }}>
    <span className="min-w-0">
      <span className="block text-xs font-semibold text-slate-600">{label}</span>
      <span className={"mt-1 block break-words text-xl font-bold tabular-nums " + tone}>{value}</span>
      {note && <span className="mt-1 block text-xs text-slate-600">{note}</span>}
    </span>
    <span className={"grid size-9 shrink-0 place-items-center rounded-lg bg-summary text-lg " + (iconColor ?? "text-utility")}>
      {icon ?? <ChartColumn size={19} aria-hidden />}
    </span>
  </span>;
}

const numeric = /^(amount|amount applied|fuel cost|other expenses|cost \/ km|distance|fuel filled|entries|collection rate|overdue|cash|non-cash|bank amount|difference|recorded|paid|collected|outstanding|payments|balance|total|dues|due|billed|expenses|discount|net pay|fee|cost)$/i;

export function DataTable({ columns, rows }: {
  columns: string[];
  rows: { id: string; cells: ReactNode[]; total?: "subtotal" | "grand" }[];
}) {
  const align = columns.map((column, index) =>
    index === columns.length - 1 && ["Action", "Actions", "Result"].includes(column)
      ? "sticky right-0 text-right whitespace-nowrap shadow-[-4px_0_6px_-5px_#64748b]"
      : numeric.test(column) ? "text-right whitespace-nowrap" : "text-left");
  return <div className="max-w-full overflow-x-auto rounded-lg border border-edge bg-surface">
    <table className="w-full text-sm tabular-nums">
      <thead className="bg-banner text-white"><tr>{columns.map((column, index) =>
        <th scope="col" key={column} className={"whitespace-nowrap px-3 py-2 " + align[index]}>{column}</th>)}</tr></thead>
      <tbody className="divide-y divide-slate-100">
        {rows.map(row => <tr className="bg-white" key={row.id} data-total={row.total}>{row.cells.map((cell, index) =>
          <td key={columns[index]} className={"px-3 py-2 bg-inherit text-slate-700 " + align[index]}>{cell}</td>)}</tr>)}
        {!rows.length && <tr><td colSpan={columns.length}><EmptyState /></td></tr>}
      </tbody>
    </table>
  </div>;
}
