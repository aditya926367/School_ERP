import type { ReactNode } from "react";
import DotsLoader from "../../components/common/DotsLoader";

export function AccountantPageLoader({ label }: { label: string }) {
  return <div className="min-h-[70vh] bg-slate-50 p-6">
    <DotsLoader block size="lg" label={label} />
  </div>;
}

// ---------- Common styles ----------
// admin:… classes apply only on the admin's pages (see index.css); the
// accountant's own dashboard keeps the plain look.
export const card = "rounded-xl border border-gray-200 bg-white shadow-sm admin:rounded-2xl admin:border-white admin:shadow-md admin:shadow-slate-200/70 admin:ring-1 admin:ring-slate-200/60";
export const inputCls = "h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm outline-none focus:border-blue-600 admin:focus:border-indigo-500 admin:focus:ring-2 admin:focus:ring-indigo-500/15";
export const btn = "h-10 rounded-lg bg-[#27348b] px-4 text-sm font-semibold text-white hover:bg-[#1f2a73] admin:bg-gradient-to-r admin:from-indigo-600 admin:to-violet-600 admin:shadow-md admin:shadow-indigo-500/20 admin:hover:from-indigo-700 admin:hover:to-violet-700 admin:hover:shadow-lg";
export const th = "px-5 py-3 text-left text-xs font-semibold text-gray-500 admin:font-bold admin:uppercase admin:tracking-wider admin:text-indigo-900/70";
export const td = "px-5 py-3.5 text-sm text-gray-700";

// ---------- Common UI pieces ----------
export function Head({ title, sub, right }: { title: string; sub: string; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="text-sm text-gray-500 admin:font-medium admin:text-indigo-500">Fees Management</p>
        <h1 className="mt-1 text-2xl font-bold text-gray-900 admin:bg-gradient-to-r admin:from-indigo-700 admin:via-violet-600 admin:to-fuchsia-600 admin:bg-clip-text admin:font-extrabold admin:tracking-tight admin:text-transparent">{title}</h1>
        <p className="mt-1 text-sm text-gray-500">{sub}</p>
      </div>
      {right}
    </div>
  );
}

export function Stat({ label, value, tone = "text-gray-900" }: { label: string; value: string; tone?: string }) {
  return (
    // min-w-0 + wrapping: a long amount or label stays inside its card in a 4-column row
    <div className={`${card} min-w-0 p-5`}>
      <p className="break-words text-sm text-gray-500">{label}</p>
      <p className={`mt-1 break-words text-2xl font-bold tracking-tight tabular-nums ${tone}`}>{value}</p>
    </div>
  );
}
export function RequestStatus({ loading, error, reload }: {
  loading: boolean;
  error?: string;
  reload: () => void;
}) {
  if (error) return <p role="alert" className="text-sm text-red-700">
    {error} <button type="button" className="underline" onClick={reload}>Retry</button>
  </p>;
  return loading ? <DotsLoader block /> : null;
}

// Long system numbers (REC-20261217-1C85…, INV-…, EXP-…) are ~45 characters: show the start,
// keep the full value on hover / for screen readers, so they don't push other columns off-screen
export function LongId({ value, className = "" }: { value: string | null | undefined; className?: string }) {
  if (!value) return <>—</>;
  return <span title={value} className={`inline-block max-w-[12rem] truncate align-bottom font-mono text-xs ${className}`}>{value}</span>;
}

// A last Action / Result column stays pinned on the right while a wide table scrolls
const PINNED_COLUMNS = ["Action", "Actions", "Result"];
const pinned = "sticky right-0 shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.18)]";

export function RecordsTable({ columns, rows }: {
  columns: string[];
  rows: { id: string; cells: ReactNode[] }[];
}) {
  const last = PINNED_COLUMNS.includes(columns[columns.length - 1]) ? columns.length - 1 : -1;
  return <div className={`${card} max-w-full overflow-x-auto`}>
    <table className="w-full">
      <thead className="bg-gray-50"><tr>{columns.map((column, index) =>
        <th key={column} className={`${th} whitespace-nowrap ${index === last ? `${pinned} bg-gray-50` : ""}`}>{column}</th>)}</tr></thead>
      <tbody className="divide-y divide-gray-100">
        {rows.map(row => <tr key={row.id}>{row.cells.map((cell, index) =>
          <td key={columns[index]} className={`${td} ${index === last ? `${pinned} whitespace-nowrap bg-white` : ""}`}>{cell}</td>)}</tr>)}
        {!rows.length && <tr><td colSpan={columns.length} className={td}>No records found.</td></tr>}
      </tbody>
    </table>
  </div>;
}
