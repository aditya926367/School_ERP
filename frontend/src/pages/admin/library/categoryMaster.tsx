// src/pages/admin/library/categoryMaster.tsx
// Book categories. Data: GET/POST /api/library/categories,
// PATCH /categories/:id (name, description), PATCH /categories/:id/status.
// Inactive categories are hidden when adding a book; books already in an
// inactive category keep it (deactivating never changes books).
import { useState } from "react";
import Pagination from "../../../components/common/Pagination";
import {
  getCategories,
  updateCategoryStatus,
  type LibraryCategory,
} from "../../../../api/library/libraryApi";
import { PAGE_SIZES, errorText, smallBtn, useDebounced, useRemote } from "./libraryShared";
import { SessionBoundary, TableState } from "./libraryUi";
import CatalogDialog from "./catalogDialog";
import DotsLoader from "../../../components/common/DotsLoader";

type Dialog = { mode: "add" } | { mode: "edit"; category: LibraryCategory };

function CategoryMasterContent() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const [statusFilter, setStatusFilter] = useState<"All" | "active" | "inactive">("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const { data, loading, error, reload } = useRemote(
    () =>
      getCategories({
        search: debouncedSearch.trim(),
        status: statusFilter === "All" ? undefined : statusFilter,
        page,
        limit: pageSize,
      }),
    [debouncedSearch, statusFilter, page, pageSize]
  );

  const categories = data?.records ?? [];
  const total = data?.pagination.total ?? 0;
  const totalPages = Math.max(1, data?.pagination.totalPages ?? 1);

  async function toggleStatus(category: LibraryCategory) {
    const next = category.status === "active" ? "inactive" : "active";
    setBusyId(category.id);
    setNotice(null);
    try {
      await updateCategoryStatus(category.id, next);
      setNotice({
        kind: "success",
        text:
          next === "active"
            ? `"${category.name}" is active again and can be chosen for new books.`
            : `"${category.name}" is inactive. It is hidden for new books; existing books keep it.`,
      });
      reload();
    } catch (err) {
      setNotice({ kind: "error", text: errorText(err) });
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Category Master</h1>
        <p className="text-sm text-gray-500">Book categories used in the library catalogue</p>
      </div>

      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          className={`rounded-lg border px-4 py-3 text-sm ${
            notice.kind === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-green-200 bg-green-50 text-green-800"
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name or description..."
              className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#27348b] sm:w-[320px]"
            />
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "All" | "active" | "inactive");
                setPage(1);
              }}
              className="h-10 rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#27348b]"
            >
              <option value="All">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <button
            onClick={() => {
              setNotice(null);
              setDialog({ mode: "add" });
            }}
            className="h-10 rounded-lg bg-[#27348b] px-4 text-sm font-semibold text-white hover:bg-[#1f2a73]"
          >
            + Add Category
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-800">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Total Books</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {!loading &&
                !error &&
                categories.map((c) => (
                  <tr key={c.id} className="border-t border-gray-200 hover:bg-gray-50">
                    <td className="px-4 py-3 font-semibold">{c.name}</td>
                    <td className="max-w-[360px] px-4 py-3 text-gray-600">{c.description || "-"}</td>
                    <td className="px-4 py-3">{c.book_count}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          c.status === "active" ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-700"
                        }`}
                      >
                        {c.status === "active" ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setNotice(null);
                            setDialog({ mode: "edit", category: c });
                          }}
                          className={smallBtn}
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => void toggleStatus(c)}
                          disabled={busyId === c.id}
                          className={smallBtn}
                        >
                          {busyId === c.id ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : c.status === "active" ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              <TableState
                colSpan={5}
                loading={loading}
                error={error}
                empty={categories.length === 0}
                emptyText="No categories found"
                onRetry={reload}
              />
            </tbody>
          </table>
        </div>

        <div className="border-t border-gray-200 px-4 py-3">
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={total}
            pageSize={pageSize}
            onPageChange={(nextPage: number) => setPage(nextPage)}
            onPageSizeChange={(size: number) => {
              setPageSize(size);
              setPage(1);
            }}
            pageSizes={PAGE_SIZES}
            itemLabel="categories"
          />
        </div>
      </div>

      {dialog && (
        <CatalogDialog
          kind="category"
          category={dialog.mode === "edit" ? dialog.category : undefined}
          onClose={() => setDialog(null)}
          onSaved={(saved) => {
            setNotice({
              kind: "success",
              text: dialog.mode === "edit" ? `Category "${saved.name}" saved.` : `Category "${saved.name}" added.`,
            });
            setDialog(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

export default function CategoryMaster() {
  return (
    <SessionBoundary>
      <CategoryMasterContent />
    </SessionBoundary>
  );
}
