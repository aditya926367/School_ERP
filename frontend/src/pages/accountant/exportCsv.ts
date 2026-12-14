export function downloadCsv(filename: string, rows: (string | number | null)[][]) {
  const csv = rows.map(row => row.map(value => {
    const text = String(value ?? "");
    const safe = typeof value === "string" && /^\s*[=+\-@]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(",")).join("\r\n");

  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function loadCsvPages<T>(
  load: (page: number) => Promise<{ rows: T[]; totalPages: number }>,
) {
  const first = await load(1);
  const rows = [...first.rows];

  for (let page = 2; page <= first.totalPages; page++) {
    rows.push(...(await load(page)).rows);
  }

  return rows;
}
