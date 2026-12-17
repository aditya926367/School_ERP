// Admin > Audit Log: who did what, read from /api/admin/audit-logs (read-only).

import { useCallback, useEffect, useState } from "react";
import { Activity, Download, Eye, Filter, Search, ShieldCheck, UserRound, X, AlertTriangle } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import Pagination from "../../components/common/Pagination";
import DotsLoader from "../../components/common/DotsLoader";
import { downloadCsv } from "../../utils/csvExport";
import {
  getAuditLogs,
  getAuditLog,
  getAuditSummary,
  getAuditFilterOptions,
  getAllAuditLogs,
} from "../../../api/admin/auditLogApi";
import type { AuditFilterOptions, AuditFilters, AuditLogDetail, AuditLogEntry, AuditSummary } from "../../../api/admin/auditLogApi";
import { statCardClass, statChip } from "../../components/admin/statCardStyles";
import { StatGlow } from "../../components/admin/StatGlow";

const pageSizes = [10, 25, 50, 100];

const actionStyles: Record<string, string> = {
  CREATE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  UPDATE: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  DELETE: "bg-red-50 text-red-700 ring-red-200",
  LOGIN: "bg-violet-50 text-violet-700 ring-violet-200",
  LOGOUT: "bg-slate-100 text-slate-700 ring-slate-200",
  EXPORT: "bg-amber-50 text-amber-700 ring-amber-200",
};

function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function errorText(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

function prettyJson(value: unknown) {
  if (value === null || value === undefined) return "—";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export default function AuditLog() {
  const [records, setRecords] = useState<AuditLogEntry[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState<AuditSummary["summary"] | null>(null);
  const [options, setOptions] = useState<AuditFilterOptions | null>(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "Success" | "Failed">("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [exporting, setExporting] = useState(false);
  const [detail, setDetail] = useState<AuditLogDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    getAuditFilterOptions()
      .then(setOptions)
      .catch(() => setOptions(null));
  }, []);

  const rangeValid = !fromDate || !toDate || fromDate <= toDate;

  const filters: AuditFilters = {
    search: debouncedSearch || undefined,
    module: moduleFilter || undefined,
    action: actionFilter || undefined,
    status: statusFilter || undefined,
    from_date: rangeValid ? fromDate || undefined : undefined,
    to_date: rangeValid ? toDate || undefined : undefined,
  };
  const filterKey = JSON.stringify(filters);

  // Loading until the answer for these exact filters arrives
  const requestKey = JSON.stringify([filterKey, page, pageSize]);
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    getAuditLogs({ ...(JSON.parse(filterKey) as AuditFilters), page, limit: pageSize })
      .then((data) => {
        if (cancelled) return;
        setRecords(data.records);
        setTotalItems(data.pagination.total);
        setTotalPages(Math.max(1, data.pagination.totalPages));
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err, "Could not load the audit log"));
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });
    return () => {
      cancelled = true;
    };
  }, [filterKey, page, pageSize, requestKey]);

  // Summary cards follow the date range
  useEffect(() => {
    let cancelled = false;
    const { from_date, to_date } = JSON.parse(filterKey) as AuditFilters;
    getAuditSummary({ from_date, to_date })
      .then((data) => {
        if (!cancelled) setSummary(data.summary);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [filterKey]);

  const openDetail = useCallback(async (entry: AuditLogEntry) => {
    setDetail(entry);
    setDetailLoading(true);
    try {
      setDetail(await getAuditLog(entry.id));
    } catch {
      // keep the list row's data
    } finally {
      setDetailLoading(false);
    }
  }, []);

  async function exportCsv() {
    setExporting(true);
    try {
      const all = await getAllAuditLogs(filters);
      downloadCsv(
        "school-erp-audit-log.csv",
        ["Timestamp", "User", "Role", "Action", "Module", "Description", "Status", "Entity", "Log ID"],
        all.map((log) => [
          formatTimestamp(log.created_at),
          log.actor_name ?? "",
          log.role_name ?? "",
          log.action,
          log.module,
          log.description,
          log.status,
          log.entity_type ?? "",
          log.id,
        ])
      );
    } catch (err) {
      setError(errorText(err, "Could not export the audit log"));
    } finally {
      setExporting(false);
    }
  }

  function clearFilters() {
    setSearch("");
    setModuleFilter("");
    setActionFilter("");
    setStatusFilter("");
    setFromDate("");
    setToDate("");
    setPage(1);
  }

  const stats = [
    { label: "Total activities", value: summary?.total_activities ?? 0, icon: <Activity size={20} />, tone: "bg-indigo-50 text-indigo-700" },
    { label: "Successful", value: summary?.successful_activities ?? 0, icon: <ShieldCheck size={20} />, tone: "bg-emerald-50 text-emerald-700" },
    { label: "Failed", value: summary?.failed_activities ?? 0, icon: <AlertTriangle size={20} />, tone: "bg-red-50 text-red-700" },
    { label: "Active users", value: summary?.active_actors ?? 0, icon: <UserRound size={20} />, tone: "bg-violet-50 text-violet-700" },
  ];

  const selectClass = "h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-500";

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageHeader
        title="Audit Log"
        description="Track changes, sign-ins and exports across the school"
        actions={
          <button
            type="button"
            onClick={exportCsv}
            disabled={exporting || totalItems === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            <Download size={16} /> {exporting ? "Exporting…" : "Export CSV"}
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={statCardClass}>
            <StatGlow tone={s.tone} />
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">{s.label}</p>
              <span className={`${statChip(s.tone)} p-2.5`}>{s.icon}</span>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">{s.value}</p>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="space-y-3 border-b border-slate-200 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Filter size={16} /> Filters
            {loading && <DotsLoader size="sm" />}
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <label className="relative xl:col-span-2">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search user, module or description"
                className="h-10 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-sm outline-none focus:border-indigo-500"
              />
            </label>
            <select value={moduleFilter} onChange={(e) => { setModuleFilter(e.target.value); setPage(1); }} className={selectClass}>
              <option value="">All modules</option>
              {(options?.modules ?? []).map((m) => (
                <option key={m.module} value={m.module}>
                  {m.module}
                </option>
              ))}
            </select>
            <select value={actionFilter} onChange={(e) => { setActionFilter(e.target.value); setPage(1); }} className={selectClass}>
              <option value="">All actions</option>
              {(options?.actions ?? []).map((a) => (
                <option key={a.action} value={a.action}>
                  {a.action}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value as "" | "Success" | "Failed"); setPage(1); }}
              className={selectClass}
            >
              <option value="">All statuses</option>
              <option value="Success">Success</option>
              <option value="Failed">Failed</option>
            </select>
            <button type="button" onClick={clearFilters} className="h-10 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Clear filters
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
            <label className="flex items-center gap-2">
              From
              <input type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} className="h-9 rounded-lg border border-slate-300 px-2" />
            </label>
            <label className="flex items-center gap-2">
              To
              <input type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} className="h-9 rounded-lg border border-slate-300 px-2" />
            </label>
            {!rangeValid && <span className="text-red-600">"From" must be on or before "To".</span>}
          </div>
        </div>

        {error && (
          <p role="alert" className="m-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Time</th>
                <th className="px-4 py-3 font-semibold">User</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Module</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatTimestamp(log.created_at)}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{log.actor_name ?? "System"}</p>
                    <p className="text-xs capitalize text-slate-500">{log.role_name ?? ""}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${actionStyles[log.action.toUpperCase()] ?? "bg-slate-50 text-slate-700 ring-slate-200"}`}>
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{log.module}</td>
                  <td className="max-w-md px-4 py-3 text-slate-600">
                    <p className="line-clamp-2">{log.description}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-semibold ${log.status === "Failed" ? "text-red-700" : "text-emerald-700"}`}>{log.status}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => openDetail(log)} title="View details" className="rounded-lg p-2 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700">
                      <Eye size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && records.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-500">
                    No audit entries match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={Math.min(page, totalPages)}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          pageSizes={pageSizes}
          itemLabel="entries"
        />
      </section>

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && setDetail(null)}>
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 p-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {detail.action} · {detail.module}
                </h2>
                <p className="mt-1 text-sm text-slate-500">{formatTimestamp(detail.created_at)}</p>
              </div>
              <button type="button" onClick={() => setDetail(null)} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3 p-5 text-sm">
              {[
                ["User", `${detail.actor_name ?? "System"}${detail.role_name ? ` (${detail.role_name})` : ""}`],
                ["Description", detail.description],
                ["Status", detail.status],
                ["Entity", detail.entity_type ? `${detail.entity_type}${detail.entity_id ? ` · ${detail.entity_id}` : ""}` : "—"],
                ["IP address", detail.ip_address ?? "—"],
                ["Request ID", detail.request_id ?? "—"],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-col gap-1 border-b border-slate-100 pb-2 sm:flex-row sm:justify-between">
                  <span className="text-slate-500">{label}</span>
                  <span className="break-all font-medium text-slate-900 sm:text-right">{value}</span>
                </div>
              ))}
              {detailLoading ? (
                <DotsLoader block label="Loading changes" />
              ) : (
                (detail.old_values !== undefined || detail.new_values !== undefined) && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="mb-1 font-medium text-slate-700">Before</p>
                      <pre className="max-h-64 overflow-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-700">{prettyJson(detail.old_values)}</pre>
                    </div>
                    <div>
                      <p className="mb-1 font-medium text-slate-700">After</p>
                      <pre className="max-h-64 overflow-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-700">{prettyJson(detail.new_values)}</pre>
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
