// src/pages/admin/library/libraryReports.tsx
// Library reports. Overview data: /api/library/reports/inventory,
// /reports/category-wise, /reports/circulation, /fines.
// Detailed reports (one tab each, with filters, pagination and CSV):
// /reports/inventory, /circulation, /overdue, /fine-collection, /members,
// /lost-damaged, /procurement, /stock-verification.
import { useState } from "react";
import type { ReactNode } from "react";
import Pagination from "../../../components/common/Pagination";
import {
  getCategories,
  getCategoryReport,
  getCirculationReport,
  getFines,
  getInventoryReport,
  getReportPage,
} from "../../../../api/library/libraryApi";
import type { ReportPage, Row } from "../../../../api/library/libraryApi";
import {
  PAGE_SIZES,
  downloadCsv,
  errorText,
  inputStyle,
  labelStyle,
  memberTypeLabel,
  money,
  secondaryBtn,
  shortDate,
  useDebounced,
  useRemote,
} from "./libraryShared";
import { PageState, TableState, SessionBoundary } from "./libraryUi";
import DotsLoader from "../../../components/common/DotsLoader";

// ---------- Small value helpers ----------

// The backend returns some summaries as a one-row list ([{...}]).
function first(value: unknown): Row {
  if (Array.isArray(value)) return (value[0] as Row) ?? {};
  return (value as Row) ?? {};
}

function text(row: Row, key: string): string {
  const value = row[key];
  return value === null || value === undefined || value === "" ? "-" : String(value);
}

function count(row: Row, key: string): string {
  const value = Number(row[key]);
  return Number.isFinite(value) ? value.toLocaleString("en-IN") : "-";
}

function amount(row: Row, key: string): string {
  return row[key] === null || row[key] === undefined ? "-" : money(row[key] as string);
}

function label(value: unknown): string {
  if (value === null || value === undefined || value === "") return "-";
  return String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}


// ---------- Report definitions ----------

type ReportId =
  | "inventory"
  | "circulation"
  | "overdue"
  | "fine-collection"
  | "members"
  | "lost-damaged"
  | "procurement"
  | "stock-verification";

type Column = {
  label: string;
  value: (row: Row) => string;
  render?: (row: Row) => ReactNode;
};

type SelectFilter = { key: string; label: string; options: { value: string; label: string }[] };

type ReportDef = {
  id: ReportId;
  title: string;
  dateRange?: string; // label of the date the range applies to
  searchPlaceholder?: string;
  selects?: SelectFilter[];
  categoryFilter?: boolean;
  columns: Column[];
  summary: (data: ReportPage) => { label: string; value: string }[];
  emptyText: string;
};

const MEMBER_TYPE_FILTER: SelectFilter = {
  key: "member_type",
  label: "Member type",
  options: [
    { value: "student", label: "Student" },
    { value: "staff", label: "Teacher" },
  ],
};

const statusBadge = (value: unknown) => {
  const tone =
    value === "overdue" || value === "lost" || value === "missing"
      ? "bg-red-100 text-red-700"
      : value === "damaged" || value === "partially_received" || value === "issued"
      ? "bg-yellow-100 text-yellow-800"
      : value === "withdrawn" || value === "cancelled"
      ? "bg-gray-100 text-gray-700"
      : "bg-green-100 text-green-700";
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>{label(value)}</span>;
};

const REPORTS: ReportDef[] = [
  {
    id: "inventory",
    title: "Inventory",
    searchPlaceholder: "Title, book code or ISBN",
    categoryFilter: true,
    columns: [
      { label: "Book Code", value: (r) => text(r, "accession_code") },
      { label: "Title", value: (r) => text(r, "title") },
      { label: "Category", value: (r) => text(r, "category_name") },
      { label: "Total", value: (r) => count(r, "total_copies") },
      { label: "Available", value: (r) => count(r, "available_copies") },
      { label: "Issued", value: (r) => count(r, "issued_copies") },
      { label: "Damaged", value: (r) => count(r, "damaged_copies") },
      { label: "Lost", value: (r) => count(r, "lost_copies") },
      { label: "Withdrawn", value: (r) => count(r, "withdrawn_copies") },
      { label: "Shelf", value: (r) => text(r, "shelf_location") },
    ],
    summary: (d) => {
      const s = first(d.summary);
      return [
        { label: "Titles", value: count(s, "total_books") },
        { label: "Copies", value: count(s, "total_copies") },
        { label: "Available", value: count(s, "available_copies") },
        { label: "Issued", value: count(s, "issued_copies") },
      ];
    },
    emptyText: "No books match these filters.",
  },
  {
    id: "circulation",
    title: "Circulation",
    dateRange: "Issue date",
    searchPlaceholder: "Member, book or copy code",
    selects: [
      {
        key: "status",
        label: "Status",
        options: [
          { value: "issued", label: "Issued" },
          { value: "overdue", label: "Overdue" },
          { value: "returned", label: "Returned" },
        ],
      },
      MEMBER_TYPE_FILTER,
    ],
    columns: [
      { label: "Issued On", value: (r) => shortDate(r.issued_on as string) },
      { label: "Member", value: (r) => `${text(r, "member_name")} (${text(r, "member_code")})` },
      { label: "Type", value: (r) => memberTypeLabel(r.member_type) },
      { label: "Book", value: (r) => text(r, "book_title") },
      { label: "Copy Code", value: (r) => text(r, "barcode") },
      { label: "Due Date", value: (r) => shortDate(r.due_date as string) },
      { label: "Returned On", value: (r) => shortDate(r.returned_on as string | null) },
      { label: "Renewals", value: (r) => count(r, "renewal_count") },
      { label: "Status", value: (r) => label(r.issue_status), render: (r) => statusBadge(r.issue_status) },
    ],
    summary: (d) => {
      const issued = first(d.issued);
      const returned = first(d.returned);
      const current = first(d.current);
      return [
        { label: "Issued in period", value: count(issued, "total_issued") },
        { label: "Returned in period", value: count(returned, "total_returned") },
        { label: "Returned late", value: count(returned, "returned_late") },
        { label: "Currently issued", value: count(current, "currently_issued") },
        { label: "Currently overdue", value: count(current, "currently_overdue") },
      ];
    },
    emptyText: "No issues found for this period.",
  },
  {
    id: "overdue",
    title: "Overdue Books",
    searchPlaceholder: "Member, book or copy code",
    selects: [MEMBER_TYPE_FILTER],
    columns: [
      { label: "Member", value: (r) => `${text(r, "member_name")} (${text(r, "member_code")})` },
      { label: "Type", value: (r) => memberTypeLabel(r.member_type) },
      { label: "Book", value: (r) => text(r, "book_title") },
      { label: "Copy Code", value: (r) => text(r, "barcode") },
      { label: "Due Date", value: (r) => shortDate(r.due_date as string) },
      {
        label: "Days Late",
        value: (r) => count(r, "overdue_days"),
        render: (r) => (
          <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-700">
            {count(r, "overdue_days")} days
          </span>
        ),
      },
      { label: "Fine (estimated)", value: (r) => amount(r, "estimated_fine") },
    ],
    summary: (d) => {
      const s = first(d.summary);
      return [
        { label: "Overdue books", value: count(s, "total") },
        { label: "Members affected", value: count(s, "affected_members") },
        { label: "Estimated fines", value: amount(s, "total_estimated_fine") },
      ];
    },
    emptyText: "No overdue books found.",
  },
  {
    id: "fine-collection",
    title: "Fine Collection",
    dateRange: "Payment date",
    searchPlaceholder: "Receipt, member or book",
    selects: [
      {
        key: "payment_mode",
        label: "Payment mode",
        options: [
          { value: "cash", label: "Cash" },
          { value: "upi", label: "UPI" },
          { value: "card", label: "Card" },
          { value: "bank_transfer", label: "Bank transfer" },
          { value: "cheque", label: "Cheque" },
          { value: "dd", label: "Demand draft" },
        ],
      },
    ],
    columns: [
      { label: "Date", value: (r) => shortDate(r.payment_date as string) },
      { label: "Receipt", value: (r) => text(r, "receipt_no") },
      { label: "Member", value: (r) => `${text(r, "member_name")} (${text(r, "member_code")})` },
      { label: "Book", value: (r) => text(r, "book_title") },
      { label: "Mode", value: (r) => label(r.payment_mode) },
      { label: "Reference", value: (r) => text(r, "transaction_reference") },
      { label: "Amount", value: (r) => amount(r, "amount") },
      { label: "Collected By", value: (r) => text(r, "collected_by") },
    ],
    summary: (d) => {
      const collected = first(d.collected);
      const assessed = first(d.assessed);
      const waived = first(d.waived);
      const outstanding = first(d.current_outstanding);
      return [
        { label: "Collected in period", value: amount(collected, "collected_amount") },
        { label: "Payments", value: count(collected, "payment_count") },
        { label: "Fines assessed", value: amount(assessed, "assessed_amount") },
        { label: "Waived", value: amount(waived, "waived_amount") },
        { label: "Outstanding now", value: amount(outstanding, "outstanding_amount") },
      ];
    },
    emptyText: "No fine payments found for this period.",
  },
  {
    id: "members",
    title: "Member Activity",
    searchPlaceholder: "Name, membership, admission or teacher code",
    selects: [
      MEMBER_TYPE_FILTER,
      {
        key: "status",
        label: "Status",
        options: [
          { value: "active", label: "Active" },
          { value: "inactive", label: "Inactive" },
          { value: "suspended", label: "Suspended" },
        ],
      },
    ],
    columns: [
      { label: "Member", value: (r) => text(r, "member_name") },
      { label: "Membership Code", value: (r) => text(r, "member_code") },
      { label: "Admission / Teacher Code", value: (r) => text(r, "person_code") },
      { label: "Type", value: (r) => memberTypeLabel(r.member_type) },
      { label: "Status", value: (r) => label(r.status), render: (r) => statusBadge(r.status) },
      { label: "Joined", value: (r) => shortDate(r.joined_on as string) },
      { label: "Limit", value: (r) => count(r, "borrowing_limit") },
      { label: "Borrowed Now", value: (r) => count(r, "currently_borrowed") },
      { label: "Overdue", value: (r) => count(r, "overdue_books") },
      { label: "Lifetime Issues", value: (r) => count(r, "lifetime_issues") },
    ],
    summary: (d) => {
      const s = first(d.summary);
      return [
        { label: "Members", value: count(s, "total") },
        { label: "Students", value: count(s, "student_members") },
        { label: "Teachers", value: count(s, "staff_members") },
        { label: "Borrowing now", value: count(s, "borrowing_members") },
        { label: "With overdue books", value: count(s, "overdue_members") },
      ];
    },
    emptyText: "No members match these filters.",
  },
  {
    id: "lost-damaged",
    title: "Lost & Damaged",
    searchPlaceholder: "Title, book code or copy code",
    categoryFilter: true,
    selects: [
      {
        key: "copy_status",
        label: "Copy status",
        options: [
          { value: "damaged", label: "Damaged" },
          { value: "lost", label: "Lost" },
          { value: "withdrawn", label: "Withdrawn" },
        ],
      },
    ],
    columns: [
      { label: "Copy Code", value: (r) => text(r, "barcode") },
      { label: "Book Code", value: (r) => text(r, "book_code") },
      { label: "Title", value: (r) => text(r, "book_title") },
      { label: "Category", value: (r) => text(r, "category_name") },
      { label: "Status", value: (r) => label(r.copy_status), render: (r) => statusBadge(r.copy_status) },
      { label: "Status Changed", value: (r) => shortDate(r.status_changed_at as string) },
      { label: "Last Return", value: (r) => shortDate(r.last_returned_on as string | null) },
      { label: "Return Condition", value: (r) => label(r.last_return_condition) },
      { label: "Purchase Price", value: (r) => amount(r, "purchase_price") },
      { label: "Notes", value: (r) => text(r, "condition_notes") },
    ],
    summary: (d) => {
      const s = first(d.summary);
      return [
        { label: "Damaged", value: count(s, "damaged_copies") },
        { label: "Lost", value: count(s, "lost_copies") },
        { label: "Withdrawn", value: count(s, "withdrawn_copies") },
        { label: "Known purchase value", value: amount(s, "affected_value") },
      ];
    },
    emptyText: "No damaged, lost or withdrawn copies.",
  },
  {
    id: "procurement",
    title: "Book Orders",
    dateRange: "Order date",
    searchPlaceholder: "Order, title, author or supplier",
    selects: [
      {
        key: "status",
        label: "Status",
        options: [
          { value: "ordered", label: "Ordered" },
          { value: "partially_received", label: "Partially received" },
          { value: "received", label: "Received" },
          { value: "cancelled", label: "Cancelled" },
        ],
      },
    ],
    columns: [
      { label: "Order Date", value: (r) => shortDate(r.order_date as string) },
      { label: "Order", value: (r) => text(r, "order_code") },
      { label: "Title", value: (r) => text(r, "title") },
      { label: "Supplier", value: (r) => text(r, "supplier_name") },
      { label: "Ordered", value: (r) => count(r, "quantity") },
      { label: "Received", value: (r) => count(r, "received_quantity") },
      { label: "Pending", value: (r) => count(r, "pending_quantity") },
      { label: "Unit Price", value: (r) => amount(r, "unit_price") },
      { label: "Order Value", value: (r) => amount(r, "order_value") },
      { label: "Status", value: (r) => label(r.status), render: (r) => statusBadge(r.status) },
    ],
    summary: (d) => {
      const orders = first(d.orders);
      const receipts = first(d.receipts);
      const pending = first(d.current_pending);
      return [
        { label: "Orders in period", value: count(orders, "total_orders") },
        { label: "Order value", value: amount(orders, "total_order_value") },
        { label: "Copies received", value: count(receipts, "received_quantity") },
        { label: "Copies pending now", value: count(pending, "pending_quantity") },
      ];
    },
    emptyText: "No book orders found for this period.",
  },
  {
    id: "stock-verification",
    title: "Stock Verification",
    dateRange: "Approval date",
    columns: [
      { label: "Verification", value: (r) => text(r, "verification_code") },
      { label: "Book", value: (r) => text(r, "book_title") },
      { label: "System Copies", value: (r) => count(r, "system_copies") },
      { label: "Physical Count", value: (r) => count(r, "physical_count") },
      { label: "Difference", value: (r) => count(r, "difference") },
      { label: "Missing", value: (r) => count(r, "missing_copies") },
      { label: "Damaged", value: (r) => count(r, "damaged_copies") },
      { label: "Recovered", value: (r) => count(r, "recovered_copies") },
      { label: "Approved On", value: (r) => shortDate(r.approved_at as string | null) },
      { label: "Approved By", value: (r) => text(r, "approved_by_name") },
    ],
    summary: (d) => {
      const s = first(d.summary);
      return [
        { label: "Approved verifications", value: count(s, "total") },
        { label: "Missing copies found", value: count(s, "missing_copy_events") },
        { label: "Damaged copies found", value: count(s, "damaged_copy_events") },
        { label: "Copies recovered", value: count(s, "recovered_copy_events") },
      ];
    },
    emptyText: "No approved stock verifications for this period.",
  },
];

// Largest CSV export, fetched 100 rows at a time.
const CSV_PAGE = 100;
const CSV_MAX_ROWS = 5000;

// ---------- Detailed report (one tab) ----------

function ReportView({ def }: { def: ReportDef }) {
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounced(searchInput.trim());
  const [selects, setSelects] = useState<Record<string, string>>({});
  const [categoryId, setCategoryId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  const dateError = Boolean(fromDate && toDate && fromDate > toDate);

  // Shared by every tab that filters by category: switching tabs reuses it.
  const categories = useRemote(
    () => (def.categoryFilter ? getCategories({ limit: 100 }) : Promise.resolve(null)),
    [Boolean(def.categoryFilter)],
    { cache: "library:report-categories" }
  );

  const filters = {
    ...(def.searchPlaceholder ? { search } : {}),
    ...(def.categoryFilter ? { category_id: categoryId } : {}),
    ...(def.dateRange ? { from_date: fromDate, to_date: toDate } : {}),
    ...selects,
  };

  const report = useRemote(
    () =>
      dateError
        ? Promise.reject(new Error("From date cannot be after To date."))
        : getReportPage(def.id, { ...filters, page, limit: pageSize }),
    [def.id, JSON.stringify(filters), page, pageSize, dateError],
    // Going back to a tab shows its last page at once. Reports with money
    // (fines, charges, order values) are always re-checked in the background.
    { cache: "library:report", freshMs: MONEY_REPORTS.has(def.id) ? 0 : 30_000 }
  );

  const rows = report.data?.records ?? [];
  const total = report.data?.pagination.total ?? 0;
  // Summary is shown only from a successful reply, never as zeros on error.
  const summary = report.data && !report.error ? def.summary(report.data) : [];

  function resetPage<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  }

  function clearFilters() {
    setSearchInput("");
    setSelects({});
    setCategoryId("");
    setFromDate("");
    setToDate("");
    setPage(1);
  }

  async function exportCsv() {
    setExporting(true);
    setExportError("");
    try {
      const all: Row[] = [];
      let next = 1;
      let pages = 1;
      do {
        const result = await getReportPage(def.id, { ...filters, page: next, limit: CSV_PAGE });
        all.push(...result.records);
        pages = result.pagination.totalPages;
        next += 1;
      } while (next <= pages && all.length < CSV_MAX_ROWS);
      const day = new Date().toISOString().slice(0, 10);
      downloadCsv(`library-${def.id}-report-${day}.csv`, [
        def.columns.map((c) => c.label),
        ...all.slice(0, CSV_MAX_ROWS).map((row) => def.columns.map((c) => c.value(row))),
      ]);
    } catch (error) {
      setExportError(`CSV export failed: ${errorText(error)}`);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3">
        {def.searchPlaceholder && (
          <div className="w-full sm:w-64">
            <label className={labelStyle}>Search</label>
            <input
              className={inputStyle}
              value={searchInput}
              placeholder={def.searchPlaceholder}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
            />
          </div>
        )}
        {def.categoryFilter && (
          <div className="w-full sm:w-48">
            <label className={labelStyle}>Category</label>
            <select
              className={inputStyle}
              value={categoryId}
              onChange={(e) => resetPage(setCategoryId)(e.target.value)}
            >
              <option value="">All categories</option>
              {(categories.data?.records ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {(def.selects ?? []).map((filter) => (
          <div key={filter.key} className="w-full sm:w-44">
            <label className={labelStyle}>{filter.label}</label>
            <select
              className={inputStyle}
              value={selects[filter.key] ?? ""}
              onChange={(e) => {
                setSelects((prev) => ({ ...prev, [filter.key]: e.target.value }));
                setPage(1);
              }}
            >
              <option value="">All</option>
              {filter.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        ))}
        {def.dateRange && (
          <>
            <div className="w-full sm:w-40">
              <label className={labelStyle}>{def.dateRange} from</label>
              <input
                type="date"
                className={inputStyle}
                value={fromDate}
                onChange={(e) => resetPage(setFromDate)(e.target.value)}
              />
            </div>
            <div className="w-full sm:w-40">
              <label className={labelStyle}>To</label>
              <input
                type="date"
                className={inputStyle}
                value={toDate}
                onChange={(e) => resetPage(setToDate)(e.target.value)}
              />
            </div>
          </>
        )}
        <button className={secondaryBtn} onClick={clearFilters}>
          Clear
        </button>
        <button
          className="h-10 rounded-lg border border-[#27348b] bg-[#27348b] px-4 text-sm font-semibold text-white hover:bg-[#1f2a73] disabled:opacity-60"
          onClick={() => void exportCsv()}
          disabled={exporting || Boolean(report.error) || total === 0}
        >
          {exporting ? <DotsLoader size="sm" tone="inherit" label="Exporting..." /> : "Export CSV"}
        </button>
      </div>
      {exportError && <p className="text-sm text-red-600">{exportError}</p>}

      {/* Summary (only from a successful reply) */}
      {summary.length > 0 && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {summary.map((item) => (
            <div key={item.label} className="rounded-lg border border-gray-200 bg-gray-50 p-3">
              <div className="text-xs font-semibold uppercase text-gray-500">{item.label}</div>
              <div className="mt-1 text-lg font-bold text-gray-900">{item.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Records */}
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-left text-sm text-gray-800">
          <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
            <tr>
              {def.columns.map((c) => (
                <th key={c.label} className="whitespace-nowrap px-4 py-3">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!report.loading &&
              !report.error &&
              rows.map((row, index) => (
                <tr key={index} className="border-t border-gray-200 hover:bg-gray-50">
                  {def.columns.map((c) => (
                    <td key={c.label} className="px-4 py-3">
                      {c.render ? c.render(row) : c.value(row)}
                    </td>
                  ))}
                </tr>
              ))}
            <TableState
              colSpan={def.columns.length}
              loading={report.loading}
              error={report.error}
              empty={rows.length === 0}
              emptyText={def.emptyText}
              onRetry={() => void report.reload()}
            />
          </tbody>
        </table>
      </div>
      <Pagination
        currentPage={report.data?.pagination.page ?? page}
        totalPages={Math.max(1, report.data?.pagination.totalPages ?? 1)}
        totalItems={total}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(size: number) => {
          setPageSize(size);
          setPage(1);
        }}
        pageSizes={PAGE_SIZES}
        itemLabel="records"
      />
    </div>
  );
}

// Report tabs that show money; their cached pages are always re-checked.
const MONEY_REPORTS = new Set<string>(["overdue", "fine-collection", "members", "lost-damaged", "procurement"]);

// ---------- Page ----------

function LibraryReportsContent() {
  const overview = useRemote(
    () =>
      Promise.all([
        getInventoryReport({ limit: 1 }),
        getCirculationReport(),
        getFines({ limit: 1 }),
        getCategoryReport(),
      ]),
    [],
    // Loaded once per visit, never on tab switches. The pending-fines card
    // is money, so a cached overview is always re-checked in the background.
    { cache: "library:reports-overview", freshMs: 0 }
  );

  const [active, setActive] = useState<ReportId>("inventory");
  const activeDef = REPORTS.find((r) => r.id === active) ?? REPORTS[0]!;

  const [inventory, circulation, fines, categoryRows] = overview.data ?? [];
  const mostIssued = circulation?.most_borrowed_books ?? [];
  const categories = categoryRows ?? [];
  // The circulation "current" block is a one-row list from the backend.
  const current = first(circulation?.current);

  const summary = [
    {
      label: "Total Book Copies",
      value: count((inventory?.summary ?? {}) as Row, "total_copies"),
      color: "text-[#27348b]",
    },
    {
      label: "Currently Issued",
      value: count(current, "currently_issued"),
      color: "text-yellow-600",
    },
    {
      label: "Overdue",
      value: count(current, "currently_overdue"),
      color: "text-red-600",
    },
    {
      label: "Pending Fines",
      value: fines ? money(fines.summary.total_outstanding) : "-",
      color: "text-red-600",
    },
  ];

  const maxCategory = Math.max(1, ...categories.map((c) => c.total_books));

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Library Reports</h1>
        <p className="text-sm text-gray-500">Overview of books, issues and fines, and detailed reports</p>
      </div>

      <PageState loading={overview.loading} error={overview.error} onRetry={() => void overview.reload()}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {summary.map((item) => (
            <div key={item.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-semibold uppercase text-gray-500">{item.label}</div>
              <div className={`mt-1 text-2xl font-bold ${item.color}`}>{item.value}</div>
            </div>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <h2 className="mb-4 text-base font-semibold text-gray-900">Books by Category</h2>
            {categories.length === 0 ? (
              <p className="py-8 text-center text-sm text-gray-500">No book categories available.</p>
            ) : (
              <div className="space-y-3">
                {categories.map((category) => (
                  <div key={category.category_id ?? "none"}>
                    <div className="mb-1 flex justify-between text-sm text-gray-700">
                      <span>{category.category_name}</span>
                      <span className="font-semibold">
                        {category.total_books}
                        <span className="ml-1 text-xs font-normal text-gray-500">({category.total_copies} copies)</span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-gray-100">
                      <div
                        className="h-2.5 rounded-full bg-[#27348b]"
                        style={{ width: `${(category.total_books / maxCategory) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
            <h2 className="border-b border-gray-200 p-4 text-base font-semibold text-gray-900">Most Issued Books</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-800">
                <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Book</th>
                    <th className="px-4 py-3">Times Issued</th>
                  </tr>
                </thead>
                <tbody>
                  {mostIssued.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-gray-500">
                        No issue history available.
                      </td>
                    </tr>
                  ) : (
                    mostIssued.map((book, index) => (
                      <tr key={book.book_id} className="border-t border-gray-200">
                        <td className="px-4 py-3 text-gray-500">{index + 1}</td>
                        <td className="px-4 py-3 font-semibold">{book.title}</td>
                        <td className="px-4 py-3">{book.issue_count}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </PageState>

      {/* Detailed reports */}
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex gap-1 overflow-x-auto border-b border-gray-200 px-2" role="tablist">
          {REPORTS.map((r) => (
            <button
              key={r.id}
              role="tab"
              aria-selected={r.id === active}
              onClick={() => setActive(r.id)}
              className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold ${
                r.id === active
                  ? "border-[#27348b] text-[#27348b]"
                  : "border-transparent text-gray-500 hover:text-gray-800"
              }`}
            >
              {r.title}
            </button>
          ))}
        </div>
        <div className="p-4">
          {/* key: each report keeps its own filters and resets on switch */}
          <ReportView key={activeDef.id} def={activeDef} />
        </div>
      </div>
    </div>
  );
}

export default function LibraryReports() {
  return (
    <SessionBoundary>
      <LibraryReportsContent />
    </SessionBoundary>
  );
}
