// CSV export for downloads opened in Excel / Google Sheets.
// - Every cell is quoted and inner quotes are doubled (RFC 4180).
// - Cells that start with = + - @ (or a tab / carriage return) get a
//   leading apostrophe so spreadsheet apps show them as text instead of
//   running them as formulas (CSV / formula injection).
// - A UTF-8 byte order mark keeps names with non-English letters readable.

export function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  return [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}

// Letters, digits, dot, dash and underscore only
export function safeFileName(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
  return cleaned || "export";
}

export function downloadCsv(fileName: string, headers: string[], rows: unknown[][]) {
  const blob = new Blob(["﻿" + toCsv(headers, rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = safeFileName(fileName.replace(/\.csv$/i, "")) + ".csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
