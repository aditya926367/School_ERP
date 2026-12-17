// Shared components for the Library pages: table / page states and a book search box.
import { Fragment, useState } from "react";
import type { ReactNode } from "react";
import { getBooks, type LibraryBook } from "../../../../api/library/libraryApi";
import { inputStyle, useDebounced, useRemote, useSessionScope } from "./libraryShared";
import DotsLoader from "../../../components/common/DotsLoader";

// One table row showing loading, an error with Retry, or the empty message.
export function TableState({
  colSpan,
  loading,
  error,
  empty,
  emptyText,
  onRetry,
}: {
  colSpan: number;
  loading: boolean;
  error: string;
  empty: boolean;
  emptyText: string;
  onRetry: () => void;
}) {
  if (!loading && !error && !empty) return null;
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-8 text-center text-sm text-gray-500">
        {loading ? (
          <DotsLoader block label="Loading..." />
        ) : error ? (
          <span className="text-red-600">
            {error}{" "}
            <button onClick={onRetry} className="ml-2 font-semibold text-[#27348b] underline">
              Retry
            </button>
          </span>
        ) : (
          emptyText
        )}
      </td>
    </tr>
  );
}

// Page-level block for pages without a table.
export function PageState({
  loading,
  error,
  onRetry,
  children,
}: {
  loading: boolean;
  error: string;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (loading) return <div className="p-6 text-sm text-gray-500"><DotsLoader block size="lg" label="Loading..." /></div>;
  if (error)
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {error}{" "}
        <button onClick={onRetry} className="ml-2 font-semibold text-[#27348b] underline">
          Retry
        </button>
      </div>
    );
  return <>{children}</>;
}

export function Notice({ kind, text }: { kind: "error" | "success"; text: string }) {
  if (!text) return null;
  return (
    <p className={`text-sm ${kind === "error" ? "text-red-600" : "text-green-700"}`}>{text}</p>
  );
}

// Search box that finds books by title, author, ISBN or book code.
export function BookPicker({
  value,
  onChange,
}: {
  value: LibraryBook | null;
  onChange: (book: LibraryBook | null) => void;
}) {
  const [text, setText] = useState("");
  const query = useDebounced(text.trim());
  const [open, setOpen] = useState(false);
  const { data, loading, error } = useRemote(
    () =>
      query.length < 2
        ? Promise.resolve({ books: [] as LibraryBook[] })
        : getBooks({ search: query, limit: 10 }),
    [query]
  );

  if (value) {
    return (
      <div className="flex h-10 items-center justify-between rounded-lg border border-gray-300 bg-gray-50 px-3 text-sm">
        <span className="truncate">
          {value.accession_code} - {value.title}
        </span>
        <button
          type="button"
          onClick={() => {
            onChange(null);
            setText("");
          }}
          className="ml-2 text-xs font-semibold text-[#27348b] underline"
        >
          Change
        </button>
      </div>
    );
  }

  const results = data?.books ?? [];
  return (
    <div className="relative">
      <input
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="Type title, author or book code..."
        className={inputStyle}
      />
      {open && query.length >= 2 && (
        <div className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-gray-200 bg-white shadow-lg">
          {loading ? (
            <p className="px-3 py-2 text-sm text-gray-500"><DotsLoader size="sm" label="Searching..." /></p>
          ) : error ? (
            <p className="px-3 py-2 text-sm text-red-600">{error}</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-2 text-sm text-gray-500">No books found</p>
          ) : (
            results.map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => {
                  onChange(book);
                  setOpen(false);
                }}
                className="block w-full px-3 py-2 text-left text-sm hover:bg-gray-50"
              >
                <span className="font-semibold">{book.title}</span>
                <span className="ml-2 text-xs text-gray-500">
                  {book.accession_code} · {book.total_copies} copies
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// Wraps a library page. When the signed-in user or school changes in this
// tab or another, everything inside is thrown away and rebuilt (key = scope),
// so no record, search result or form from the old session stays on screen.
// When signed out, nothing protected is rendered.
export function SessionBoundary({ children }: { children: ReactNode }) {
  const scope = useSessionScope();
  if (!scope) {
    return (
      <div role="status" className="p-6 text-sm text-gray-600">
        Your session has ended. Please sign in again.
      </div>
    );
  }
  return <Fragment key={scope}>{children}</Fragment>;
}
