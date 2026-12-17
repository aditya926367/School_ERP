// src/pages/admin/library/changeBookStatus.tsx
// Change the status of book copies. Data: GET /api/library/books/:id/copies,
// PATCH /books/:id/copies/:copyId/status ("issued" is set only by circulation).
import { useState } from "react";
import Pagination from "../../../components/common/Pagination";
import {
  getBook,
  getBookCopies,
  lookupBarcode,
  updateCopyStatus,
  type BookCopy,
  type CopyStatus,
  type LibraryBook,
} from "../../../../api/library/libraryApi";
import {
  PAGE_SIZES,
  errorText,
  inputStyle,
  primaryBtn,
  secondaryBtn,
  titleCase,
  useRemote,
} from "./libraryShared";
import { BookPicker, Notice, TableState, SessionBoundary } from "./libraryUi";
import DotsLoader from "../../../components/common/DotsLoader";

type ManualStatus = Exclude<CopyStatus, "issued">;

const statuses: CopyStatus[] = ["available", "issued", "damaged", "lost", "withdrawn"];
const manualStatuses: ManualStatus[] = ["available", "damaged", "lost", "withdrawn"];

const statusColor: Record<CopyStatus, string> = {
  available: "bg-green-100 text-green-700",
  issued: "bg-yellow-100 text-yellow-700",
  lost: "bg-red-100 text-red-700",
  damaged: "bg-orange-100 text-orange-700",
  withdrawn: "bg-gray-200 text-gray-700",
};

function ChangeBookStatusContent() {
  const [book, setBook] = useState<LibraryBook | null>(null);
  // Find a copy by its copy code, typed by hand or scanned (stored as the barcode).
  const [barcode, setBarcode] = useState("");
  const [foundBarcode, setFoundBarcode] = useState("");
  const [findError, setFindError] = useState("");

  async function findByBarcode() {
    const code = barcode.trim();
    if (!code) return;
    setFindError("");
    try {
      const copy = await lookupBarcode(code);
      setBook(await getBook(copy.book_id));
      setStatusFilter("All");
      setPage(1);
      setFoundBarcode(copy.barcode);
      setSuccess("");
    } catch (err) {
      setFindError(errorText(err));
    }
  }
  const [statusFilter, setStatusFilter] = useState<"All" | CopyStatus>("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [editing, setEditing] = useState<{ copy: BookCopy; status: ManualStatus } | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");

  const { data, loading, error, reload } = useRemote(
    () =>
      book
        ? getBookCopies(book.id, {
            copy_status: statusFilter === "All" ? undefined : statusFilter,
            page,
            limit: pageSize,
          })
        : Promise.resolve(null),
    [book?.id, statusFilter, page, pageSize]
  );

  const copies = data?.copies ?? [];

  async function saveStatus() {
    if (!book || !editing) return;
    if (notes.trim().length < 3) {
      setFormError("Enter a reason of at least 3 characters.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await updateCopyStatus(book.id, editing.copy.id, {
        copy_status: editing.status,
        condition_notes: notes.trim(),
      });
      setSuccess(`${editing.copy.barcode} marked ${titleCase(editing.status)}.`);
      setEditing(null);
      void reload();
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Change Book Status</h1>
        <p className="text-sm text-gray-500">
          Mark book copies as available, damaged, lost or withdrawn
        </p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full sm:w-[420px]">
            <BookPicker
              value={book}
              onChange={(next) => {
                setBook(next);
                setPage(1);
                setSuccess("");
                setFoundBarcode("");
              }}
            />
          </div>

          <div className="flex w-full gap-2 sm:w-[300px]">
            <input
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void findByBarcode();
              }}
              placeholder="Or type a copy code, e.g. BK0001-001"
              className={inputStyle}
            />
            <button type="button" onClick={() => void findByBarcode()} className={secondaryBtn}>
              Find
            </button>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "All" | CopyStatus);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#27348b]"
          >
            <option value="All">All statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {titleCase(status)}
              </option>
            ))}
          </select>
        </div>

        {findError && (
          <div className="px-4 pt-3">
            <Notice kind="error" text={findError} />
          </div>
        )}

        {success && (
          <div className="px-4 pt-3">
            <Notice kind="success" text={success} />
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-800">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Copy Code</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Current Status</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3">Change To</th>
              </tr>
            </thead>
            <tbody>
              {!book ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                    Search and select a book to see its copies
                  </td>
                </tr>
              ) : (
                <>
                  {!loading &&
                    !error &&
                    copies.map((copy) => (
                      <tr
                        key={copy.id}
                        className={`border-t border-gray-200 hover:bg-gray-50 ${
                          copy.barcode === foundBarcode ? "bg-yellow-50" : ""
                        }`}
                      >
                        <td className="px-4 py-3 font-mono text-xs text-gray-600">{copy.barcode}</td>
                        <td className="px-4 py-3 font-semibold">{book.title}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor[copy.copy_status]}`}
                          >
                            {titleCase(copy.copy_status)}
                          </span>
                        </td>
                        <td className="max-w-[240px] truncate px-4 py-3 text-xs text-gray-500">
                          {copy.condition_notes ?? "-"}
                        </td>
                        <td className="px-4 py-3">
                          {copy.copy_status === "issued" ? (
                            <span className="text-xs text-gray-500">Return it first</span>
                          ) : (
                            <select
                              value={copy.copy_status}
                              onChange={(e) => {
                                setEditing({ copy, status: e.target.value as ManualStatus });
                                setNotes("");
                                setFormError("");
                              }}
                              className="h-9 rounded-lg border border-gray-300 px-2 text-sm outline-none focus:border-[#27348b]"
                            >
                              {manualStatuses.map((status) => (
                                <option key={status} value={status}>
                                  {titleCase(status)}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                      </tr>
                    ))}
                  <TableState
                    colSpan={5}
                    loading={loading}
                    error={error}
                    empty={copies.length === 0}
                    emptyText="No book copies found"
                    onRetry={() => void reload()}
                  />
                </>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-gray-200 px-4 py-3">
          <Pagination
            currentPage={data?.pagination.page ?? page}
            totalPages={Math.max(1, data?.pagination.totalPages ?? 1)}
            totalItems={data?.pagination.total ?? 0}
            pageSize={pageSize}
            onPageChange={(nextPage: number) => setPage(nextPage)}
            onPageSizeChange={(size: number) => {
              setPageSize(size);
              setPage(1);
            }}
            pageSizes={PAGE_SIZES}
            itemLabel="book copies"
          />
        </div>
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setEditing(null)}
        >
          <div
            className="w-full max-w-[440px] space-y-4 rounded-xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-gray-900">
              Mark {editing.copy.barcode} as {titleCase(editing.status)}
            </h2>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Reason / condition notes</label>
              <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputStyle} />
            </div>
            <Notice kind="error" text={formError} />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setEditing(null)} className={secondaryBtn}>
                Cancel
              </button>
              <button type="button" onClick={() => void saveStatus()} disabled={saving} className={primaryBtn}>
                {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ChangeBookStatus() {
  return (
    <SessionBoundary>
      <ChangeBookStatusContent />
    </SessionBoundary>
  );
}
