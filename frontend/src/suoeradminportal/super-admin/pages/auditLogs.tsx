import { useState } from "react";

import {
  ShieldCheck,
  Activity,
  History,
  AlertTriangle,
  CalendarDays,
  Search,
  Download,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  UserRound,
  Globe,
  Clock,
  FileText,
  LockKeyhole,
  RotateCcw,
  Info,
  CheckCircle2,
  XCircle,
} from "lucide-react";

// =====================================================
// TYPES
// =====================================================

type AuditStatus = "Success" | "Failed";

type AuditModule =
  | "Authentication"
  | "Organizations"
  | "Schools"
  | "School Admins"
  | "Subscription Plans"
  | "Subscriptions"
  | "Payments"
  | "Renewals"
  | "Reports"
  | "Support"
  | "Settings"
  | "Security";

type AuditAction =
  | "Create"
  | "Update"
  | "Delete"
  | "Login"
  | "Logout"
  | "Activate"
  | "Deactivate"
  | "Suspend"
  | "Cancel"
  | "Password Reset"
  | "Record Payment"
  | "Refund"
  | "Renew"
  | "Export"
  | "Access Denied"
  | "Other";

type AuditValue =
  | string
  | number
  | boolean
  | null
  | AuditValue[]
  | { [key: string]: AuditValue };

interface AuditLog {
  id: string;
  actorId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  module: AuditModule;
  action: AuditAction;
  description: string;
  entityId: string | null;
  entityName: string | null;
  schoolId: string | null;
  schoolName: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  status: AuditStatus;
  oldValues: Record<string, AuditValue> | null;
  newValues: Record<string, AuditValue> | null;
  errorMessage: string | null;
  createdAt: string;
}

interface AuditSummary {
  totalActivities: number;
  todayActivities: number;
  failedOperations: number;
  securityEvents: number;
}

interface ActorOption {
  id: string;
  name: string;
  email: string;
}

interface SchoolOption {
  id: string;
  name: string;
  code: string;
}

interface AuditFilters {
  search: string;
  module: string;
  action: string;
  status: string;
  actorId: string;
  schoolId: string;
  fromDate: string;
  toDate: string;
}

// =====================================================
// CONFIGURATION
// =====================================================

const PAGE_SIZE = 10;

const auditModules: AuditModule[] = [
  "Authentication",
  "Organizations",
  "Schools",
  "School Admins",
  "Subscription Plans",
  "Subscriptions",
  "Payments",
  "Renewals",
  "Reports",
  "Support",
  "Settings",
  "Security",
];

const auditActions: AuditAction[] = [
  "Create",
  "Update",
  "Delete",
  "Login",
  "Logout",
  "Activate",
  "Deactivate",
  "Suspend",
  "Cancel",
  "Password Reset",
  "Record Payment",
  "Refund",
  "Renew",
  "Export",
  "Access Denied",
  "Other",
];

const initialFilters: AuditFilters = {
  search: "",
  module: "All",
  action: "All",
  status: "All",
  actorId: "",
  schoolId: "",
  fromDate: "",
  toDate: "",
};

// =====================================================
// STYLES
// =====================================================

const cardClass =
  "rounded-xl border border-gray-200 bg-white p-5 shadow-sm";

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#27348b] focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100";

const labelClass =
  "mb-1.5 block text-sm font-medium text-slate-700";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e296f] disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

// =====================================================
// HELPER FUNCTIONS
// =====================================================

function formatDateTime(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

function getDateKey(value: string | Date) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find(
    (part) => part.type === "year"
  )?.value;

  const month = parts.find(
    (part) => part.type === "month"
  )?.value;

  const day = parts.find(
    (part) => part.type === "day"
  )?.value;

  return `${year}-${month}-${day}`;
}

function getToday() {
  return getDateKey(new Date());
}

// =====================================================
// SENSITIVE DATA PROTECTION
// =====================================================

// Backend must remove sensitive fields before sending logs.
// This is only an additional frontend display safeguard.

function isSensitiveField(key: string) {
  const normalized = key
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  return /password|passwd|pwd|secret|token|authorization|credential|apikey|cookie|sessionid|privatekey|otp|pin(code)?$|cvv|cardnumber|bankaccount/.test(
    normalized
  );
}

function redactSensitiveValues(
  value: AuditValue
): AuditValue {
  if (Array.isArray(value)) {
    return value.map(redactSensitiveValues);
  }

  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        isSensitiveField(key)
          ? "[REDACTED]"
          : redactSensitiveValues(item),
      ])
    );
  }

  return value;
}

function formatAuditValue(value?: AuditValue) {
  if (value === undefined) {
    return "—";
  }

  if (value === null) {
    return "null";
  }

  if (typeof value === "object") {
    return JSON.stringify(
      redactSensitiveValues(value),
      null,
      2
    );
  }

  if (typeof value === "boolean") {
    return value ? "True" : "False";
  }

  return String(value);
}

function formatFieldName(key: string) {
  return key
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (character) =>
      character.toUpperCase()
    );
}

// =====================================================
// LOCAL UI COMPONENTS
// =====================================================

function StatusBadge({
  status,
}: {
  status: AuditStatus;
}) {
  const success = status === "Success";

  const Icon = success
    ? CheckCircle2
    : XCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${
        success
          ? "bg-emerald-50 text-emerald-700"
          : "bg-red-50 text-red-700"
      }`}
    >
      <Icon size={14} />
      {status}
    </span>
  );
}

function ActionBadge({
  action,
}: {
  action: AuditAction;
}) {
  let color = "bg-slate-100 text-slate-700";

  if (
    ["Create", "Activate", "Renew", "Record Payment"]
      .includes(action)
  ) {
    color = "bg-emerald-50 text-emerald-700";
  } else if (
    ["Delete", "Deactivate", "Cancel", "Access Denied"]
      .includes(action)
  ) {
    color = "bg-red-50 text-red-700";
  } else if (
    ["Update", "Password Reset", "Refund", "Suspend"]
      .includes(action)
  ) {
    color = "bg-amber-50 text-amber-700";
  } else if (
    ["Login", "Logout", "Export"].includes(action)
  ) {
    color = "bg-blue-50 text-blue-700";
  }

  return (
    <span
      className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold ${color}`}
    >
      {action}
    </span>
  );
}

function DetailItem({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  return (
    <div className="rounded-lg border border-gray-200 p-4">
      <p className="text-xs font-medium text-slate-500">
        {label}
      </p>

      <p className="mt-1.5 break-all text-sm font-semibold text-slate-800">
        {value || "—"}
      </p>
    </div>
  );
}

// =====================================================
// OLD AND NEW VALUES COMPARISON
// =====================================================

function ValueComparison({
  oldValues,
  newValues,
}: {
  oldValues: AuditLog["oldValues"];
  newValues: AuditLog["newValues"];
}) {
  const keys = Array.from(
    new Set([
      ...Object.keys(oldValues ?? {}),
      ...Object.keys(newValues ?? {}),
    ])
  ).filter((key) => !isSensitiveField(key));

  if (keys.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-gray-300 p-6 text-center">
        <FileText
          size={28}
          className="mx-auto mb-3 text-slate-400"
        />

        <p className="text-sm text-slate-500">
          No field-level changes available.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="w-full min-w-[550px] text-left text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-4 py-3 font-semibold text-slate-700">
              Field
            </th>

            <th className="px-4 py-3 font-semibold text-red-600">
              Previous Value
            </th>

            <th className="px-4 py-3 font-semibold text-emerald-600">
              Updated Value
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-gray-100">
          {keys.map((key) => {
            const oldValue = formatAuditValue(
              oldValues?.[key]
            );

            const newValue = formatAuditValue(
              newValues?.[key]
            );

            const changed = oldValue !== newValue;

            return (
              <tr key={key}>
                <td className="px-4 py-3 font-medium text-slate-700">
                  {formatFieldName(key)}
                </td>

                <td className="max-w-[250px] px-4 py-3">
                  <div
                    className={`whitespace-pre-wrap break-all rounded-md p-2 text-xs ${
                      changed
                        ? "bg-red-50 text-red-700"
                        : "text-slate-600"
                    }`}
                  >
                    {oldValue}
                  </div>
                </td>

                <td className="max-w-[250px] px-4 py-3">
                  <div
                    className={`whitespace-pre-wrap break-all rounded-md p-2 text-xs ${
                      changed
                        ? "bg-emerald-50 text-emerald-700"
                        : "text-slate-600"
                    }`}
                  >
                    {newValue}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function AuditLogs() {
  // ===================================================
  // SERVER DATA STATES
  // ===================================================

  // Future backend integration will populate these states.
  // null represents unavailable data.
  // No dummy audit records are used.

  const [logs] =
    useState<AuditLog[] | null>(null);

  const [summary] =
    useState<AuditSummary | null>(null);

  const [actors] =
    useState<ActorOption[] | null>(null);

  const [schools] =
    useState<SchoolOption[] | null>(null);

  const records = logs ?? [];

  // ===================================================
  // UI STATES
  // ===================================================

  const [filters, setFilters] =
    useState<AuditFilters>(initialFilters);

  const [currentPage, setCurrentPage] =
    useState(1);

  const [selectedLog, setSelectedLog] =
    useState<AuditLog | null>(null);

  const [showAdvancedFilters, setShowAdvancedFilters] =
    useState(false);

  // ===================================================
  // SUMMARY CARDS
  // ===================================================

  const stats = [
    {
      title: "Total Activities",
      value: summary?.totalActivities,
      description: "Recorded platform activities",
      icon: Activity,
      background: "bg-blue-50",
      color: "text-blue-600",
    },
    {
      title: "Today's Activities",
      value: summary?.todayActivities,
      description: "Activities recorded today",
      icon: CalendarDays,
      background: "bg-indigo-50",
      color: "text-indigo-600",
    },
    {
      title: "Failed Operations",
      value: summary?.failedOperations,
      description: "Unsuccessful platform operations",
      icon: AlertTriangle,
      background: "bg-red-50",
      color: "text-red-600",
    },
    {
      title: "Security Events",
      value: summary?.securityEvents,
      description: "Authentication and security activity",
      icon: ShieldCheck,
      background: "bg-emerald-50",
      color: "text-emerald-600",
    },
  ];

  // ===================================================
  // FILTER HANDLERS
  // ===================================================

  function updateFilter<K extends keyof AuditFilters>(
    field: K,
    value: AuditFilters[K]
  ) {
    setFilters((previous) => ({
      ...previous,
      [field]: value,
    }));

    setCurrentPage(1);
  }

  function resetFilters() {
    setFilters({ ...initialFilters });
    setCurrentPage(1);
  }

  const hasFilters = Object.entries(filters).some(
    ([key, value]) =>
      value !==
      initialFilters[key as keyof AuditFilters]
  );

  const dateError =
    filters.fromDate &&
    filters.toDate &&
    filters.fromDate > filters.toDate
      ? "From date cannot be after the to date."
      : filters.fromDate > getToday() ||
        filters.toDate > getToday()
      ? "Audit log dates cannot be in the future."
      : "";

  // ===================================================
  // SEARCH AND FILTERS
  // ===================================================

  const keyword = filters.search
    .trim()
    .toLowerCase();

  const filteredLogs = dateError
    ? []
    : records.filter((log) => {
        const matchesSearch = [
          log.actorName,
          log.actorEmail,
          log.actorRole,
          log.module,
          log.action,
          log.description,
          log.schoolName,
          log.entityName,
          log.ipAddress,
        ].some((value) =>
          (value ?? "")
            .toLowerCase()
            .includes(keyword)
        );

        const matchesModule =
          filters.module === "All" ||
          log.module === filters.module;

        const matchesAction =
          filters.action === "All" ||
          log.action === filters.action;

        const matchesStatus =
          filters.status === "All" ||
          log.status === filters.status;

        const matchesActor =
          !filters.actorId ||
          log.actorId === filters.actorId;

        const matchesSchool =
          !filters.schoolId ||
          log.schoolId === filters.schoolId;

        const logDate = getDateKey(log.createdAt);

        const matchesFromDate =
          !filters.fromDate ||
          (
            Boolean(logDate) &&
            logDate >= filters.fromDate
          );

        const matchesToDate =
          !filters.toDate ||
          (
            Boolean(logDate) &&
            logDate <= filters.toDate
          );

        return (
          matchesSearch &&
          matchesModule &&
          matchesAction &&
          matchesStatus &&
          matchesActor &&
          matchesSchool &&
          matchesFromDate &&
          matchesToDate
        );
      });

  // Latest activity first.

  const sortedLogs = [...filteredLogs].sort(
    (first, second) =>
      new Date(second.createdAt).getTime() -
      new Date(first.createdAt).getTime()
  );

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(sortedLogs.length / PAGE_SIZE)
  );

  const safePage = Math.min(
    currentPage,
    totalPages
  );

  const startIndex = (safePage - 1) * PAGE_SIZE;

  const visibleLogs = sortedLogs.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  // ===================================================
  // CSV EXPORT
  // ===================================================

  function exportAuditLogs() {
    if (
      logs === null ||
      sortedLogs.length === 0 ||
      dateError
    ) {
      return;
    }

    const headers = [
      "Log ID",
      "Date and Time",
      "Performed By",
      "Role",
      "Module",
      "Action",
      "School",
      "Status",
    ];

    function escapeCsv(
      value: string | null | undefined
    ) {
      let text = String(value ?? "");

      // Prevent spreadsheet formula injection.

      if (/^\s*[=+\-@]|^[\t\r\n]/.test(text)) {
        text = `'${text}`;
      }

      return `"${text.replace(/"/g, '""')}"`;
    }

    // Sensitive payloads, IP addresses, user agents,
    // descriptions and error messages are not exported.

    const rows = [
      headers.map(escapeCsv).join(","),

      ...sortedLogs.map((log) =>
        [
          log.id,
          formatDateTime(log.createdAt),
          log.actorName,
          log.actorRole,
          log.module,
          log.action,
          log.schoolName,
          log.status,
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];

    const blob = new Blob(
      ["\uFEFF", rows.join("\r\n")],
      {
        type: "text/csv;charset=utf-8;",
      }
    );

    const url = URL.createObjectURL(blob);

    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download =
      `erp-audit-logs-${getToday()}.csv`;

    document.body.appendChild(anchor);

    anchor.click();
    anchor.remove();

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  // ===================================================
  // PAGE UI
  // ===================================================

  return (
    <div className="space-y-6">

      {/* ================= PAGE HEADER ================= */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Audit Logs
          </h1>

          <p className="mt-1 text-sm text-slate-500 sm:text-base">
            Monitor platform activity, administrative
            operations and security events.
          </p>
        </div>

        <button
          type="button"
          onClick={exportAuditLogs}
          disabled={
            logs === null ||
            sortedLogs.length === 0 ||
            Boolean(dateError)
          }
          className={primaryButton}
        >
          <Download size={18} />
          Export Logs
        </button>
      </div>

      {/* ================= SUMMARY CARDS ================= */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className={`${cardClass} transition hover:shadow-md`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-500">
                    {stat.title}
                  </p>

                  <h2 className="mt-2 text-2xl font-bold text-slate-900">
                    {stat.value?.toLocaleString("en-IN") ?? "—"}
                  </h2>
                </div>

                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${stat.background} ${stat.color}`}
                >
                  <Icon size={24} />
                </div>
              </div>

              <p className="mt-3 text-xs text-slate-500">
                {stat.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* ================= AUDIT SECURITY NOTICE ================= */}

      <section className="rounded-xl border border-indigo-100 bg-indigo-50 p-5">
        <div className="flex items-start gap-4">
          <div className="rounded-xl bg-white p-3 text-[#27348b] shadow-sm">
            <LockKeyhole size={24} />
          </div>

          <div>
            <h2 className="font-semibold text-[#27348b]">
              Read-Only Audit History
            </h2>

            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              Audit records are intended to track platform
              activities and administrative changes.
              Editing and deleting audit records are not
              available from this interface.
            </p>
          </div>
        </div>
      </section>

      {/* ================= QUICK FILTERS ================= */}

      <section className={cardClass}>
        <h2 className="mb-4 font-bold text-slate-900">
          Quick Activity Filters
        </h2>

        <div className="flex flex-wrap gap-3">
          {[
            {
              label: "All Activities",
              module: "All",
              status: "All",
            },
            {
              label: "School Management",
              module: "Schools",
              status: "All",
            },
            {
              label: "Payments",
              module: "Payments",
              status: "All",
            },
            {
              label: "Authentication",
              module: "Authentication",
              status: "All",
            },
            {
              label: "Security Events",
              module: "Security",
              status: "All",
            },
            {
              label: "Failed Operations",
              module: "All",
              status: "Failed",
            },
          ].map((item) => {
            const selected =
              filters.module === item.module &&
              filters.status === item.status;

            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setFilters({
                    ...initialFilters,
                    module: item.module,
                    status: item.status,
                  });

                  setCurrentPage(1);
                }}
                className={`rounded-lg border px-4 py-2.5 text-sm font-medium transition ${
                  selected
                    ? "border-[#27348b] bg-indigo-50 text-[#27348b]"
                    : "border-gray-200 bg-white text-slate-600 hover:border-[#27348b]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* ================= AUDIT DIRECTORY ================= */}

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-100 p-5 sm:p-6">

          {/* DIRECTORY HEADER */}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Activity History
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                View administrative and system activity records.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                setShowAdvancedFilters(
                  (previous) => !previous
                )
              }
              aria-expanded={showAdvancedFilters}
              className={secondaryButton}
            >
              <CalendarDays size={17} />

              {showAdvancedFilters
                ? "Hide Advanced Filters"
                : "Advanced Filters"}
            </button>
          </div>

          {/* ================= BASIC FILTERS ================= */}

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

            {/* SEARCH */}

            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                aria-label="Search audit logs"
                value={filters.search}
                placeholder="Search user, module or activity..."
                className={`${inputClass} pl-10`}
                onChange={(event) =>
                  updateFilter(
                    "search",
                    event.target.value
                  )
                }
              />
            </div>

            {/* MODULE FILTER */}

            <select
              value={filters.module}
              aria-label="Filter by module"
              className={inputClass}
              onChange={(event) =>
                updateFilter(
                  "module",
                  event.target.value
                )
              }
            >
              <option value="All">
                All Modules
              </option>

              {auditModules.map((module) => (
                <option key={module} value={module}>
                  {module}
                </option>
              ))}
            </select>

            {/* ACTION FILTER */}

            <select
              value={filters.action}
              aria-label="Filter by action"
              className={inputClass}
              onChange={(event) =>
                updateFilter(
                  "action",
                  event.target.value
                )
              }
            >
              <option value="All">
                All Actions
              </option>

              {auditActions.map((action) => (
                <option key={action} value={action}>
                  {action}
                </option>
              ))}
            </select>

            {/* STATUS FILTER */}

            <select
              value={filters.status}
              aria-label="Filter by status"
              className={inputClass}
              onChange={(event) =>
                updateFilter(
                  "status",
                  event.target.value
                )
              }
            >
              <option value="All">All Status</option>
              <option value="Success">Success</option>
              <option value="Failed">Failed</option>
            </select>
          </div>

          {/* ================= ADVANCED FILTERS ================= */}

          {showAdvancedFilters && (
            <div className="mt-5 grid grid-cols-1 gap-4 rounded-xl border border-gray-200 bg-slate-50 p-4 sm:grid-cols-2 xl:grid-cols-4">

              {/* USER FILTER */}

              <div>
                <label
                  htmlFor="audit-actor"
                  className={labelClass}
                >
                  Performed By
                </label>

                <select
                  id="audit-actor"
                  value={filters.actorId}
                  disabled={actors === null}
                  className={inputClass}
                  onChange={(event) =>
                    updateFilter(
                      "actorId",
                      event.target.value
                    )
                  }
                >
                  <option value="">
                    {actors === null
                      ? "User data unavailable"
                      : "All Users"}
                  </option>

                  {(actors ?? []).map((actor) => (
                    <option key={actor.id} value={actor.id}>
                      {actor.name} ({actor.email})
                    </option>
                  ))}
                </select>
              </div>

              {/* SCHOOL FILTER */}

              <div>
                <label
                  htmlFor="audit-school"
                  className={labelClass}
                >
                  School
                </label>

                <select
                  id="audit-school"
                  value={filters.schoolId}
                  disabled={schools === null}
                  className={inputClass}
                  onChange={(event) =>
                    updateFilter(
                      "schoolId",
                      event.target.value
                    )
                  }
                >
                  <option value="">
                    {schools === null
                      ? "School data unavailable"
                      : "All Schools"}
                  </option>

                  {(schools ?? []).map((school) => (
                    <option key={school.id} value={school.id}>
                      {school.name} ({school.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* FROM DATE */}

              <div>
                <label
                  htmlFor="audit-from-date"
                  className={labelClass}
                >
                  From Date
                </label>

                <input
                  id="audit-from-date"
                  type="date"
                  value={filters.fromDate}
                  max={filters.toDate || getToday()}
                  className={inputClass}
                  onChange={(event) =>
                    updateFilter(
                      "fromDate",
                      event.target.value
                    )
                  }
                />
              </div>

              {/* TO DATE */}

              <div>
                <label
                  htmlFor="audit-to-date"
                  className={labelClass}
                >
                  To Date
                </label>

                <input
                  id="audit-to-date"
                  type="date"
                  value={filters.toDate}
                  min={filters.fromDate || undefined}
                  max={getToday()}
                  className={inputClass}
                  onChange={(event) =>
                    updateFilter(
                      "toDate",
                      event.target.value
                    )
                  }
                />
              </div>
            </div>
          )}

          {/* DATE VALIDATION */}

          {dateError && (
            <div
              role="alert"
              className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {dateError}
            </div>
          )}

          {/* RESET FILTERS */}

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className={`${secondaryButton} mt-4`}
            >
              <RotateCcw size={16} />
              Reset Filters
            </button>
          )}
        </div>

        {/* ================= AUDIT LOGS TABLE ================= */}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1450px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                {[
                  "Date & Time",
                  "Performed By",
                  "Role",
                  "Module",
                  "Action",
                  "Description",
                  "School",
                  "IP Address",
                  "Status",
                  "Actions",
                ].map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className="whitespace-nowrap px-5 py-4 font-semibold"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {visibleLogs.length > 0 ? (
                visibleLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="transition hover:bg-slate-50"
                  >

                    {/* DATE AND TIME */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      <div className="flex items-center gap-2">
                        <Clock
                          size={16}
                          className="text-slate-400"
                        />

                        {formatDateTime(log.createdAt)}
                      </div>
                    </td>

                    {/* USER */}

                    <td className="px-5 py-4">
                      <div className="flex min-w-[180px] items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#27348b]">
                          <UserRound size={21} />
                        </div>

                        <div>
                          <p className="font-semibold text-slate-800">
                            {log.actorName || "—"}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {log.actorEmail || "—"}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* ROLE */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      {log.actorRole || "—"}
                    </td>

                    {/* MODULE */}

                    <td className="whitespace-nowrap px-5 py-4">
                      <span className="rounded-md bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700">
                        {log.module}
                      </span>
                    </td>

                    {/* ACTION */}

                    <td className="px-5 py-4">
                      <ActionBadge action={log.action} />
                    </td>

                    {/* DESCRIPTION */}

                    <td className="px-5 py-4">
                      <p
                        title={log.description}
                        className="max-w-[260px] truncate text-slate-600"
                      >
                        {log.description || "—"}
                      </p>
                    </td>

                    {/* SCHOOL */}

                    <td className="px-5 py-4 text-slate-600">
                      {log.schoolName || "—"}
                    </td>

                    {/* IP ADDRESS */}

                    <td className="whitespace-nowrap px-5 py-4">
                      <span className="font-mono text-xs text-slate-600">
                        {log.ipAddress || "—"}
                      </span>
                    </td>

                    {/* STATUS */}

                    <td className="px-5 py-4">
                      <StatusBadge status={log.status} />
                    </td>

                    {/* VIEW ACTION */}

                    <td className="px-5 py-4">
                      <button
                        type="button"
                        title="View Activity Details"
                        aria-label="View activity details"
                        onClick={() => setSelectedLog(log)}
                        className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100"
                      >
                        <Eye size={18} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={10}
                    className="px-6 py-16 text-center"
                  >
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-slate-100">
                      <History
                        size={34}
                        className="text-slate-400"
                      />
                    </div>

                    <h3 className="font-semibold text-slate-800">
                      {dateError
                        ? "Invalid date range"
                        : logs === null
                        ? "Audit log data unavailable"
                        : "No audit logs found"}
                    </h3>

                    <p className="mt-2 text-sm text-slate-500">
                      {dateError
                        ? "Correct the date filters."
                        : logs === null
                        ? "Activity records will appear after backend integration."
                        : hasFilters
                        ? "Try changing your search or filters."
                        : "No platform activities have been recorded."}
                    </p>

                    {hasFilters && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className={`${secondaryButton} mt-5`}
                      >
                        <RotateCcw size={17} />
                        Reset Filters
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* ================= PAGINATION ================= */}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 px-5 py-4">
          <p className="text-sm text-slate-500">
            {dateError
              ? "Invalid date range"
              : logs === null
              ? "Records unavailable"
              : `Showing ${
                  sortedLogs.length
                    ? startIndex + 1
                    : 0
                } to ${Math.min(
                  startIndex + PAGE_SIZE,
                  sortedLogs.length
                )} of ${sortedLogs.length} activities`}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous page"
              disabled={
                logs === null ||
                safePage <= 1 ||
                Boolean(dateError)
              }
              onClick={() =>
                setCurrentPage(safePage - 1)
              }
              className="rounded-lg border border-gray-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={19} />
            </button>

            <span className="px-3 text-sm font-medium text-slate-700">
              {logs === null || dateError
                ? "—"
                : `${safePage} / ${totalPages}`}
            </span>

            <button
              type="button"
              aria-label="Next page"
              disabled={
                logs === null ||
                safePage >= totalPages ||
                Boolean(dateError)
              }
              onClick={() =>
                setCurrentPage(safePage + 1)
              }
              className="rounded-lg border border-gray-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={19} />
            </button>
          </div>
        </div>
      </section>

      {/* ================================================= */}
      {/* ACTIVITY DETAILS MODAL */}
      {/* ================================================= */}

      {selectedLog && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="audit-detail-title"
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
          >

            {/* MODAL HEADER */}

            <div className="flex shrink-0 items-center justify-between border-b border-gray-200 p-5 sm:p-6">
              <div>
                <h2
                  id="audit-detail-title"
                  className="text-xl font-bold text-slate-900"
                >
                  Activity Details
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Complete information about the recorded activity.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                aria-label="Close activity details"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={22} />
              </button>
            </div>

            {/* MODAL BODY */}

            <div className="min-h-0 space-y-6 overflow-y-auto p-5 sm:p-6">

              {/* ACTIVITY SUMMARY */}

              <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-5">
                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-indigo-100 text-[#27348b]">
                  <Activity size={28} />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="break-words text-lg font-bold text-slate-900">
                    {selectedLog.action}
                    {" · "}
                    {selectedLog.module}
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    {formatDateTime(selectedLog.createdAt)}
                  </p>
                </div>

                <StatusBadge status={selectedLog.status} />
              </div>

              {/* DESCRIPTION */}

              <section>
                <h3 className="mb-3 flex items-center gap-2 font-semibold text-slate-900">
                  <FileText
                    size={19}
                    className="text-[#27348b]"
                  />
                  Activity Description
                </h3>

                <div className="rounded-lg border border-gray-200 p-4">
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600">
                    {selectedLog.description || "—"}
                  </p>
                </div>
              </section>

              {/* ACTOR INFORMATION */}

              <section>
                <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">
                  <UserRound size={20} />
                  User Information
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <DetailItem
                    label="Performed By"
                    value={selectedLog.actorName}
                  />

                  <DetailItem
                    label="Email Address"
                    value={selectedLog.actorEmail}
                  />

                  <DetailItem
                    label="User Role"
                    value={selectedLog.actorRole}
                  />

                  <DetailItem
                    label="User ID"
                    value={selectedLog.actorId}
                  />
                </div>
              </section>

              {/* OPERATION INFORMATION */}

              <section className="border-t border-gray-100 pt-6">
                <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">
                  <History size={20} />
                  Operation Information
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <DetailItem
                    label="Audit Log ID"
                    value={selectedLog.id}
                  />

                  <DetailItem
                    label="Module"
                    value={selectedLog.module}
                  />

                  <DetailItem
                    label="Action"
                    value={selectedLog.action}
                  />

                  <DetailItem
                    label="Affected Record"
                    value={selectedLog.entityName}
                  />

                  <DetailItem
                    label="Affected Record ID"
                    value={selectedLog.entityId}
                  />

                  <DetailItem
                    label="Associated School"
                    value={selectedLog.schoolName}
                  />

                  <DetailItem
                    label="School ID"
                    value={selectedLog.schoolId}
                  />

                  <DetailItem
                    label="Recorded On (IST)"
                    value={formatDateTime(
                      selectedLog.createdAt
                    )}
                  />
                </div>
              </section>

              {/* FIELD LEVEL CHANGES */}

              <section className="border-t border-gray-100 pt-6">
                <h3 className="mb-2 font-semibold text-[#27348b]">
                  Record Changes
                </h3>

                <p className="mb-4 text-sm text-slate-500">
                  Compare previous and updated record values.
                </p>

                <ValueComparison
                  oldValues={selectedLog.oldValues}
                  newValues={selectedLog.newValues}
                />
              </section>

              {/* REQUEST INFORMATION */}

              <section className="border-t border-gray-100 pt-6">
                <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">
                  <Globe size={20} />
                  Request Information
                </h3>

                <div className="space-y-4">
                  <DetailItem
                    label="IP Address"
                    value={selectedLog.ipAddress}
                  />

                  <DetailItem
                    label="User Agent"
                    value={selectedLog.userAgent}
                  />
                </div>
              </section>

              {/* FAILED OPERATION INFORMATION */}

              {selectedLog.status === "Failed" && (
                <section className="rounded-xl border border-red-100 bg-red-50 p-4">
                  <h3 className="flex items-center gap-2 font-semibold text-red-800">
                    <AlertTriangle size={19} />
                    Failure Information
                  </h3>

                  <p className="mt-3 whitespace-pre-wrap break-words text-sm text-red-700">
                    {selectedLog.errorMessage ||
                      "Failure details unavailable."}
                  </p>
                </section>
              )}

              {/* DATA PROTECTION NOTICE */}

              <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-4">
                <ShieldCheck
                  size={19}
                  className="shrink-0 text-[#27348b]"
                />

                <p className="text-xs leading-relaxed text-slate-600">
                  Passwords, authentication tokens and
                  sensitive credentials must be excluded
                  from backend audit records. This
                  activity record is read-only.
                </p>
              </div>
            </div>

            {/* MODAL FOOTER */}

            <div className="flex shrink-0 justify-end border-t border-gray-200 bg-slate-50 p-5">
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className={primaryButton}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= AUDIT INFORMATION ================= */}

      <div className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4">
        <Info
          size={20}
          className="mt-0.5 shrink-0 text-[#27348b]"
        />

        <div>
          <p className="text-sm font-semibold text-slate-700">
            Audit Logging Information
          </p>

          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Audit logs must be generated automatically
            by the backend. Actor identity, operation
            status, timestamps and record changes must
            be verified on the server. This page only
            displays authorized audit records.
          </p>
        </div>
      </div>
    </div>
  );
}