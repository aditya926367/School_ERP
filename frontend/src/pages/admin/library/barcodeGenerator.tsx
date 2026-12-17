// src/pages/admin/library/barcodeGenerator.tsx
// Book Labels: prints human-readable labels for a book's existing copies.
// Data: GET /api/library/books/:id/copies (read only, 100 per batch).
// Printing or reprinting never creates or changes copies or codes: copy
// codes (e.g. BK0001-001) are created by the backend when copies are added.
// Each label shows the school name, book title and copy code. Any stored
// code prints as text, legacy values (e.g. BC-...) included.
import { useRef, useState } from "react";
import { getBookCopies, type BookCopy, type LibraryBook } from "../../../../api/library/libraryApi";
import { titleCase, useRemote, useSchoolName } from "./libraryShared";
import { BookPicker, SessionBoundary } from "./libraryUi";
import DotsLoader from "../../../components/common/DotsLoader";

const BATCH_SIZE = 100;

const inputStyle =
  "h-10 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#27348b]";

function BookLabelsContent() {
  const schoolName = useSchoolName();
  const [book, setBook] = useState<LibraryBook | null>(null);
  const [batch, setBatch] = useState(1);
  // Selected copies of the current book (kept across batches).
  const [selected, setSelected] = useState<Map<string, BookCopy>>(new Map());

  const printRef = useRef<HTMLDivElement>(null);

  const { data, loading, error, reload } = useRemote(
    () => (book ? getBookCopies(book.id, { page: batch, limit: BATCH_SIZE }) : Promise.resolve(null)),
    [book?.id, batch]
  );

  const copies = loading || error ? [] : data?.copies ?? [];
  const totalCopies = data?.pagination.total ?? 0;
  const batches = Math.max(1, data?.pagination.totalPages ?? 1);
  const allInBatchSelected = copies.length > 0 && copies.every((c) => selected.has(c.id));
  const labels = [...selected.values()].sort((a, b) => a.barcode.localeCompare(b.barcode, undefined, { numeric: true }));

  function chooseBook(next: LibraryBook | null) {
    setBook(next);
    setBatch(1);
    setSelected(new Map());
  }

  function toggle(copy: BookCopy) {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(copy.id)) next.delete(copy.id);
      else next.set(copy.id, copy);
      return next;
    });
  }

  function toggleAll() {
    setSelected((prev) => {
      const next = new Map(prev);
      if (allInBatchSelected) copies.forEach((c) => next.delete(c.id));
      else copies.forEach((c) => next.set(c.id, c));
      return next;
    });
  }

  function handlePrint() {
    if (!printRef.current || labels.length === 0) return;
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) return;
    win.document.write(`<!DOCTYPE html>
      <html>
        <head>
          <title>Book Labels</title>
          <style>
            body { font-family: sans-serif; margin: 12px; }
            .labels { display: flex; flex-wrap: wrap; gap: 8px; }
            .label { break-inside: avoid; page-break-inside: avoid; }
          </style>
        </head>
        <body><div class="labels">${printRef.current.innerHTML}</div></body>
      </html>`);
    win.document.close();
    win.focus();
    win.print();
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Book Labels</h1>
        <p className="text-sm text-gray-500">
          Print or reprint labels with the copy code for existing copies. Printing does not change any records.
        </p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">Book</label>
            <BookPicker value={book} onChange={chooseBook} />
          </div>
          {book && batches > 1 ? (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">Copies shown</label>
              <select value={batch} onChange={(e) => setBatch(Number(e.target.value))} className={inputStyle}>
                {Array.from({ length: batches }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {i * BATCH_SIZE + 1}–{Math.min((i + 1) * BATCH_SIZE, totalCopies)} of {totalCopies}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div />
          )}
        </div>

        {book && (
          <div className="mt-4">
            {loading ? (
              <p className="text-sm text-gray-500"><DotsLoader size="sm" label="Loading copies..." /></p>
            ) : error ? (
              <p className="text-sm text-red-600">
                {error}{" "}
                <button onClick={() => void reload()} className="ml-1 font-semibold text-[#27348b] underline">
                  Retry
                </button>
              </p>
            ) : totalCopies === 0 ? (
              <p className="text-sm text-gray-500">This book has no copies yet. Add copies in Book Master first.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full text-left text-sm text-gray-800">
                  <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                    <tr>
                      <th className="w-10 px-4 py-2">
                        <input
                          type="checkbox"
                          checked={allInBatchSelected}
                          onChange={toggleAll}
                          aria-label="Select all copies shown"
                        />
                      </th>
                      <th className="px-4 py-2">Copy Code</th>
                      <th className="px-4 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {copies.map((copy) => (
                      <tr key={copy.id} className="border-t border-gray-200 hover:bg-gray-50">
                        <td className="px-4 py-2">
                          <input
                            type="checkbox"
                            checked={selected.has(copy.id)}
                            onChange={() => toggle(copy)}
                            aria-label={`Select ${copy.barcode}`}
                          />
                        </td>
                        <td className="px-4 py-2 font-mono text-xs">{copy.barcode}</td>
                        <td className="px-4 py-2">{titleCase(copy.copy_status)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            onClick={handlePrint}
            disabled={labels.length === 0}
            className="h-10 rounded-lg bg-[#27348b] px-4 text-sm font-semibold text-white hover:bg-[#1f2a73] disabled:cursor-not-allowed disabled:bg-gray-300"
          >
            Print {labels.length > 0 ? `${labels.length} ` : ""}
            {labels.length === 1 ? "label" : "labels"}
          </button>
          {labels.length > 0 && (
            <button
              onClick={() => setSelected(new Map())}
              className="h-10 rounded-lg border border-gray-300 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Clear selection
            </button>
          )}
          {book && totalCopies > 0 && labels.length === 0 && (
            <span className="text-sm text-gray-500">Select the copies to print.</span>
          )}
        </div>
      </div>

      {labels.length > 0 && book && (
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-base font-semibold text-gray-900">
            Print preview ({labels.length} {labels.length === 1 ? "label" : "labels"})
          </h2>
          <div ref={printRef} className="flex flex-wrap gap-2">
            {labels.map((copy) => (
              <div
                key={copy.id}
                className="label"
                style={{
                  border: "1px solid #94a3b8",
                  borderRadius: 4,
                  padding: "6px 8px",
                  width: 240,
                  textAlign: "center",
                  background: "#fff",
                  color: "#000",
                  fontFamily: "sans-serif",
                }}
              >
                {schoolName && (
                  <div style={{ fontSize: 10, fontWeight: 600, textTransform: "uppercase" }}>{schoolName}</div>
                )}
                <div
                  style={{
                    fontSize: 11,
                    margin: "2px 0 4px",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {book.title}
                </div>
                <div style={{ fontFamily: "monospace", fontSize: 18, fontWeight: 700, wordBreak: "break-all" }}>
                  {copy.barcode}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function BookLabels() {
  return (
    <SessionBoundary>
      <BookLabelsContent />
    </SessionBoundary>
  );
}
