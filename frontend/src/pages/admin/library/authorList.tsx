
import { useState } from "react";
import type { FormEvent } from "react";
import Pagination from "../../../components/common/Pagination";
import { createAuthor, getAuthors, updateAuthor } from "../../../../api/library/libraryApi";
import type { LibraryAuthor } from "../../../../api/library/libraryApi";
import {
  PAGE_SIZES,
  errorText,
  inputStyle,
  useDebounced,
  useRemote,
} from "./libraryShared";
import { TableState, SessionBoundary } from "./libraryUi";
import DotsLoader from "../../../components/common/DotsLoader";

const emptyForm = { name: "", country: "" };

function AuthorListContent() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const [showForm, setShowForm] = useState(false);
  // Author being edited; null when adding a new author.
  const [editing, setEditing] = useState<LibraryAuthor | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const { data, loading, error: loadError, reload } = useRemote(
    () => getAuthors({ search: debouncedSearch.trim(), page, limit: pageSize }),
    [debouncedSearch, page, pageSize]
  );

  const authors = data?.records ?? [];
  const total = data?.pagination.total ?? 0;
  const totalPages = Math.max(1, data?.pagination.totalPages ?? 1);

  function openForm() {
    setEditing(null);
    setForm(emptyForm);
    setError("");
    setShowForm(true);
  }

  function openEdit(author: LibraryAuthor) {
    setEditing(author);
    setForm({ name: author.name, country: author.country ?? "" });
    setError("");
    setShowForm(true);
  }

  function closeForm() {
    if (!saving) setShowForm(false);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (form.name.trim().length < 2) {
      setError("Author name must be at least 2 characters");
      return;
    }

    setSaving(true);
    setError("");
    try {
      if (editing) {
        // Only changed fields are sent (the backend checks duplicate names,
        // ignoring letter case). Book Master shows the new name everywhere.
        const name = form.name.trim();
        const country = form.country.trim() || null;
        const changes: { name?: string; country?: string | null } = {};
        if (name !== editing.name) changes.name = name;
        if (country !== (editing.country ?? null)) changes.country = country;
        if (Object.keys(changes).length > 0) await updateAuthor(editing.id, changes);
        setShowForm(false);
        await reload();
      } else {
        await createAuthor({
          name: form.name.trim(),
          country: form.country.trim() || null,
        });
        setShowForm(false);
        if (page === 1) await reload();
        else setPage(1);
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Author List</h1>
        <p className="text-sm text-gray-500">
          Maintain a database of authors
        </p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by author or country..."
            className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#27348b] sm:w-[320px]"
          />

          <button
            onClick={openForm}
            className="h-10 rounded-lg bg-[#27348b] px-4 text-sm font-semibold text-white hover:bg-[#1f2a73]"
          >
            + Add Author
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-800">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Author</th>
                <th className="px-4 py-3">Country</th>
                <th className="px-4 py-3">Books in Library</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>

            <tbody>
              {!loading && !loadError && authors.map((a) => (
                <tr
                  key={a.id}
                  className="border-t border-gray-200 hover:bg-gray-50"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#27348b] text-xs font-bold text-white">
                        {a.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-semibold">{a.name}</span>
                    </div>
                  </td>

                  <td className="px-4 py-3">{a.country || "-"}</td>
                  <td className="px-4 py-3">{a.book_count}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => openEdit(a)}
                      className="rounded-lg border border-gray-300 px-3 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}

              <TableState
                colSpan={4}
                loading={loading}
                error={loadError}
                empty={authors.length === 0}
                emptyText="No authors found"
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
            itemLabel="authors"
          />
        </div>
      </div>

      {showForm && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={closeForm}
        >
          <div
            className="w-full max-w-[480px] rounded-xl bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <h2 className="text-lg font-bold text-gray-900">
                {editing ? "Edit Author" : "Add Author"}
              </h2>

              <button
                onClick={closeForm}
                className="text-2xl leading-none text-gray-400 hover:text-gray-700"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">
                  Author Name
                </label>

                <input
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  placeholder="e.g. A.P.J. Abdul Kalam"
                  className={inputStyle}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">
                  Country
                </label>

                <input
                  value={form.country}
                  onChange={(e) =>
                    setForm({ ...form, country: e.target.value })
                  }
                  placeholder="Optional"
                  className={inputStyle}
                />
              </div>

              {error && (
                <p className="text-sm text-red-600">{error}</p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeForm}
                  className="h-10 rounded-lg border border-gray-300 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 rounded-lg bg-[#27348b] px-4 text-sm font-semibold text-white hover:bg-[#1f2a73] disabled:opacity-60"
                >
                  {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : "Save Author"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AuthorList() {
  return (
    <SessionBoundary>
      <AuthorListContent />
    </SessionBoundary>
  );
}
