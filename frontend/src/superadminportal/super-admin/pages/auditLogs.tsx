import { useState } from "react";
import {
  ClipboardList, Activity, Clock,
  ShieldCheck, Download, RefreshCw,
} from "lucide-react";
import PageHeader from "../../../components/common/PageHeader";
import SummaryCard from "../../../components/common/SummaryCard";
import SearchBar from "../../../components/common/SearchBar";
import FilterSelect from "../../../components/common/FilterSelect";
import DataTable from "../../../components/common/DataTable";
import type { DataTableColumn } from "../../../components/common/DataTable";
import Pagination from "../../../components/common/Pagination";
import { getPreviewAuditLogs } from "../utils/auditLogPreviewStore";
import type { AuditLog } from "../types/auditLog.types";
const panel = "rounded-xl border border-gray-200 bg-white shadow-sm";
const primary =
  "rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50";
const secondary =
  "rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700";
function loadLogs() {
  try {
    return { logs: getPreviewAuditLogs(), error: "" };
  } catch {
    return {
      logs: [] as AuditLog[],
      error: "Unable to read audit preview records.",
    };
  }
}
function csv(value: string) {
  const safe = /^\s*[=+\-@]/.test(value) ? "'" + value : value;
  return '"' + safe.replace(/"/g, '""') + '"';
}
export default function AuditLogs() {
  const [snapshot, setSnapshot] = useState(loadLogs);
  const records = snapshot.logs;
  const [search, setSearch] = useState("");
  const [module, setModule] = useState("");
  const [action, setAction] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const dateError = !!fromDate && !!toDate && fromDate > toDate;
  function localDate(value: string) {
    const date = new Date(value);
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");
  }
  const filtered = dateError ? [] : records.filter(item =>
    [item.module, item.action, item.actor, item.description]
      .join(" ").toLowerCase()
      .includes(search.trim().toLowerCase()) &&
    (!module || module === "All" || item.module === module) &&
    (!action || action === "All" || item.action === action) &&
    (!fromDate || localDate(item.createdAt) >= fromDate) &&
    (!toDate || localDate(item.createdAt) <= toDate)
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  function reset() {
    setSearch(""); setModule(""); setAction("");
    setFromDate(""); setToDate(""); setPage(1);
  }
  function exportLogs() {
    const rows = [
      ["Date and Time", "Module", "Action", "Actor", "Description"],
      ...filtered.map(item => [
        item.createdAt, item.module, item.action,
        item.actor, item.description,
      ]),
    ];
    const blob = new Blob(
      ["\uFEFF", rows.map(row => row.map(csv).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8;" }
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "erp-preview-audit-logs.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const columns: DataTableColumn<AuditLog>[] = [
    {
      key: "date", header: "Date and Time",
      render: row => new Date(row.createdAt).toLocaleString("en-IN"),
    },
    { key: "module", header: "Module", render: row => row.module },
    { key: "action", header: "Action", render: row => row.action },
    { key: "actor", header: "Actor", render: row => row.actor },
    {
      key: "description", header: "Description",
      render: row => <p className="min-w-48 break-words text-sm">{row.description}</p>,
    },
  ];
  const stats = [
    { label: "Total Activities", value: records.length, icon: ClipboardList },
    { label: "Activities Today", value: records.filter(r => localDate(r.createdAt) === localDate(new Date().toISOString())).length, icon: Clock },
    { label: "Modules", value: new Set(records.map(r => r.module)).size, icon: Activity },
    { label: "Settings Updates", value: records.filter(r => r.module === "Settings").length, icon: ShieldCheck },
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Logs"
        description="Review administrative activity and supported preview events."
        actions={
          <div className="flex flex-wrap gap-2">
            <button className={secondary} onClick={() => setSnapshot(loadLogs())}>
              <span className="flex items-center gap-2"><RefreshCw size={16} /> Refresh</span>
            </button>
            <button className={primary} disabled={!filtered.length || dateError} onClick={exportLogs}>
              <span className="flex items-center gap-2"><Download size={16} /> Export CSV</span>
            </button>
          </div>
        }
      />
      <p className="text-xs text-gray-500">
        Local preview activity only. Historical subscription and payment
        events are derived from saved records. This is not a secure audit trail.
      </p>
      {snapshot.error && <p role="alert" className="text-sm text-red-700">{snapshot.error}</p>}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(item => {
          const Icon = item.icon;
          return (
            <SummaryCard
              key={item.label}
              label={item.label}
              value={item.value}
              icon={<Icon size={22} />}
              iconClassName="text-blue-600"
              iconBackgroundClassName="bg-blue-50"
            />
          );
        })}
      </section>
      <section className={panel}>
        <div className="space-y-4 p-5">
          <h2 className="text-lg font-semibold">Activity History</h2>
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-full sm:max-w-xs">
              <SearchBar value={search} placeholder="Search activities..."
                onChange={v => { setSearch(v); setPage(1); }} />
            </div>
            <FilterSelect value={module}
              options={Array.from(new Set(records.map(r => r.module)))}
              placeholder="All modules"
              onChange={v => { setModule(v); setPage(1); }} />
            <FilterSelect value={action}
              options={Array.from(new Set(records.map(r => r.action)))}
              placeholder="All actions"
              onChange={v => { setAction(v); setPage(1); }} />
            <button className={secondary} onClick={reset}>Reset</button>
          </div>
          <div className="grid max-w-lg grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">
              From Date
              <input type="date" value={fromDate}
                className="mt-1 block w-full rounded-lg border border-gray-300 p-2"
                onChange={e => { setFromDate(e.target.value); setPage(1); }} />
            </label>
            <label className="text-sm font-medium">
              To Date
              <input type="date" value={toDate}
                className="mt-1 block w-full rounded-lg border border-gray-300 p-2"
                onChange={e => { setToDate(e.target.value); setPage(1); }} />
            </label>
          </div>
          {dateError && <p className="text-sm text-red-700">Invalid date range.</p>}
          <div className="overflow-x-auto">
            <DataTable
              data={filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)}
              columns={columns}
              rowKey={row => row.id}
              emptyState={<p className="py-10 text-center text-sm text-gray-500">No audit activities found.</p>}
            />
          </div>
        </div>
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={v => { setPageSize(v); setPage(1); }}
        />
      </section>
    </div>
  );
}