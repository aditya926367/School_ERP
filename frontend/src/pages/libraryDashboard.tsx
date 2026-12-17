import {
  ArrowDownLeft,
  ArrowUpRight,
  Tag,
  BookMarked,
  BookOpen,
  BookPlus,
  CalendarClock,
  ChevronRight,
  CircleAlert,
  Clock3,
  LibraryBig,
  PackageCheck,
  ReceiptText,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getLibraryDashboard, type LibraryDashboard as DashboardData } from "../../api/library/libraryApi";
import { money, useRemote } from "./admin/library/libraryShared";
import { SessionBoundary } from "./admin/library/libraryUi";
import DotsLoader from "../components/common/DotsLoader";

// Library dashboard. Data: GET /api/library/dashboard (counts, overdue list,
// recent activity), all calculated by the server for the user's school.

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const activityLabel: Record<DashboardData["recent_activities"][number]["activity_type"], string> = {
  book_issued: "Issued",
  book_returned: "Returned",
  fine_payment: "Fine paid",
  book_delivery: "Books received",
  stock_verified: "Stock verified",
};

function countText(value: number | null | undefined): string | null {
  return typeof value === "number" ? value.toLocaleString() : null;
}

// -------------------- Quick Actions --------------------

const quickActions = [
  { title: "Issue Book", icon: ArrowDownLeft, path: "/issueBooks" },
  { title: "Book Master", icon: BookOpen, path: "/bookMaster" },
  { title: "Library Members", icon: Users, path: "/members" },
  { title: "Order Books", icon: BookPlus, path: "/orderBooks" },
];

// -------------------- Reusable Section Heading --------------------

function SectionHeading({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
      {action && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-blue-600 hover:underline"
        >
          {action}
          <ChevronRight size={16} />
        </button>
      )}
    </div>
  );
}

// -------------------- Library Dashboard --------------------

function LibraryDashboardContent() {
  const navigate = useNavigate();

  // Cached for quick return visits, but always re-checked in the
  // background because it includes fine balances.
  const { data, loading, refreshing, error, reload } = useRemote(
    () => getLibraryDashboard({ recent_limit: 5 }),
    [],
    { cache: "library:dashboard", freshMs: 0 },
  );

  const recentActivity = data?.recent_activities ?? [];
  const overdueBooks = data?.overdue_books ?? [];

  const summaryCards = [
    {
      label: "Total book copies",
      value: data?.inventory.total_copies ?? null,
      note: "Across all book records",
      icon: LibraryBig,
    },
    {
      label: "Currently issued",
      value: data?.circulation.currently_issued ?? null,
      note: "Books not yet returned",
      icon: BookMarked,
    },
    {
      label: "Available copies",
      value: data?.inventory.available_copies ?? null,
      note: "Copies on the shelf now",
      icon: BookOpen,
    },
    {
      label: "Overdue books",
      value: data?.overdue.overdue_books ?? null,
      note: "Active issues past their due date",
      icon: Clock3,
    },
  ];

  // Further counts from the same reply (no extra request). Values are shown
  // only from a successful reply; otherwise "—", never a made-up zero.
  const outstanding = data?.fines?.outstanding_amount;
  const finesWithBalance =
    data?.fines ? data.fines.unpaid_fines + data.fines.partially_paid_fines : null;
  const detailCards: { label: string; value: string | null; note: string; icon: typeof LibraryBig }[] = [
    {
      label: "Outstanding fines",
      value: outstanding === undefined || outstanding === null ? null : money(outstanding),
      note:
        finesWithBalance === null
          ? "Unpaid fine balance"
          : `${finesWithBalance.toLocaleString()} ${finesWithBalance === 1 ? "fine" : "fines"} with a balance`,
      icon: ReceiptText,
    },
    {
      label: "Book titles",
      value: countText(data?.inventory.total_books),
      note: "Titles in the catalogue",
      icon: BookOpen,
    },
    {
      label: "Library members",
      value: countText(data?.membership?.total_members),
      note:
        data?.membership?.active_members === undefined
          ? "Students and teachers"
          : `${data.membership.active_members.toLocaleString()} active`,
      icon: Users,
    },
    {
      label: "Pending purchase orders",
      value: countText(data?.procurement?.pending_orders),
      note: "Ordered, not fully received",
      icon: PackageCheck,
    },
    {
      label: "Damaged copies",
      value: countText(data?.inventory.damaged_copies),
      note: "Marked damaged",
      icon: CircleAlert,
    },
    {
      label: "Lost copies",
      value: countText(data?.inventory.lost_copies),
      note: "Marked lost",
      icon: CircleAlert,
    },
    {
      label: "Withdrawn copies",
      value: countText(data?.inventory.withdrawn_copies),
      note: "Removed from circulation",
      icon: Tag,
    },
  ];

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Library Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500">
          Overview of library inventory and daily circulation.
          {refreshing && <span className="ml-2 text-xs text-gray-400"><DotsLoader size="sm" label="Updating…" /></span>}
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}{" "}
          <button onClick={() => void reload()} className="ml-2 font-semibold text-[#27348b] underline">
            Retry
          </button>
        </div>
      )}

      {loading && !data && <DotsLoader block label="Loading library dashboard" />}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-500">
                    {card.label}
                  </p>
                  <p className="mt-2 text-2xl font-bold text-gray-900">
                    {loading ? <DotsLoader size="sm" decorative /> : card.value === null ? "—" : card.value.toLocaleString()}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">{card.note}</p>
                </div>
                <div className="shrink-0 rounded-lg bg-blue-50 p-3">
                  <Icon className="h-6 w-6 text-blue-600" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* More library figures (same reply as the cards above) */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {detailCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-500">
                    {card.label}
                  </p>
                  <p className="mt-2 text-2xl font-bold text-gray-900">
                    {loading ? <DotsLoader size="sm" decorative /> : card.value ?? "—"}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">{card.note}</p>
                </div>
                <div className="shrink-0 rounded-lg bg-blue-50 p-3">
                  <Icon className="h-6 w-6 text-blue-600" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">Quick Actions</h2>
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.title}
                type="button"
                onClick={() => navigate(action.path)}
                className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left transition-colors hover:bg-gray-50"
              >
                <Icon className="h-5 w-5 shrink-0 text-blue-600" />
                <span className="text-sm font-medium text-gray-700">
                  {action.title}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Activity and Overdue Books */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Recent Issue / Return Activity */}
        <section className="min-w-0 rounded-xl border border-gray-200 bg-white shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Recent Issue / Return Activity
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Latest transactions recorded in the library.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/issueBooks")}
              className="hidden items-center gap-1 text-sm font-semibold text-blue-600 hover:underline sm:inline-flex"
            >
              View all
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-xs font-semibold uppercase text-gray-500">
                    Details
                  </th>
                  <th className="px-6 py-3 text-xs font-semibold uppercase text-gray-500">
                    Book
                  </th>
                  <th className="px-6 py-3 text-xs font-semibold uppercase text-gray-500">
                    Activity
                  </th>
                  <th className="px-6 py-3 text-xs font-semibold uppercase text-gray-500">
                    Issue date
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {recentActivity.map((row) => (
                  <tr key={`${row.activity_type}-${row.reference_id}`} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <p className="text-sm font-medium text-gray-900">
                        {row.description}
                      </p>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {row.title}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                          row.activity_type === "book_returned"
                            ? "bg-emerald-50 text-emerald-700"
                            : row.activity_type === "book_issued"
                              ? "bg-blue-50 text-blue-700"
                              : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {row.activity_type === "book_returned" ? (
                          <ArrowDownLeft className="mr-1" size={13} />
                        ) : (
                          <ArrowUpRight className="mr-1" size={13} />
                        )}
                        {activityLabel[row.activity_type] ?? row.activity_type}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">
                      {formatDate(row.activity_date)}
                    </td>
                  </tr>
                ))}
                {data && recentActivity.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-6 py-8 text-center text-sm text-gray-500"
                    >
                      No issue or return activity yet. Transactions will appear here
                      after a book is issued.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-gray-200 px-6 py-3 sm:hidden">
            <button
              type="button"
              onClick={() => navigate("/issueBooks")}
              className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:underline"
            >
              View all transactions
              <ChevronRight size={16} />
            </button>
          </div>
        </section>

        {/* Overdue Books */}
        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <SectionHeading
            title="Overdue Books"
            action="View all"
            onAction={() => navigate("/issueBooks")}
          />
          <div className="divide-y divide-gray-200">
            {overdueBooks.map((row) => (
              <div
                key={row.issue_id}
                className="flex gap-3 py-4 first:pt-1 last:pb-1"
              >
                <div className="h-fit shrink-0 rounded-lg bg-blue-50 p-2">
                  <CircleAlert className="h-5 w-5 text-blue-600" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-medium text-gray-900">
                      {row.member_name}
                    </p>
                    <span className="text-xs font-semibold text-red-600">
                      {row.overdue_days} {row.overdue_days === 1 ? "day" : "days"} overdue
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-gray-600">
                    {row.book_title}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    {row.member_code} · Due {formatDate(row.due_date)}
                  </p>
                </div>
              </div>
            ))}
            {data && overdueBooks.length === 0 && (
              <p className="py-8 text-center text-sm text-gray-500">
                No overdue books. All active issues are within their due dates.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => navigate("/fines")}
            className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 text-sm font-semibold text-white"
          >
            <ReceiptText size={17} />
            Manage Fines
          </button>
        </section>
      </div>

      {/* Library Tools */}
      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <SectionHeading title="Library Tools" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <button
            type="button"
            onClick={() => navigate("/stockVerification")}
            className="flex items-center gap-3 rounded-lg border border-gray-200 p-3 text-left transition-colors hover:bg-gray-50"
          >
            <PackageCheck className="h-5 w-5 shrink-0 text-blue-600" />
            <span className="text-sm font-medium text-gray-700">
              Stock Verification
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/barcodeGenerator")}
            className="flex items-center gap-3 rounded-lg border border-gray-200 p-3 text-left transition-colors hover:bg-gray-50"
          >
            <Tag className="h-5 w-5 shrink-0 text-blue-600" />
            <span className="text-sm font-medium text-gray-700">
              Book Labels
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/librarySetup")}
            className="flex items-center gap-3 rounded-lg border border-gray-200 p-3 text-left transition-colors hover:bg-gray-50"
          >
            <CalendarClock className="h-5 w-5 shrink-0 text-blue-600" />
            <span className="text-sm font-medium text-gray-700">
              Library Setup
            </span>
          </button>
          {/* <button
            type="button"
            onClick={() => navigate("/acquireBook")}
            className="flex items-center gap-3 rounded-lg border border-gray-200 p-3 text-left transition-colors hover:bg-gray-50"
          >
            <ShoppingCart className="h-5 w-5 shrink-0 text-blue-600" />
            <span className="text-sm font-medium text-gray-700">
              Purchase / Add Stock
            </span>
          </button> */}
        </div>
      </section>
    </div>
  );
}

export default function LibraryDashboard() {
  return (
    <SessionBoundary>
      <LibraryDashboardContent />
    </SessionBoundary>
  );
}
