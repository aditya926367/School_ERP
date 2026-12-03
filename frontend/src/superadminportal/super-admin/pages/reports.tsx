import { useState } from "react";
import {
  School,
  Layers,
  IndianRupee,
  Wallet,
  Download,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import PageHeader from "../../../components/common/PageHeader";
import SummaryCard from "../../../components/common/SummaryCard";
import SearchBar from "../../../components/common/SearchBar";
import FilterSelect from "../../../components/common/FilterSelect";
import DataTable from "../../../components/common/DataTable";
import type { DataTableColumn } from "../../../components/common/DataTable";
import Pagination from "../../../components/common/Pagination";
import StatusBadge from "../../../components/common/StatusBadge";
import {
  formatSubscriptionAmount,
  formatSubscriptionDate,
} from "../utils/subscriptionPreviewStore";
import {
  getReportSnapshot,
  reportCategories,
  exportReportCSV,
} from "../utils/reportPreviewStore";
import type {
  ReportCategory,
  ReportRow,
  ReportSnapshot,
} from "../types/report.types";
const panel =
  "rounded-xl border border-gray-200 bg-white shadow-sm";
const primary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#202b75] disabled:opacity-50";
const secondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50";
const field =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500";
function loadReports(): {
  snapshot: ReportSnapshot | null;
  error: string;
} {
  try {
    return {
      snapshot: getReportSnapshot(),
      error: "",
    };
  } catch (cause) {
    return {
      snapshot: null,
      error: cause instanceof Error
        ? cause.message
        : "Unable to load report records.",
    };
  }
}
export default function Reports() {
  const [result, setResult] = useState(loadReports);
  const [category, setCategory] =
    useState<ReportCategory>("Schools");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [exportError, setExportError] = useState("");
  const snapshot = result.snapshot;
  const dataset = snapshot?.datasets[category];
  const dateError =
    !!fromDate &&
    !!toDate &&
    fromDate > toDate;
  const statuses = Array.from(new Set(
    dataset?.rows.map(row => row.status) ?? []
  )).sort();
  const filtered = dateError
    ? []
    : (dataset?.rows ?? []).filter(row => {
        const query =
          Object.values(row.values)
            .join(" ")
            .toLowerCase();
        return query.includes(
          search.trim().toLowerCase()
        ) &&
        (
          status === "All" ||
          status === "" ||
          row.status === status
        ) &&
        (
          !dataset?.dateLabel ||
          (
            (!fromDate || row.date >= fromDate) &&
            (!toDate || row.date <= toDate)
          )
        );
      });
  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / pageSize)
  );
  const currentPage = Math.min(
    page,
    totalPages
  );
  function resetFilters() {
    setSearch("");
    setStatus("All");
    setFromDate("");
    setToDate("");
    setPage(1);
    setExportError("");
  }
  function changeCategory(value: ReportCategory) {
    setCategory(value);
    resetFilters();
  }
  function refresh() {
    setResult(loadReports());
    resetFilters();
  }
  function exportCSV() {
    if (!dataset || filtered.length === 0) return;
    try {
      exportReportCSV(
        category,
        dataset,
        filtered
      );
      setExportError("");
    } catch {
      setExportError("Unable to export report.");
    }
  }
  const columns: DataTableColumn<ReportRow>[] =
    (dataset?.columns ?? []).map(column => ({
      key: column.key,
      header: column.label,
      render: row => {
        const value = row.values[column.key];
        if (column.key === "status") {
          return (
            <StatusBadge status={String(value)} />
          );
        }
        if (
          typeof value === "number" &&
          [
            "amount",
            "total",
            "paid",
            "outstanding",
          ].includes(column.key)
        ) {
          return formatSubscriptionAmount(value);
        }
        if (
          [
            "startDate",
            "endDate",
            "renewedAt",
            "date",
          ].includes(column.key)
        ) {
          return formatSubscriptionDate(
            String(value)
          );
        }
        if (typeof value === "number") {
          return value.toLocaleString("en-IN");
        }
        return (
          <span className={
            column.key === "school"
              ? "font-medium text-gray-900"
              : ""
          }>
            {value ?? "-"}
          </span>
        );
      },
    }));
  const stats = snapshot ? [
    {
      label: "Total Schools",
      value: snapshot.summary.totalSchools,
      icon: School,
    },
    {
      label: "Subscriptions",
      value: snapshot.summary.totalSubscriptions,
      icon: Layers,
    },
    {
      label: "Total Collected",
      value: formatSubscriptionAmount(
        snapshot.summary.totalRevenue
      ),
      icon: IndianRupee,
    },
    {
      label: "Outstanding",
      value: formatSubscriptionAmount(
        snapshot.summary.totalOutstanding
      ),
      icon: Wallet,
    },
  ] : [];
  const moneyKeys =
    category === "Outstanding"
      ? ["total", "paid", "outstanding"]
      : category === "Schools"
      ? []
      : ["amount"];
  function totalFor(key: string): number {
    return filtered.reduce(
      (sum, row) =>
        sum + Math.round(
          Number(row.values[key] ?? 0) * 100
        ),
      0
    ) / 100;
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Monitor schools, subscriptions and business performance."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={secondary}
              onClick={refresh}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
            <button
              type="button"
              className={primary}
              disabled={
                !dataset ||
                filtered.length === 0 ||
                dateError
              }
              onClick={exportCSV}
            >
              <Download size={16} />
              Export CSV
            </button>
          </div>
        }
      />
      <p className="text-xs text-gray-500">
        Reports are generated from local demonstration
        records. They are not official financial statements.
      </p>
      {result.error && (
        <p role="alert"
          className="rounded-lg border border-red-200
            bg-white p-4 text-sm text-red-700">
          {result.error}
        </p>
      )}
      {exportError && (
        <p role="alert" className="text-sm text-red-700">
          {exportError}
        </p>
      )}
      {snapshot && (
        <>
          {/* Summary cards */}
          <section className="grid grid-cols-1 gap-5
            sm:grid-cols-2 xl:grid-cols-4">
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
          <p className="text-xs text-gray-500">
            Summary cards show all preview records.
            Report filters apply to the table and CSV export.
            Collected amounts include recorded payments
            for cancelled subscriptions.
          </p>
          {/* Report tabs */}
          <section className={panel}>
            <div className="flex overflow-x-auto
              border-b border-gray-200 px-3">
              {reportCategories.map(item => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={category === item}
                  onClick={() => changeCategory(item)}
                  className={`shrink-0 border-b-2 px-4 py-4
                    text-sm font-medium transition-colors
                    ${
                      category === item
                        ? "border-[#27348b] text-[#27348b]"
                        : "border-transparent text-gray-500 hover:bg-gray-50"
                    }`}
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="space-y-5 p-5">
              <h2 className="text-lg font-semibold text-gray-900">
                {category} Report
              </h2>
              {/* Search and filters */}
              <div className="flex flex-col gap-3
                sm:flex-row sm:flex-wrap sm:items-center">
                <div className="w-full sm:max-w-xs">
                  <SearchBar
                    value={search}
                    placeholder="Search report records..."
                    onChange={value => {
                      setSearch(value);
                      setPage(1);
                    }}
                  />
                </div>
                <FilterSelect
                  value={status}
                  options={statuses}
                  placeholder="All statuses"
                  onChange={value => {
                    setStatus(value);
                    setPage(1);
                  }}
                />
                <button
                  type="button"
                  className={secondary}
                  onClick={resetFilters}
                >
                  <RotateCcw size={16} />
                  Reset
                </button>
              </div>
              {/* Date filters */}
              {dataset?.dateLabel && (
                <div className="space-y-3">
                  <p className="text-xs text-gray-500">
                    Filter by {dataset.dateLabel.toLowerCase()}
                  </p>
                  <div className="grid max-w-xl
                    grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="space-y-1
                      text-sm font-medium text-gray-700">
                      <span>From Date</span>
                      <input
                        type="date"
                        max={toDate || undefined}
                        value={fromDate}
                        className={field}
                        onChange={event => {
                          setFromDate(event.target.value);
                          setPage(1);
                        }}
                      />
                    </label>
                    <label className="space-y-1
                      text-sm font-medium text-gray-700">
                      <span>To Date</span>
                      <input
                        type="date"
                        min={fromDate || undefined}
                        value={toDate}
                        className={field}
                        onChange={event => {
                          setToDate(event.target.value);
                          setPage(1);
                        }}
                      />
                    </label>
                  </div>
                </div>
              )}
              {dateError && (
                <p role="alert" className="text-sm text-red-700">
                  From date cannot be later than to date.
                </p>
              )}
              {/* Filtered totals */}
              <div className="flex flex-wrap gap-5
                rounded-lg border border-gray-200
                bg-gray-50 p-4">
                <div>
                  <p className="text-xs text-gray-500">
                    Matching Records
                  </p>
                  <p className="mt-1 font-semibold text-gray-900">
                    {filtered.length}
                  </p>
                </div>
                {category === "Schools" && (
                  <div>
                    <p className="text-xs text-gray-500">
                      Total Students
                    </p>
                    <p className="mt-1 font-semibold text-gray-900">
                      {filtered.reduce(
                        (sum, row) =>
                          sum + Number(row.values.students ?? 0),
                        0
                      ).toLocaleString("en-IN")}
                    </p>
                  </div>
                )}
                {moneyKeys.map(key => (
                  <div key={key}>
                    <p className="text-xs capitalize text-gray-500">
                      {key === "amount"
                        ? "Total Amount"
                        : key}
                    </p>
                    <p className="mt-1 font-semibold text-gray-900">
                      {formatSubscriptionAmount(
                        totalFor(key)
                      )}
                    </p>
                  </div>
                ))}
              </div>
              {/* Report data table */}
              <div className="overflow-x-auto">
                <DataTable
                  data={filtered.slice(
                    (currentPage - 1) * pageSize,
                    currentPage * pageSize
                  )}
                  columns={columns}
                  rowKey={row => row.id}
                  emptyState={
                    <p className="py-10 text-center
                      text-sm text-gray-500">
                      No matching report records found.
                    </p>
                  }
                />
              </div>
            </div>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={filtered.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={value => {
                setPageSize(value);
                setPage(1);
              }}
            />
          </section>
        </>
      )}
    </div>
  );
}