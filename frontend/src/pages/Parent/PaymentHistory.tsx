// Parent > Payment History (read only)
// - Payments: GET /api/parent/payment-history/children/:id (paged)
// - Receipt:  GET /api/parent/payment-history/children/:id/:paymentId/receipt
// The server returns only payments recorded by the school for this child and
// refuses another child's receipt. Amounts are shown as recorded.
import { useState } from "react";
import { Download, Printer, Receipt, X } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import { getChildPayments, getChildReceipt, type FeeReceipt } from "../../../api/parent/parentPortalApi";
import { PARENT_POLICIES, useParentChildren, useParentResource } from "../../utils/parentChildSelection";
import { downloadCsv } from "../../utils/csvExport";
import { ChildPicker, EmptyState, ErrorBox, PageTitle, StatCard, StatusPill } from "../../components/parent/ParentPortalUi";
import { childGate, dateOnly, errorMessage, formatDate, formatDateTime, formatMoney, titleCase } from "../../utils/parentFormat";

export default function ParentPaymentHistory() {
  const selection = useParentChildren();
  const [page, setPage] = useState(1);
  const [receiptFor, setReceiptFor] = useState("");

  const child = selection.selected;
  // Financial data is never shown from the cache: always asked again
  const childId = child?.id ?? "";
  const list = useParentResource(
    "payments",
    PARENT_POLICIES.finance,
    [childId, page],
    childId ? (signal) => getChildPayments(childId, { page, limit: 20 }, signal) : null,
    [childId]
  );
  const receipt = useParentResource<FeeReceipt>(
    "receipt",
    PARENT_POLICIES.finance,
    [childId, receiptFor],
    childId && receiptFor ? (signal) => getChildReceipt(childId, receiptFor, signal) : null,
    [childId]
  );
  const gate = childGate(selection, "payment history");
  const pg = list.data?.pagination;

  function exportCsv() {
    if (!list.data || !child) return;
    downloadCsv(
      `payments_${child.admission_no || child.first_name}${pg && pg.totalPages > 1 ? `_page${pg.page}` : ""}`,
      ["Receipt No", "Payment Date", "Mode", "Amount", "Status", "Bills"],
      list.data.payments.map((p) => [
        p.receipt_no,
        dateOnly(p.payment_date),
        p.payment_mode,
        p.amount,
        p.status,
        p.allocations.map((a) => `${a.invoice_no}: ${a.amount}`).join("; "),
      ])
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageTitle title="Payment History" subtitle="Fee payments recorded by the school, with receipts.">
        <ChildPicker selection={selection} />
      </PageTitle>

      {gate ??
        (list.loading ? (
          <DotsLoader block label="Loading payments" />
        ) : !list.data ? (
          <ErrorBox message={errorMessage(list.error, "Could not load payment history.")} onRetry={list.retry} pending={list.pending} />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <StatCard label="Total collected" value={formatMoney(list.data.summary.total_collected)} tone="green" hint="All successful payments for this child" />
              <StatCard label="Successful payments" value={list.data.summary.successful_payment_count} />
            </div>

            <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b px-5 py-4">
                <h2 className="font-semibold text-gray-900">Transactions</h2>
                <button
                  type="button"
                  onClick={exportCsv}
                  disabled={list.data.payments.length === 0}
                  className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                  title={pg && pg.totalPages > 1 ? "Exports the transactions on this page" : "Exports these transactions"}
                >
                  <Download size={15} /> Export CSV{pg && pg.totalPages > 1 ? " (this page)" : ""}
                </button>
              </div>
              {list.data.payments.length === 0 ? (
                <div className="p-5"><EmptyState text="No payments have been recorded yet." /></div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                      <tr>
                        <th className="px-5 py-3">Receipt</th>
                        <th className="px-5 py-3">Date</th>
                        <th className="px-5 py-3">Mode</th>
                        <th className="px-5 py-3">Bills</th>
                        <th className="px-5 py-3 text-right">Amount</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3" />
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {list.data.payments.map((p) => (
                        <tr key={p.id}>
                          <td className="px-5 py-3 font-medium text-gray-800">{p.receipt_no}</td>
                          <td className="px-5 py-3">{formatDate(p.payment_date)}</td>
                          <td className="px-5 py-3">{titleCase(p.payment_mode)}</td>
                          <td className="px-5 py-3 text-gray-600">{p.allocations.map((a) => a.invoice_no).join(", ") || "—"}</td>
                          <td className="px-5 py-3 text-right font-semibold">{formatMoney(p.amount)}</td>
                          <td className="px-5 py-3"><StatusPill status={p.status} /></td>
                          <td className="px-5 py-3">
                            <button type="button" onClick={() => setReceiptFor(p.id)} className="inline-flex items-center gap-1 text-[#27348b] hover:underline">
                              <Receipt size={14} /> Receipt
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {pg && pg.totalPages > 1 && (
              <div className="flex items-center justify-between text-sm">
                <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 disabled:opacity-40">Previous</button>
                <span className="text-gray-500">Page {pg.page} of {pg.totalPages} · {pg.total} payments</span>
                <button type="button" disabled={page >= pg.totalPages} onClick={() => setPage(page + 1)} className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 disabled:opacity-40">Next</button>
              </div>
            )}
          </>
        ))}

      {receiptFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 print:static print:bg-white" role="dialog" aria-modal="true" aria-labelledby="receipt-title">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl print:max-h-none print:shadow-none">
            <div className="flex items-start justify-between gap-4">
              <h2 id="receipt-title" className="text-lg font-bold text-gray-900">Fee Receipt</h2>
              <div className="flex gap-2 print:hidden">
                <button type="button" onClick={() => window.print()} disabled={!receipt.data} className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-40" aria-label="Print receipt">
                  <Printer size={18} />
                </button>
                <button type="button" onClick={() => setReceiptFor("")} className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Close">
                  <X size={20} />
                </button>
              </div>
            </div>
            {receipt.loading ? (
              <DotsLoader block label="Loading receipt" />
            ) : !receipt.data ? (
              <div className="mt-4"><ErrorBox message={errorMessage(receipt.error, "Could not load the receipt.")} onRetry={receipt.retry} pending={receipt.pending} /></div>
            ) : (
              <ReceiptView r={receipt.data} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ReceiptView({ r }: { r: FeeReceipt }) {
  const cur = r.school.currency ?? "INR";
  return (
    <div className="mt-4 space-y-4 text-sm">
      <div className="border-b pb-3">
        <p className="text-base font-bold text-gray-900">{r.school.name}</p>
        {r.school.address && <p className="text-gray-500">{r.school.address}</p>}
      </div>
      <dl className="grid grid-cols-2 gap-3">
        <div><dt className="text-xs text-gray-500">Receipt No.</dt><dd className="font-semibold">{r.receipt_no}</dd></div>
        <div><dt className="text-xs text-gray-500">Payment Date</dt><dd className="font-medium">{formatDate(r.payment_date)}</dd></div>
        <div><dt className="text-xs text-gray-500">Student</dt><dd className="font-medium">{[r.student.first_name, r.student.last_name].filter(Boolean).join(" ")}</dd></div>
        <div><dt className="text-xs text-gray-500">Admission No.</dt><dd className="font-medium">{r.student.admission_no ?? "—"}</dd></div>
        <div><dt className="text-xs text-gray-500">Mode</dt><dd className="font-medium">{titleCase(r.payment_mode)}</dd></div>
        <div><dt className="text-xs text-gray-500">Status</dt><dd><StatusPill status={r.status} /></dd></div>
      </dl>
      <table className="w-full text-left">
        <thead className="text-xs uppercase text-gray-500"><tr><th className="py-2">Bill</th><th className="py-2 text-right">Amount applied</th></tr></thead>
        <tbody className="divide-y">
          {r.allocations.map((a) => (
            <tr key={a.invoice_id}><td className="py-2">{a.invoice_no}{a.academic_year ? ` (${a.academic_year.name})` : ""}</td><td className="py-2 text-right">{formatMoney(a.amount, cur)}</td></tr>
          ))}
          {Number(r.unallocated_amount) > 0 && (
            <tr><td className="py-2 text-gray-500">Not yet applied to a bill</td><td className="py-2 text-right">{formatMoney(r.unallocated_amount, cur)}</td></tr>
          )}
          <tr><td className="py-2 text-base font-bold">Amount received</td><td className="py-2 text-right text-base font-bold">{formatMoney(r.amount, cur)}</td></tr>
        </tbody>
      </table>
      <p className="text-xs text-gray-500">
        {r.collected_by ? `Received by ${r.collected_by}. ` : ""}Generated {formatDateTime(r.generated_at)}.
      </p>
    </div>
  );
}
