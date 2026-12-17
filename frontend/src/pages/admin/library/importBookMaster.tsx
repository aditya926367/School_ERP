// src/pages/admin/library/importBookMaster.tsx
// Bulk book import from CSV. Data: POST /api/library/books/import
// (checked first with dry_run, then saved; nothing is saved unless every row is valid).
// An empty accession_code gets the next automatic book code (BK0001, ...);
// copies get copy codes (BK0001-001, ...) on the backend.
import { useState } from "react";
import type { ChangeEvent } from "react";
import { importBooks, type ImportBookRow } from "../../../../api/library/libraryApi";
import {
  NEW_CODE_MESSAGE,
  NEW_CODE_PATTERN,
  errorText,
} from "./libraryShared";
import { SessionBoundary } from "./libraryUi";
import DotsLoader from "../../../components/common/DotsLoader";

type ImportRow = {
  line: number;
  title: string;
  accession_code: string;
  isbn: string;
  authors: string;
  category: string;
  copies: string;
  error: string;
};

const COLUMNS = ["title", "accession_code", "isbn", "authors", "category", "copies"];
const CSV_TEMPLATE = `${COLUMNS.join(",")}\n`;
const MAX_ROWS = 500;

// Splits one CSV line, allowing "quoted, values" and "" inside quotes.
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      out.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

function parseCsv(text: string): ImportRow[] {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  if (lines.length === 0) return [];

  const header = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const col = (name: string) => header.indexOf(name);

  return lines.slice(1).map((line, i) => {
    const cells = splitCsvLine(line);
    const cell = (name: string) => (col(name) >= 0 ? cells[col(name)] ?? "" : "");
    const row = {
      line: i + 2,
      title: cell("title"),
      accession_code: cell("accession_code").trim().toUpperCase(),
      isbn: cell("isbn"),
      authors: cell("authors") || cell("author"),
      category: cell("category"),
      copies: cell("copies") || "0",
      error: "",
    };
    const copies = Number(row.copies);
    if (row.title.length < 2) row.error = "Title is required";
    else if (row.accession_code && (row.accession_code.length > 60 || !NEW_CODE_PATTERN.test(row.accession_code)))
      row.error = row.accession_code.length > 60 ? "Book code: at most 60 characters." : NEW_CODE_MESSAGE;
    else if (!Number.isInteger(copies) || copies < 0 || copies > 100)
      row.error = "Copies must be a whole number from 0 to 100";
    return row;
  });
}

function toPayload(row: ImportRow): ImportBookRow {
  return {
    title: row.title,
    accession_code: row.accession_code,
    isbn: row.isbn || null,
    category: row.category || null,
    authors: row.authors
      .split(";")
      .map((a) => a.trim())
      .filter(Boolean),
    copies: Number(row.copies),
  };
}

function ImportBookMasterContent() {
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  // ESTIMATED automatic book codes from the last check (row number -> code).
  // The real codes are given only when saving: another user may add books
  // in between, so they can differ. They are shown in `assigned`.
  const [planned, setPlanned] = useState<Map<number, string>>(new Map());
  // Book codes actually saved by the last successful import.
  const [assigned, setAssigned] = useState<{ row: number; title: string; code: string; automatic: boolean }[]>([]);

  const validRows = rows.filter((row) => row.error === "");
  const invalidCount = rows.length - validRows.length;

  // Asks the server to check every row without saving.
  async function checkRows(parsed: ImportRow[]) {
    setChecked(false);
    setPlanned(new Map());
    if (parsed.length === 0 || parsed.some((r) => r.error)) return;
    setBusy(true);
    try {
      const result = await importBooks(parsed.map(toPayload), true);
      const byIndex = new Map(result.errors.map((e) => [e.row, e.errors.join("; ")]));
      setRows(parsed.map((r, i) => ({ ...r, error: byIndex.get(i + 1) ?? "" })));
      setPlanned(new Map((result.automatic_codes ?? []).map((c) => [c.row, c.accession_code])));
      setChecked(result.errors.length === 0);
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setMessage("");
    setFailure("");
    setAssigned([]);
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCsv(String(reader.result));
      if (parsed.length > MAX_ROWS) {
        setRows([]);
        setFailure(`A file can have at most ${MAX_ROWS} books.`);
        return;
      }
      setRows(parsed);
      void checkRows(parsed);
    };
    reader.onerror = () => {
      setFailure("Unable to read CSV file");
      setRows([]);
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function downloadTemplate() {
    const blob = new Blob([CSV_TEMPLATE], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "book-master-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport() {
    setBusy(true);
    setFailure("");
    try {
      const result = await importBooks(rows.map(toPayload), false);
      if (!result.saved) {
        const byIndex = new Map(result.errors.map((e) => [e.row, e.errors.join("; ")]));
        setRows(rows.map((r, i) => ({ ...r, error: byIndex.get(i + 1) ?? "" })));
        setChecked(false);
        setFailure("Nothing was saved. Fix the rows with errors and upload the file again.");
        return;
      }
      // Codes returned by the save are the real ones (not the estimate).
      const savedAuto = new Map((result.automatic_codes ?? []).map((c) => [c.row, c.accession_code]));
      setAssigned(
        rows.map((r, i) => ({
          row: i + 1,
          title: r.title,
          code: r.accession_code || savedAuto.get(i + 1) || "",
          automatic: !r.accession_code,
        }))
      );
      setMessage(
        `${result.imported} books imported successfully (${result.copies_created} copies created). Book codes assigned are listed below.`
      );
      setPlanned(new Map());
      setRows([]);
      setFileName("");
      setChecked(false);
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const canImport = checked && !busy && rows.length > 0 && invalidCount === 0;

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Import BookMaster</h1>
        <p className="text-sm text-gray-500">Bulk import book records from a CSV file</p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <h2 className="mb-1 text-base font-semibold text-gray-900">Step 1: Choose a CSV file</h2>

        <p className="mb-4 text-sm text-gray-500">
          Columns must be: <b>{COLUMNS.join(", ")}</b>. Separate several authors with ";". Leave accession_code empty to get an automatic book code (BK0001, ...).
          Authors and categories must already exist in the catalogue.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="file"
            accept=".csv"
            onChange={handleFile}
            disabled={busy}
            className="text-sm text-gray-700 file:mr-3 file:h-10 file:rounded-lg file:border-0 file:bg-[#27348b] file:px-4 file:text-sm file:font-semibold file:text-white hover:file:bg-[#1f2a73]"
          />

          <button
            onClick={downloadTemplate}
            className="h-10 rounded-lg border border-[#27348b] px-4 text-sm font-semibold text-[#27348b] hover:bg-[#27348b] hover:text-white"
          >
            Download CSV template
          </button>
        </div>

        {fileName && (
          <p className="mt-3 text-sm text-gray-600">
            Selected file: <b>{fileName}</b>
          </p>
        )}
        {message && <p className="mt-3 text-sm font-semibold text-green-700">{message}</p>}
        {failure && <p className="mt-3 text-sm font-semibold text-red-600">{failure}</p>}
        {assigned.length > 0 && (
          <div className="mt-3 max-h-[300px] overflow-auto rounded-lg border border-gray-200">
            <table className="w-full text-left text-sm text-gray-800">
              <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-2">Row</th>
                  <th className="px-4 py-2">Title</th>
                  <th className="px-4 py-2">Book Code assigned</th>
                </tr>
              </thead>
              <tbody>
                {assigned.map((a) => (
                  <tr key={a.row} className="border-t border-gray-200">
                    <td className="px-4 py-2 text-gray-500">{a.row}</td>
                    <td className="px-4 py-2">{a.title}</td>
                    <td className="px-4 py-2 font-mono text-xs">
                      {a.code}
                      {a.automatic && <span className="ml-2 font-sans text-gray-400">(automatic)</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {rows.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Step 2: Preview</h2>
              <p className="text-sm text-gray-500">
                {busy ? (
                  <DotsLoader size="sm" label="Checking with the server..." />
                ) : (
                  <>
                    <span className="font-semibold text-green-700">{validRows.length} valid</span>
                    {" · "}
                    <span className="font-semibold text-red-600">{invalidCount} with errors</span>
                    {invalidCount > 0 && " · fix every row before importing"}
                    {planned.size > 0 && " · automatic codes shown are estimates; the final codes are given when you import"}
                  </>
                )}
              </p>
            </div>

            <button
              onClick={() => void handleImport()}
              disabled={!canImport}
              className="h-10 rounded-lg bg-[#27348b] px-4 text-sm font-semibold text-white hover:bg-[#1f2a73] disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              {busy ? <DotsLoader size="sm" tone="inherit" label="Please wait..." /> : `Import ${rows.length} books`}
            </button>
          </div>

          <div className="max-h-[420px] overflow-auto">
            <table className="w-full text-left text-sm text-gray-800">
              <thead className="sticky top-0 bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3">Line</th>
                  <th className="px-4 py-3">Book Code</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Authors</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Copies</th>
                  <th className="px-4 py-3">Result</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr
                    key={row.line}
                    className={`border-t border-gray-200 ${row.error ? "bg-red-50" : ""}`}
                  >
                    <td className="px-4 py-3 text-gray-500">{row.line}</td>
                    <td className="px-4 py-3">{row.accession_code || (
                      <span className="text-gray-400">
                        {planned.has(index + 1) ? `Automatic (estimated ${planned.get(index + 1)})` : "Automatic"}
                      </span>
                    )}</td>
                    <td className="px-4 py-3">{row.title}</td>
                    <td className="px-4 py-3">{row.authors}</td>
                    <td className="px-4 py-3">{row.category}</td>
                    <td className="px-4 py-3">{row.copies}</td>
                    <td className="px-4 py-3">
                      {row.error ? (
                        <span className="text-xs font-medium text-red-700">{row.error}</span>
                      ) : (
                        <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
                          Valid
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ImportBookMaster() {
  return (
    <SessionBoundary>
      <ImportBookMasterContent />
    </SessionBoundary>
  );
}
