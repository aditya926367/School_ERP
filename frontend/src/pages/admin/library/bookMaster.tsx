// src/pages/admin/library/bookMaster.tsx
// Library catalogue. Data: GET/POST /api/library/books, POST /books/:id/copies/bulk.
// Authors and categories can be added from the Add Book form (+ buttons).
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { BookOpen, LibraryBig, Plus, X } from "lucide-react";

import {
  addBookCopies,
  createBook,
  getAll,
  getAuthors,
  getBooks,
  getCategories,
  type LibraryAuthor,
  type LibraryBook,
  type LibraryCategory,
} from "../../../../api/libraryApi";

import DataTable from "../../../components/common/DataTable";
import FilterSelect from "../../../components/common/FilterSelect";
import PageHeader from "../../../components/common/PageHeader";
import Pagination from "../../../components/common/Pagination";
import SearchBar from "../../../components/common/SearchBar";
import StatusBadge from "../../../components/common/StatusBadge";
import SummaryCard from "../../../components/common/SummaryCard";
import {
  PAGE_SIZES,
  errorText,
  inputStyle,
  isUncertain,
  primaryBtn,
  secondaryBtn,
  smallBtn,
  useDebounced,
  useRemote,
} from "./libraryShared";
import { SessionBoundary } from "./libraryUi";
import CatalogDialog from "./catalogDialog";

const emptyForm = {
  title: "",
  accession_code: "",
  isbn: "",
  author_id: "",
  category_id: "",
  shelf_location: "",
  copies: "1",
};

function Modal({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[520px] rounded-xl bg-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">{title}</h2>
            <p className="mt-1 text-sm text-gray-500">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// The list with `record` added (sorted by name) when it is not in it yet.
function withRecord<T extends { id: string; name: string }>(list: T[], record: T | null): T[] {
  if (!record || list.some((item) => item.id === record.id)) return list;
  return [...list, record].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}

function BookMasterContent() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [availabilityFilter, setAvailabilityFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Dropdown lists (all pages; an error is shown with Retry, never a short list).
  // One category list: Add Book offers only active ones, while the search
  // filter offers every category so books in an inactive one can be found.
  const categoriesReq = useRemote(() => getAll(getCategories), []);
  const authorsReq = useRemote(() => getAll(getAuthors), []);

  // Record just created from the Add Book form. It is added to its list at
  // once, so the new selection shows correctly even before the list reloads.
  const [addedAuthor, setAddedAuthor] = useState<LibraryAuthor | null>(null);
  const [addedCategory, setAddedCategory] = useState<LibraryCategory | null>(null);

  const allCategories = withRecord(categoriesReq.data ?? [], addedCategory);
  const categories: LibraryCategory[] = allCategories.filter((c) => c.status === "active");
  const authors: LibraryAuthor[] = withRecord(authorsReq.data ?? [], addedAuthor);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [formNotice, setFormNotice] = useState("");
  const [saving, setSaving] = useState(false);
  // Quick add dialog opened from the Add Book form; the form stays open.
  const [quickAdd, setQuickAdd] = useState<"author" | "category" | null>(null);

  const [copyBook, setCopyBook] = useState<LibraryBook | null>(null);
  const [copyQty, setCopyQty] = useState("1");
  const [copyError, setCopyError] = useState("");

  const { data, loading, error, reload } = useRemote(
    () =>
      getBooks({
        search: debouncedSearch.trim(),
        category_id: categoryFilter === "All" ? undefined : categoryFilter,
        availability: availabilityFilter === "All" ? undefined : availabilityFilter,
        page,
        limit: pageSize,
      }),
    [debouncedSearch, categoryFilter, availabilityFilter, page, pageSize]
  );


  const books = data?.books ?? [];
  const summary = data?.summary;
  const pagination = data?.pagination;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const copies = Number(form.copies || 0);

    if (form.title.trim().length < 2 || !form.accession_code.trim()) {
      setFormError("Title (at least 2 letters) and accession code are required.");
      return;
    }
    if (!Number.isInteger(copies) || copies < 0 || copies > 100) {
      setFormError("Copies must be a whole number from 0 to 100.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      // Book and copies are saved in one transaction: either both or neither.
      await createBook({
        title: form.title.trim(),
        accession_code: form.accession_code.trim(),
        isbn: form.isbn.trim() || null,
        category_id: form.category_id || null,
        shelf_location: form.shelf_location.trim() || null,
        author_ids: form.author_id ? [form.author_id] : [],
        copies,
      });
      setForm(emptyForm);
      setShowForm(false);
      setPage(1);
      void reload();
    } catch (err) {
      setFormError(
        isUncertain(err)
          ? `We could not confirm whether the book was saved (${errorText(err)}). ` +
              "Search for this accession number before trying again; saving it twice is refused, so no duplicate book can be created."
          : errorText(err)
      );
      if (isUncertain(err)) void reload();
    } finally {
      setSaving(false);
    }
  }

  async function handleAddCopies(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!copyBook) return;
    const quantity = Number(copyQty);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      setCopyError("Enter a whole number from 1 to 100.");
      return;
    }
    setSaving(true);
    setCopyError("");
    try {
      await addBookCopies(copyBook.id, { quantity });
      setCopyBook(null);
      void reload();
    } catch (err) {
      if (isUncertain(err)) {
        // The copies may have been added; do not invite a blind retry.
        setCopyError(
          `We could not confirm whether the copies were added (${errorText(err)}). ` +
            "The list has been refreshed: check the copy count before adding again."
        );
        void reload();
      } else {
        setCopyError(errorText(err));
      }
    } finally {
      setSaving(false);
    }
  }

  const columns = [
    {
      key: "accession",
      header: "Accession No.",
      render: (book: LibraryBook) => (
        <span className="font-medium text-gray-500">{book.accession_code}</span>
      ),
    },
    {
      key: "title",
      header: "Book",
      render: (book: LibraryBook) => (
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
            <BookOpen size={18} />
          </span>
          <div>
            <p className="font-semibold text-gray-900">{book.title}</p>
            <p className="mt-0.5 text-xs text-gray-500">
              {book.authors.map((a) => a.name).join(", ") || "-"}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (book: LibraryBook) => book.category_name ?? "-",
    },
    {
      key: "copies",
      header: "Total Copies",
      render: (book: LibraryBook) => book.total_copies,
    },
    {
      key: "available",
      header: "Available",
      render: (book: LibraryBook) => (
        <span
          className={
            book.available_copies > 0
              ? "font-semibold text-green-700"
              : "font-semibold text-red-600"
          }
        >
          {book.available_copies}
        </span>
      ),
    },
    {
      key: "status",
      header: "Availability",
      render: (book: LibraryBook) => (
        <StatusBadge
          status={book.available_copies > 0 ? "Available" : "Not available"}
          className={
            book.available_copies > 0 ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
          }
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (book: LibraryBook) => (
        <button
          type="button"
          className={smallBtn}
          disabled={book.status !== "active"}
          onClick={() => {
            setCopyBook(book);
            setCopyQty("1");
            setCopyError("");
          }}
        >
          Add Copies
        </button>
      ),
    },
  ];

  const emptyState = loading ? (
    "Loading books..."
  ) : error ? (
    <span className="text-red-600">
      {error}{" "}
      <button onClick={() => void reload()} className="ml-2 font-semibold text-[#27348b] underline">
        Retry
      </button>
    </span>
  ) : (
    "No books match your search or filters."
  );

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageHeader
        title="Library Books"
        description="Maintain the library catalogue and track available copies."
        actions={
          <button
            type="button"
            onClick={() => {
              setForm(emptyForm);
              setFormError("");
              setFormNotice("");
              setQuickAdd(null);
              setShowForm(true);
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#27348b] px-4 text-sm font-semibold text-white hover:bg-[#1f2a73]"
          >
            <Plus size={17} />
            Add Book
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard
          label="Book Titles"
          value={summary?.total ?? (loading ? "..." : "—")}
          icon={<LibraryBig size={21} />}
          iconClassName="text-indigo-700"
          iconBackgroundClassName="bg-indigo-50"
        />
        <SummaryCard
          label="Total Copies"
          value={summary?.total_copies ?? (loading ? "..." : "—")}
          icon={<BookOpen size={21} />}
          iconClassName="text-blue-700"
          iconBackgroundClassName="bg-blue-50"
        />
        <SummaryCard
          label="Available Copies"
          value={summary?.available_copies ?? (loading ? "..." : "—")}
          icon={<BookOpen size={21} />}
          iconClassName="text-green-700"
          iconBackgroundClassName="bg-green-50"
        />
      </div>

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <SearchBar
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              placeholder="Search by title, author, ISBN or accession no..."
            />
          </div>
          <div className="w-full sm:w-48">
            <FilterSelect
              value={categoryFilter}
              onChange={(value) => {
                setCategoryFilter(value);
                setPage(1);
              }}
              options={allCategories.map((c) => ({
                label: c.status === "active" ? c.name : `${c.name} (inactive)`,
                value: c.id,
              }))}
              placeholder="All categories"
            />
          </div>
          <div className="w-full sm:w-44">
            <FilterSelect
              value={availabilityFilter}
              onChange={(value) => {
                setAvailabilityFilter(value);
                setPage(1);
              }}
              options={[
                { label: "Available", value: "available" },
                { label: "Not available", value: "unavailable" },
              ]}
              placeholder="All availability"
            />
          </div>
        </div>

        {(categoriesReq.error || authorsReq.error) && (
          <p className="border-b border-gray-200 px-4 py-2 text-sm text-red-600">
            Could not load {categoriesReq.error ? "categories" : "authors"}: {categoriesReq.error || authorsReq.error}{" "}
            <button
              type="button"
              onClick={() => {
                if (categoriesReq.error) categoriesReq.reload();
                if (authorsReq.error) authorsReq.reload();
              }}
              className="ml-1 font-semibold text-[#27348b] underline"
            >
              Retry
            </button>
          </p>
        )}

        <DataTable<LibraryBook>
          data={loading || error ? [] : books}
          columns={columns}
          rowKey={(book) => book.id}
          tableClassName="min-w-[950px] text-sm text-gray-800"
          emptyState={emptyState}
        />

        <div className="border-t border-gray-200 px-5 py-3">
          <Pagination
            currentPage={pagination?.page ?? page}
            totalPages={Math.max(1, pagination?.totalPages ?? 1)}
            totalItems={pagination?.total ?? 0}
            pageSize={pageSize}
            onPageChange={(nextPage) => setPage(nextPage)}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            pageSizes={PAGE_SIZES}
            itemLabel="books"
          />
        </div>
      </section>

      {showForm && (
        <Modal title="Add Book" subtitle="Enter the book details below." onClose={() => setShowForm(false)}>
          <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Title</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Wings of Fire"
                className={inputStyle}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Accession No.</label>
                <input
                  value={form.accession_code}
                  onChange={(e) => setForm({ ...form, accession_code: e.target.value })}
                  className={inputStyle}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">ISBN</label>
                <input
                  value={form.isbn}
                  onChange={(e) => setForm({ ...form, isbn: e.target.value })}
                  className={inputStyle}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Author</label>
                <div className="flex gap-2">
                  <select
                    value={form.author_id}
                    onChange={(e) => setForm({ ...form, author_id: e.target.value })}
                    className={inputStyle}
                  >
                    <option value="">Select author</option>
                    {authors.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setQuickAdd("author")}
                    title="Add a new author"
                    aria-label="Add a new author"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#27348b] text-[#27348b] hover:bg-[#27348b] hover:text-white"
                  >
                    <Plus size={18} />
                  </button>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Category</label>
                <div className="flex gap-2">
                  <select
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                    className={inputStyle}
                  >
                    <option value="">Select category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setQuickAdd("category")}
                    title="Add a new category"
                    aria-label="Add a new category"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#27348b] text-[#27348b] hover:bg-[#27348b] hover:text-white"
                  >
                    <Plus size={18} />
                  </button>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Shelf Location</label>
                <input
                  value={form.shelf_location}
                  onChange={(e) => setForm({ ...form, shelf_location: e.target.value })}
                  className={inputStyle}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Copies</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={form.copies}
                  onChange={(e) => setForm({ ...form, copies: e.target.value })}
                  className={inputStyle}
                />
              </div>
            </div>

            {(categoriesReq.loading || authorsReq.loading) && (
              <p className="text-xs text-gray-500">Loading authors and categories...</p>
            )}
            {(categoriesReq.error || authorsReq.error) && (
              <p className="text-sm text-red-600">
                Authors or categories could not be loaded.{" "}
                <button
                  type="button"
                  onClick={() => {
                    categoriesReq.reload();
                    authorsReq.reload();
                  }}
                  className="font-semibold text-[#27348b] underline"
                >
                  Retry
                </button>
              </p>
            )}
            {formNotice && (
              <p role="status" className="text-sm text-green-700">
                {formNotice}
              </p>
            )}
            {formError && (
              <p role="alert" className="text-sm text-red-600">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setShowForm(false)} className={secondaryBtn}>
                Cancel
              </button>
              <button type="submit" disabled={saving} className={primaryBtn}>
                {saving ? "Saving..." : "Save Book"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showForm && quickAdd === "author" && (
        <CatalogDialog
          kind="author"
          onClose={() => setQuickAdd(null)}
          onSaved={(author) => {
            // Keep every value already typed; only select the new author.
            setAddedAuthor(author);
            setForm((prev) => ({ ...prev, author_id: author.id }));
            setFormNotice(`Author "${author.name}" added and selected.`);
            setQuickAdd(null);
            authorsReq.reload();
          }}
        />
      )}

      {showForm && quickAdd === "category" && (
        <CatalogDialog
          kind="category"
          onClose={() => setQuickAdd(null)}
          onSaved={(category) => {
            setAddedCategory(category);
            setForm((prev) => ({ ...prev, category_id: category.id }));
            setFormNotice(`Category "${category.name}" added and selected.`);
            setQuickAdd(null);
            categoriesReq.reload();
          }}
        />
      )}

      {copyBook && (
        <Modal
          title="Add Copies"
          subtitle={`${copyBook.title} (${copyBook.accession_code})`}
          onClose={() => setCopyBook(null)}
        >
          <form onSubmit={handleAddCopies} className="space-y-4 px-5 py-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Number of copies</label>
              <input
                type="number"
                min={1}
                max={100}
                step={1}
                value={copyQty}
                onChange={(e) => setCopyQty(e.target.value)}
                className={inputStyle}
              />
              <p className="mt-1 text-xs text-gray-500">Barcodes are generated automatically.</p>
            </div>
            {copyError && (
              <p role="alert" className="text-sm text-red-600">
                {copyError}
              </p>
            )}
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setCopyBook(null)} className={secondaryBtn}>
                Cancel
              </button>
              <button type="submit" disabled={saving} className={primaryBtn}>
                {saving ? "Saving..." : "Add Copies"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default function BookMaster() {
  return (
    <SessionBoundary>
      <BookMasterContent />
    </SessionBoundary>
  );
}
