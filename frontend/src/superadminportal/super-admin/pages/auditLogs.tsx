import { useEffect, useState } from "react";
import {
  ClipboardList, Activity, Clock,
  CalendarDays, Download, RefreshCw,
} from "lucide-react";
import PageHeader from "../../../components/common/PageHeader";
import SummaryCard from "../../../components/common/SummaryCard";
import SearchBar from "../../../components/common/SearchBar";
import FilterSelect from "../../../components/common/FilterSelect";
import DataTable from "../../../components/common/DataTable";
import type { DataTableColumn } from "../../../components/common/DataTable";
import Pagination from "../../../components/common/Pagination";
import { getAuditLogs } from "../../../../api/super-admin/audit.api";
import type {
  AuditLogApiRecord,
  AuditLogFilters,
  AuditLogListResponse,
} from "../../../../api/super-admin/audit.api";
import DotsLoader from "../../../components/common/DotsLoader";

const panel = "rounded-xl border border-gray-200 bg-white shadow-sm";
const primary =
  "rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50";
const secondary =
  "rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 disabled:opacity-50";
const EXPORT_PAGE_SIZE = 100;
const EXPORT_MAX_ROWS = 5000;

function csv(value: string) {
  const safe = /^\s*[=+\-@]/.test(value) ? "'" + value : value;
  return '"' + safe.replace(/"/g, '""') + '"';
}
function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Unable to load audit logs.";
}

export default function AuditLogs() {
  const [data, setData] = useState<AuditLogListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [module, setModule] = useState("");
  const [action, setAction] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const dateError = !!fromDate && !!toDate && fromDate > toDate;

  // Debounce search typing
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  function currentFilters(): AuditLogFilters {
    return {
      search: search || undefined,
      module: module && module !== "All" ? module : undefined,
      action: action && action !== "All" ? action : undefined,
      from_date: fromDate || undefined,
      to_date: toDate || undefined,
    };
  }

  useEffect(() => {
    if (dateError) { setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true);
    setError("");
    getAuditLogs(
      { ...currentFilters(), page, limit: pageSize },
      controller.signal
    )
      .then(result => {
        if (controller.signal.aborted) return;
        setData(result);
        // Go back if the current page no longer exists
        const pages = Math.max(1, result.pagination.totalPages);
        if (page > pages) setPage(pages);
      })
      .catch(cause => {
        if (!controller.signal.aborted) { setData(null); setError(errorText(cause)); }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, module, action, fromDate, toDate, page, pageSize, refreshKey, dateError]);

  function reset() {
    setSearchInput(""); setSearch("");
    setModule(""); setAction("");
    setFromDate(""); setToDate("");
    setPage(1);
  }

  // Export all filtered rows (page by page, capped)
  async function exportLogs() {
    if (exporting) return;
    setExporting(true);
    setError("");
    try {
      const filters = currentFilters();
      const rows: AuditLogApiRecord[] = [];
      let next = 1;
      let pages = 1;
      do {
        const result = await getAuditLogs({ ...filters, page: next, limit: EXPORT_PAGE_SIZE });
        rows.push(...result.records);
        pages = result.pagination.totalPages;
        next += 1;
      } while (next <= pages && rows.length < EXPORT_MAX_ROWS);

      const lines = [
        ["Date and Time", "Module", "Action", "Actor", "School", "Description"],
        ...rows.slice(0, EXPORT_MAX_ROWS).map(item => [
          new Date(item.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
          item.module,
          item.action,
          item.actor_name,
          item.school_name ?? "",
          item.description ?? "",
        ]),
      ];
      const blob = new Blob(
        ["\uFEFF", lines.map(line => line.map(csv).join(",")).join("\r\n")],
        { type: "text/csv;charset=utf-8;" }
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `platform-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setExporting(false);
    }
  }

  const columns: DataTableColumn<AuditLogApiRecord>[] = [
    {
      key: "date", header: "Date and Time",
      render: row => new Date(row.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
    },
    { key: "module", header: "Module", render: row => row.module },
    { key: "action", header: "Action", render: row => row.action },
    { key: "actor", header: "Actor", render: row => row.actor_name },
    { key: "school", header: "School", render: row => row.school_name ?? "—" },
    {
      key: "description", header: "Description",
      render: row => (
        <p className="min-w-48 break-words text-sm">
          {row.description ?? row.action}
        </p>
      ),
    },
  ];

  const summary = data?.summary;
  const stats = [
    { label: "Total Activities", value: summary?.total_activities ?? 0, icon: ClipboardList },
    { label: "Activities Today", value: summary?.activities_today ?? 0, icon: Clock },
    { label: "Last 7 Days", value: summary?.activities_last_7_days ?? 0, icon: CalendarDays },
    { label: "Modules", value: summary?.modules ?? 0, icon: Activity },
  ];
  const total = data?.pagination.total ?? 0;
  const totalPages = Math.max(1, data?.pagination.totalPages ?? 1);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Logs"
        description="Review Super Admin activity across the platform."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              className={secondary}
              disabled={loading}
              onClick={() => setRefreshKey(value => value + 1)}
            >
              <span className="flex items-center gap-2"><RefreshCw size={16} /> Refresh</span>
            </button>
            <button
              className={primary}
              disabled={!total || dateError || exporting || loading || !!error || searchInput.trim() !== search}
              onClick={exportLogs}
            >
              <span className="flex items-center gap-2">
                <Download size={16} /> {exporting ? <DotsLoader size="sm" tone="inherit" label="Exporting..." /> : "Export CSV"}
              </span>
            </button>
          </div>
        }
      />
      <p className="text-xs text-gray-500">
        Records are read from the platform audit trail.
        CSV export includes up to {EXPORT_MAX_ROWS.toLocaleString("en-IN")} filtered rows.
      </p>
      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-white p-4 text-sm text-red-700">
          {error}
        </p>
      )}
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
              <SearchBar
                value={searchInput}
                placeholder="Search activities..."
                onChange={v => setSearchInput(v)}
              />
            </div>
            <FilterSelect
              value={module}
              options={data?.filter_options.modules ?? []}
              placeholder="All modules"
              onChange={v => { setModule(v); setPage(1); }}
            />
            <FilterSelect
              value={action}
              options={data?.filter_options.actions ?? []}
              placeholder="All actions"
              onChange={v => { setAction(v); setPage(1); }}
            />
            <button className={secondary} onClick={reset}>Reset</button>
          </div>
          <div className="grid max-w-lg grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">
              From Date
              <input
                type="date"
                value={fromDate}
                className="mt-1 block w-full rounded-lg border border-gray-300 p-2"
                onChange={e => { setFromDate(e.target.value); setPage(1); }}
              />
            </label>
            <label className="text-sm font-medium">
              To Date
              <input
                type="date"
                value={toDate}
                className="mt-1 block w-full rounded-lg border border-gray-300 p-2"
                onChange={e => { setToDate(e.target.value); setPage(1); }}
              />
            </label>
          </div>
          {dateError && <p className="text-sm text-red-700">Invalid date range.</p>}
          {loading && (
            <p className="text-sm text-gray-600"><DotsLoader size="sm" label="Loading audit logs..." /></p>
          )}
          <div className="overflow-x-auto">
            <DataTable
              data={dateError || loading || error ? [] : data?.records ?? []}
              columns={columns}
              rowKey={row => row.id}
              emptyState={
                <p className="py-10 text-center text-sm text-gray-500">
                  {loading ? <DotsLoader size="sm" label="Loading..." /> : "No audit activities found."}
                </p>
              }
            />
          </div>
        </div>
        <Pagination
          currentPage={Math.min(page, totalPages)}
          totalPages={totalPages}
          totalItems={total}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={v => { setPageSize(v); setPage(1); }}
        />
      </section>
    </div>
  );
}
