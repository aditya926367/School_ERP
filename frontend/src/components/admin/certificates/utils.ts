// Helpers shared by the admin certificate and award pages.

import type { StudentRecord } from "../../../../api/admin/studentApi";

export const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 disabled:bg-slate-50";

export function errorText(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value.length <= 10 ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function studentName(s: Pick<StudentRecord, "first_name" | "last_name">) {
  return [s.first_name, s.last_name].filter(Boolean).join(" ");
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

// Opens a printable page with the certificate text
export function printCertificate(cert: { display_title: string; certificate_no: string; rendered_body: string | null; issue_date?: string | null; status?: string }) {
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) return;
  const watermark = cert.status && cert.status !== "issued" ? `<div class="wm">${escapeHtml(cert.status.toUpperCase())}</div>` : "";
  win.document.write(`<!DOCTYPE html><html><head><title>${escapeHtml(cert.certificate_no)}</title>
<style>
  body{font-family:Georgia,serif;margin:0;padding:48px;color:#111}
  .frame{border:6px double #27348b;padding:48px 56px;min-height:80vh;position:relative}
  h1{text-align:center;color:#27348b;letter-spacing:.04em;margin:0 0 8px}
  .no{text-align:center;color:#555;font-size:13px;margin-bottom:40px}
  .body{white-space:pre-line;font-size:17px;line-height:1.9}
  .sign{display:flex;justify-content:space-between;margin-top:80px;font-size:14px}
  .wm{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:96px;color:rgba(200,0,0,.08);transform:rotate(-25deg);pointer-events:none}
  @media print{body{padding:0}}
</style></head><body><div class="frame">${watermark}
<h1>${escapeHtml(cert.display_title)}</h1>
<div class="no">Certificate No. ${escapeHtml(cert.certificate_no)}${cert.issue_date ? ` &middot; ${escapeHtml(formatDate(cert.issue_date))}` : ""}</div>
<div class="body">${escapeHtml(cert.rendered_body ?? "")}</div>
<div class="sign"><span>Date</span><span>Principal</span></div>
</div><script>window.onload=function(){window.print()}</script></body></html>`);
  win.document.close();
}
