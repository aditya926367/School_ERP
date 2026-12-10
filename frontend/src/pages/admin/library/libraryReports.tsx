// src/pages/admin/library/libraryReports.tsx
// Library overview reports. Data: /api/library/reports/inventory,
// /reports/category-wise, /reports/circulation, /reports/overdue, /fines.
import { useState } from "react";
import Pagination from "../../../components/common/Pagination";
import {
  getCategoryReport,
  getCirculationReport,
  getFines,
  getInventoryReport,
  getOverdueReport,
} from "../../../../api/libraryApi";
import {
  PAGE_SIZES,
  downloadCsv,
  money,
  shortDate,
  useRemote,
} from "./libraryShared";
import { PageState, TableState, SessionBoundary } from "./libraryUi";

function LibraryReportsContent() {
  const overview = useRemote(
    () =>
      Promise.all([
        getInventoryReport({ limit: 1 }),
        getCirculationReport(),
        getFines({ limit: 1 }),
        getCategoryReport(),
      ]),
    []
  );

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const overdue = useRemote(() => getOverdueReport({ page, limit: pageSize }), [page, pageSize]);

  const [inventory, circulation, fines, categoryRows] = overview.data ?? [];
  const mostIssued = circulation?.most_borrowed_books ?? [];
  const categories = categoryRows ?? [];
  const overdueRows = overdue.data?.records ?? [];

  const summary = [
    {
      label: "Total Book Copies",
      value: (inventory?.summary.total_copies ?? 0).toLocaleString("en-IN"),
      color: "text-[#27348b]",
    },
    {
      label: "Currently Issued",
      value: (circulation?.current.currently_issued ?? 0).toLocaleString("en-IN"),
      color: "text-yellow-600",
    },
    {
      label: "Overdue",
      value: (circulation?.current.currently_overdue ?? 0).toLocaleString("en-IN"),
      color: "text-red-600",
    },
    {
      label: "Pending Fines",
      value: money(fines?.summary.total_outstanding ?? 0),
      color: "text-red-600",
    },
  ];

  function exportCsv() {
    downloadCsv("most-issued-books.csv", [
      ["Title", "Times issued"],
      ...mostIssued.map((b) => [b.title, b.issue_count]),
    ]);
  }

  const maxCategory = Math.max(1, ...categories.map((c) => c.total_books));

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Library Reports</h1>
          <p className="text-sm text-gray-500">Overview of books, issues and fines</p>
        </div>
        <button
          onClick={exportCsv}
          disabled={mostIssued.length === 0}
          className="h-10 rounded-lg border border-[#27348b] bg-[#27348b] px-4 text-sm font-semibold text-white hover:bg-[#1f2a73] disabled:opacity-60"
        >
          Export CSV
        </button>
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

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <h2 className="border-b border-gray-200 p-4 text-base font-semibold text-gray-900">Overdue Books</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-800">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Book</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Days Late</th>
                <th className="px-4 py-3">Fine (estimated)</th>
              </tr>
            </thead>
            <tbody>
              {!overdue.loading &&
                !overdue.error &&
                overdueRows.map((item) => (
                  <tr key={item.issue_id} className="border-t border-gray-200 hover:bg-gray-50">
                    <td className="px-4 py-3 font-semibold">
                      {item.member_name} ({item.member_code})
                    </td>
                    <td className="px-4 py-3">{item.book_title}</td>
                    <td className="px-4 py-3">{shortDate(item.due_date)}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-700">
                        {item.overdue_days} days
                      </span>
                    </td>
                    <td className="px-4 py-3">{money(item.estimated_fine)}</td>
                  </tr>
                ))}
              <TableState
                colSpan={5}
                loading={overdue.loading}
                error={overdue.error}
                empty={overdueRows.length === 0}
                emptyText="No overdue books found."
                onRetry={() => void overdue.reload()}
              />
            </tbody>
          </table>
        </div>
        <div className="border-t border-gray-200 px-5 py-3">
          <Pagination
            currentPage={overdue.data?.pagination.page ?? page}
            totalPages={Math.max(1, overdue.data?.pagination.totalPages ?? 1)}
            totalItems={overdue.data?.pagination.total ?? 0}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size: number) => {
              setPageSize(size);
              setPage(1);
            }}
            pageSizes={PAGE_SIZES}
            itemLabel="overdue books"
          />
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
