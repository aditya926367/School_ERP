// Parent > Fee Details (read only)
// - Bills: GET /api/parent/fee-bills/children/:id (paged)
// - One bill: GET /api/parent/fee-bills/children/:id/:invoiceId
// - Challan: GET /api/parent/fee-bills/children/:id/:invoiceId/challan
// Paid, outstanding and overdue values are the server's for each bill;
// nothing is added up or recalculated here. There is no online payment:
// fees are paid at the school office (or as the school instructs).
import { useState } from "react";
import { FileText, Printer, Receipt, X } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import {
  getChildFeeChallan,
  getChildInvoices,
  type FeeChallan,
  type InvoiceStatus,
} from "../../../api/parent/parentPortalApi";
import { PARENT_POLICIES, useParentChildren, useParentResource } from "../../utils/parentChildSelection";
import { ChildPicker, EmptyState, ErrorBox, PageTitle, StatusPill } from "../../components/parent/ParentPortalUi";
import { childGate, errorMessage, formatDate, formatDateTime, formatMoney, titleCase } from "../../utils/parentFormat";

const STATUS: { value: "" | InvoiceStatus; label: string }[] = [
  { value: "", label: "All bills" },
  { value: "unpaid", label: "Unpaid" },
  { value: "partially_paid", label: "Partially paid" },
  { value: "paid", label: "Paid" },
  { value: "cancelled", label: "Cancelled" },
];

export default function ParentFeeDetails() {
  const selection = useParentChildren();
  const [status, setStatus] = useState<"" | InvoiceStatus>("");
  const [page, setPage] = useState(1);
  const [challanFor, setChallanFor] = useState("");

  const child = selection.selected;
  // Financial data is never shown from the cache: always asked again
  const childId = child?.id ?? "";
  const bills = useParentResource(
    "fee-bills",
    PARENT_POLICIES.finance,
    [childId, page, status],
    childId ? (signal) => getChildInvoices(childId, { page, limit: 20, status: status || undefined }, signal) : null,
    [childId]
  );
  const challan = useParentResource<FeeChallan>(
    "fee-challan",
    PARENT_POLICIES.finance,
    [childId, challanFor],
    childId && challanFor ? (signal) => getChildFeeChallan(childId, challanFor, signal) : null,
    [childId]
  );
  const gate = childGate(selection, "fee details");
  const pg = bills.data?.pagination;

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageTitle title="Fee Details" subtitle="Fee bills issued for your child (view only).">
        <ChildPicker selection={selection} />
      </PageTitle>

      {gate ?? (
        <>
          <section className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:flex-row sm:items-end sm:justify-between">
            <div>
              <label htmlFor="fee-status" className="mb-1 block text-xs font-medium text-gray-500">Bill status</label>
              <select
                id="fee-status"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as "" | InvoiceStatus);
                  setPage(1);
                }}
                className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
              >
                {STATUS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
            <p className="text-xs text-gray-500 sm:max-w-sm">
              Amounts are as recorded by the school. Online payment is not available here; please pay at the school office. Totals for all your children are on the Dashboard.
            </p>
          </section>

          {bills.loading ? (
            <DotsLoader block label="Loading fee bills" />
          ) : !bills.data ? (
            <ErrorBox message={errorMessage(bills.error, "Could not load fee bills.")} onRetry={bills.retry} pending={bills.pending} />
          ) : bills.data.invoices.length === 0 ? (
            <EmptyState text={status ? "No bills with this status." : "No fee bills have been issued yet."} />
          ) : (
            <section className="space-y-4">
              {bills.data.invoices.map((inv) => (
                <article key={inv.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div>
                      <h2 className="flex items-center gap-2 font-semibold text-gray-900">
                        <Receipt size={17} className="text-[#27348b]" /> {inv.invoice_no}
                      </h2>
                      <p className="mt-1 text-sm text-gray-500">
                        Issued {formatDate(inv.invoice_date)} · Due {formatDate(inv.due_date)}
                        {inv.period_start ? ` · Period ${formatDate(inv.period_start)} – ${formatDate(inv.period_end)}` : ""}
                        {inv.academic_years ? ` · ${inv.academic_years.name}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill status={inv.status === "cancelled" ? "cancelled" : inv.payment_status} />
                      {inv.is_overdue && inv.status !== "cancelled" && <StatusPill status="overdue" />}
                    </div>
                  </div>

                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="text-xs uppercase text-gray-500">
                        <tr>
                          <th className="py-2 pr-4">Item</th>
                          <th className="py-2 pr-4">Qty</th>
                          <th className="py-2 pr-4 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {inv.invoice_items.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2 pr-4">{item.description ?? "Fee"}</td>
                            <td className="py-2 pr-4">{Number(item.quantity)}</td>
                            <td className="py-2 pr-4 text-right">{formatMoney(item.line_total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 border-t pt-4 text-sm sm:grid-cols-5">
                    <div><dt className="text-xs text-gray-500">Subtotal</dt><dd className="font-medium">{formatMoney(inv.subtotal)}</dd></div>
                    <div><dt className="text-xs text-gray-500">Discount</dt><dd className="font-medium">{formatMoney(inv.discount_amount)}</dd></div>
                    <div><dt className="text-xs text-gray-500">Fine</dt><dd className="font-medium">{formatMoney(inv.fine_amount)}</dd></div>
                    <div><dt className="text-xs text-gray-500">Bill total</dt><dd className="font-semibold">{formatMoney(inv.total_amount)}</dd></div>
                    <div><dt className="text-xs text-gray-500">Paid</dt><dd className="font-semibold text-green-700">{formatMoney(inv.paid_amount)}</dd></div>
                    <div className="col-span-2 sm:col-span-5">
                      <dt className="text-xs text-gray-500">{inv.status === "cancelled" ? "Cancelled bill — nothing to pay" : "Outstanding"}</dt>
                      {inv.status !== "cancelled" && (
                        <dd className={`text-lg font-bold ${Number(inv.outstanding_amount) > 0 ? "text-red-600" : "text-gray-900"}`}>{formatMoney(inv.outstanding_amount)}</dd>
                      )}
                    </div>
                  </dl>

                  {inv.status !== "cancelled" && (
                    <button
                      type="button"
                      onClick={() => setChallanFor(inv.id)}
                      className="mt-4 inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                      <FileText size={15} /> View challan
                    </button>
                  )}
                </article>
              ))}

              {pg && pg.totalPages > 1 && (
                <div className="flex items-center justify-between text-sm">
                  <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 disabled:opacity-40">Previous</button>
                  <span className="text-gray-500">Page {pg.page} of {pg.totalPages} · {pg.total} bills</span>
                  <button type="button" disabled={page >= pg.totalPages} onClick={() => setPage(page + 1)} className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 disabled:opacity-40">Next</button>
                </div>
              )}
            </section>
          )}
        </>
      )}

      {challanFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 print:static print:bg-white" role="dialog" aria-modal="true" aria-labelledby="challan-title">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl print:max-h-none print:shadow-none">
            <div className="flex items-start justify-between gap-4">
              <h2 id="challan-title" className="text-lg font-bold text-gray-900">Fee Challan</h2>
              <div className="flex gap-2 print:hidden">
                <button type="button" onClick={() => window.print()} disabled={!challan.data} className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-40" aria-label="Print challan">
                  <Printer size={18} />
                </button>
                <button type="button" onClick={() => setChallanFor("")} className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Close">
                  <X size={20} />
                </button>
              </div>
            </div>
            {challan.loading ? (
              <DotsLoader block label="Loading challan" />
            ) : !challan.data ? (
              <div className="mt-4"><ErrorBox message={errorMessage(challan.error, "Could not load the challan.")} onRetry={challan.retry} pending={challan.pending} /></div>
            ) : (
              <ChallanView c={challan.data} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ChallanView({ c }: { c: FeeChallan }) {
  const cur = c.school.currency ?? "INR";
  return (
    <div className="mt-4 space-y-4 text-sm">
      <div className="border-b pb-3">
        <p className="text-base font-bold text-gray-900">{c.school.name}</p>
        {c.school.address && <p className="text-gray-500">{c.school.address}</p>}
        <p className="mt-2 text-gray-700">
          Challan <strong>{c.challan_no}</strong> · Bill {c.invoice_no}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3">
        <div><dt className="text-xs text-gray-500">Student</dt><dd className="font-medium">{[c.student.first_name, c.student.last_name].filter(Boolean).join(" ")}</dd></div>
        <div><dt className="text-xs text-gray-500">Admission No.</dt><dd className="font-medium">{c.student.admission_no ?? "—"}</dd></div>
        <div><dt className="text-xs text-gray-500">Academic Year</dt><dd className="font-medium">{c.academic_year?.name ?? "—"}</dd></div>
        <div><dt className="text-xs text-gray-500">Due Date</dt><dd className="font-medium">{formatDate(c.due_date)}</dd></div>
      </dl>
      <table className="w-full text-left">
        <tbody className="divide-y">
          {c.items.map((item) => (
            <tr key={item.id}>
              <td className="py-2">{item.description ?? "Fee"}</td>
              <td className="py-2 text-right">{formatMoney(item.line_total, cur)}</td>
            </tr>
          ))}
          <tr><td className="py-2 text-gray-500">Discount</td><td className="py-2 text-right">− {formatMoney(c.discount_amount, cur)}</td></tr>
          <tr><td className="py-2 text-gray-500">Fine</td><td className="py-2 text-right">{formatMoney(c.fine_amount, cur)}</td></tr>
          <tr><td className="py-2 font-semibold">Total</td><td className="py-2 text-right font-semibold">{formatMoney(c.total_amount, cur)}</td></tr>
          <tr><td className="py-2 text-gray-500">Already paid</td><td className="py-2 text-right">{formatMoney(c.paid_amount, cur)}</td></tr>
          <tr><td className="py-2 text-base font-bold">Amount payable</td><td className="py-2 text-right text-base font-bold">{formatMoney(c.amount_payable, cur)}</td></tr>
        </tbody>
      </table>
      <p className="text-xs text-gray-500">
        Status: {titleCase(c.payment_status)}{c.is_overdue ? " (overdue)" : ""} · Generated {formatDateTime(c.generated_at)}. Pay at the school office; this challan is not a receipt.
      </p>
    </div>
  );
}
