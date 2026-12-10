// src/pages/admin/library/barcodeGenerator.tsx
// Prints Code 39 barcode labels for a book's real copies.
// Data: GET /api/library/books/:id/copies (100 per batch).
// The printed value is exactly the stored barcode. Values with characters
// Code 39 cannot encode (e.g. lowercase letters) are shown as errors,
// never changed or skipped.
import { useRef, useState } from "react";
import { getBookCopies, type LibraryBook } from "../../../../api/libraryApi";
import { useRemote } from "./libraryShared";
import { BookPicker, SessionBoundary } from "./libraryUi";

const CODE39: Record<string, string> = {
  "0": "nnnwwnwnn",
  "1": "wnnwnnnnw",
  "2": "nnwwnnnnw",
  "3": "wnwwnnnnn",
  "4": "nnnwwnnnw",
  "5": "wnnwwnnnn",
  "6": "nnwwwnnnn",
  "7": "nnnwnnwnw",
  "8": "wnnwnnwnn",
  "9": "nnwwnnwnn",
  A: "wnnnnwnnw",
  B: "nnwnnwnnw",
  C: "wnwnnwnnn",
  D: "nnnnwwnnw",
  E: "wnnnwwnnn",
  F: "nnwnwwnnn",
  G: "nnnnnwwnw",
  H: "wnnnnwwnn",
  I: "nnwnnwwnn",
  J: "nnnnwwwnn",
  K: "wnnnnnnww",
  L: "nnwnnnnww",
  M: "wnwnnnnwn",
  N: "nnnnwnnww",
  O: "wnnnwnnwn",
  P: "nnwnwnnwn",
  Q: "nnnnnnwww",
  R: "wnnnnnwwn",
  S: "nnwnnnwwn",
  T: "nnnnwnwwn",
  U: "wwnnnnnnw",
  V: "nwwnnnnnw",
  W: "wwwnnnnnn",
  X: "nwnnwnnnw",
  Y: "wwnnwnnnn",
  Z: "nwwnwnnnn",
  "-": "nwnnnnwnw",
  ".": "wwnnnnwnn",
  " ": "nwwnnnwnn",
  "$": "nwnwnwnnn",
  "/": "nwnwnnnwn",
  "+": "nwnnnwnwn",
  "%": "nnnwnwnwn",
  "*": "nwnnwnwnn",
};

const inputStyle =
  "h-10 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#27348b]";

const BATCH_SIZE = 100;
const MAX_CUSTOM_LABELS = 100;

// Characters of `value` that Code 39 cannot encode ("*" is the start/stop sign).
function unsupportedChars(value: string): string[] {
  return [...new Set(Array.from(value).filter((ch) => ch === "*" || !CODE39[ch]))];
}

function Barcode({ value }: { value: string }) {
  const NARROW = 2;
  const WIDE = 5;
  const bad = unsupportedChars(value);

  if (bad.length > 0) {
    return (
      <div style={{ color: "#b91c1c", fontSize: 12, padding: 8 }}>
        Cannot print "{value}": unsupported character(s) {bad.map((c) => `"${c}"`).join(" ")}
      </div>
    );
  }

  const encoded = "*" + value + "*";
  const bars: { x: number; w: number }[] = [];
  let x = 10;

  Array.from(encoded).forEach((ch) => {
    const pattern = CODE39[ch];
    for (let i = 0; i < 9; i++) {
      const w = pattern[i] === "w" ? WIDE : NARROW;
      if (i % 2 === 0) bars.push({ x, w });
      x += w;
    }
    x += NARROW;
  });

  const width = x + 10;

  return (
    <svg width={300} viewBox={`0 0 ${width} 80`} xmlns="http://www.w3.org/2000/svg">
      {bars.map((bar, index) => (
        <rect key={index} x={bar.x} y={0} width={bar.w} height={60} fill="#000" />
      ))}
      <text x={width / 2} y={76} textAnchor="middle" fontSize={14} fontFamily="monospace">
        {value}
      </text>
    </svg>
  );
}

function BarcodeGeneratorContent() {
  const [book, setBook] = useState<LibraryBook | null>(null);
  const [batch, setBatch] = useState(1);
  const [custom, setCustom] = useState("");
  const [count, setCount] = useState("1");

  const printRef = useRef<HTMLDivElement>(null);

  // Copies of the selected book, one batch of 100 at a time.
  const { data, loading, error, reload } = useRemote(
    () => (book ? getBookCopies(book.id, { page: batch, limit: BATCH_SIZE }) : Promise.resolve(null)),
    [book?.id, batch]
  );

  const customValue = custom.trim();
  const customBad = unsupportedChars(customValue);
  const customValid = customValue !== "" && customBad.length === 0;
  const customCount = Math.min(MAX_CUSTOM_LABELS, Math.max(1, Number(count) || 1));

  const totalCopies = data?.pagination.total ?? 0;
  const batches = Math.max(1, data?.pagination.totalPages ?? 1);

  const labels: { key: string; title: string; value: string }[] = customValue
    ? customValid
      ? Array.from({ length: customCount }, (_, i) => ({
          key: `c${i}`,
          title: book?.title ?? "Library Label",
          value: customValue,
        }))
      : []
    : loading || error
      ? []
      : (data?.copies ?? []).map((copy) => ({
          key: copy.id,
          title: book?.title ?? "",
          value: copy.barcode,
        }));

  const unprintable = labels.filter((l) => unsupportedChars(l.value).length > 0).length;

  function handlePrint() {
    if (!printRef.current || labels.length === 0) return;
    const win = window.open("", "_blank", "width=800,height=600");
    if (!win) return;
    win.document.write(`
      <html>
        <head>
          <title>Barcode Labels</title>
        </head>
        <body style="
          font-family: sans-serif;
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          padding: 16px;
        ">
          ${printRef.current.innerHTML}
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
  }

  const firstInBatch = (batch - 1) * BATCH_SIZE + 1;
  const lastInBatch = Math.min(batch * BATCH_SIZE, totalCopies);

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Barcode Generator</h1>
        <p className="text-sm text-gray-500">Generate barcode labels for book copies</p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">Book</label>
            <BookPicker
              value={book}
              onChange={(next) => {
                setBook(next);
                setBatch(1);
              }}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">Or custom code</label>
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="Enter barcode value"
              className={inputStyle}
            />
          </div>

          {customValue ? (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">Number of labels</label>
              <input
                type="number"
                min={1}
                max={MAX_CUSTOM_LABELS}
                value={count}
                onChange={(e) => setCount(e.target.value)}
                className={inputStyle}
              />
            </div>
          ) : book && batches > 1 ? (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">Copies to print</label>
              <select
                value={batch}
                onChange={(e) => setBatch(Number(e.target.value))}
                className={inputStyle}
              >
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

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            onClick={handlePrint}
            disabled={labels.length === 0 || unprintable > 0}
            className="h-10 rounded-lg bg-[#27348b] px-4 text-sm font-semibold text-white hover:bg-[#1f2a73] disabled:cursor-not-allowed disabled:bg-gray-300"
          >
            Print labels
          </button>
          {book && !customValue && (
            <span className="text-sm text-gray-500">
              {loading
                ? "Loading copies..."
                : error
                  ? ""
                  : totalCopies === 0
                    ? "This book has no copies yet. Add copies in Books first."
                    : batches > 1
                      ? `Copies ${firstInBatch}–${lastInBatch} of ${totalCopies}. Choose the next batch to print the rest.`
                      : `${totalCopies} copies`}
            </span>
          )}
          {error && !customValue && (
            <span className="text-sm text-red-600">
              {error}{" "}
              <button onClick={() => void reload()} className="ml-1 font-semibold text-[#27348b] underline">
                Retry
              </button>
            </span>
          )}
        </div>

        {customValue !== "" && !customValid && (
          <p className="mt-3 text-sm text-red-600">
            These characters cannot be printed in a barcode: {customBad.map((c) => `"${c}"`).join(" ")}. Use capital
            letters, numbers, space and - . $ / + %.
          </p>
        )}
        {unprintable > 0 && !customValue && (
          <p className="mt-3 text-sm text-red-600">
            {unprintable} stored barcode(s) contain characters Code 39 cannot print. They are shown below and were not
            changed; correct them before printing.
          </p>
        )}
      </div>

      {labels.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-base font-semibold text-gray-900">
            Preview ({labels.length} {labels.length === 1 ? "label" : "labels"})
          </h2>
          <div ref={printRef} className="flex flex-wrap gap-3">
            {labels.map((label) => (
              <div
                key={label.key}
                style={{
                  border: "1px solid #cbd5e1",
                  padding: 8,
                  width: 320,
                  textAlign: "center",
                  background: "#fff",
                }}
              >
                <div style={{ fontSize: 12, marginBottom: 4 }}>{label.title}</div>
                <Barcode value={label.value} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function BarcodeGenerator() {
  return (
    <SessionBoundary>
      <BarcodeGeneratorContent />
    </SessionBoundary>
  );
}
