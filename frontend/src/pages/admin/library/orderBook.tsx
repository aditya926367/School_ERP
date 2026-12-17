// src/pages/admin/library/orderBook.tsx
// Book orders (acquisition). Data: GET/POST /api/library/book-orders,
// POST /book-orders/:id/receive (adds copies to the book), PATCH /book-orders/:id/cancel.
import { useState } from "react";
import type { FormEvent } from "react";
import Pagination from "../../../components/common/Pagination";
import {
  cancelOrder,
  createOrder,
  getOrders,
  receiveOrder,
  type BookOrder,
  type LibraryBook,
  type OrderStatus,
} from "../../../../api/library/libraryApi";
import {
  PAGE_SIZES,
  errorText,
  inputStyle,
  money,
  isRefusedRequest,
  newIdempotencyKey,
  primaryBtn,
  secondaryBtn,
  shortDate,
  smallBtn,
  titleCase,
  useDebounced,
  useIsAdmin,
  usePendingRequests,
  useRemote,
} from "./libraryShared";
import { BookPicker, TableState, SessionBoundary } from "./libraryUi";
import DotsLoader from "../../../components/common/DotsLoader";


// "1 copy", "2 copies" (display wording only).
function copyCount(count: number): string {
  return `${count} ${count === 1 ? "copy" : "copies"}`;
}

const emptyForm = { supplier: "", phone: "", quantity: "1", price: "", remarks: "" };

const statusStyle: Record<OrderStatus, string> = {
  ordered: "bg-yellow-100 text-yellow-700",
  partially_received: "bg-blue-100 text-blue-700",
  received: "bg-green-100 text-green-700",
  cancelled: "bg-gray-200 text-gray-700",
};

type ReceiptBody = Omit<Parameters<typeof receiveOrder>[1], "idempotency_key">;

type Action =
  | { kind: "receive"; order: BookOrder; key: string; locked: boolean }
  | { kind: "cancel"; order: BookOrder };

function OrderBookContent() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [showForm, setShowForm] = useState(false);
  const [book, setBook] = useState<LibraryBook | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [action, setAction] = useState<Action | null>(null);
  const [actionQty, setActionQty] = useState("");
  const [actionText, setActionText] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  const { data, loading, error, reload } = useRemote(
    () =>
      getOrders({
        search: debouncedSearch.trim(),
        status: statusFilter === "All" ? undefined : statusFilter,
        page,
        limit: pageSize,
      }),
    [debouncedSearch, statusFilter, page, pageSize]
  );

  const orders = data?.records ?? [];
  const summary = data?.summary;

  function openForm() {
    setForm(emptyForm);
    setBook(null);
    setFormError("");
    setShowForm(true);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const quantity = Number(form.quantity);

    if (!book) {
      setFormError("Select the book to order. Add it in Books first if it is new.");
      return;
    }
    if (form.supplier.trim().length < 2) {
      setFormError("Supplier name is required");
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10000) {
      setFormError("Quantity must be a whole number from 1 to 10000");
      return;
    }
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(form.price.trim()) || Number(form.price) <= 0) {
      setFormError("Enter a valid price per copy");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      await createOrder({
        book_id: book.id,
        supplier_name: form.supplier.trim(),
        supplier_phone: form.phone.trim() || null,
        quantity,
        unit_price: form.price.trim(),
        remarks: form.remarks.trim() || null,
      });
      setShowForm(false);
      setPage(1);
      void reload();
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function submitAction() {
    if (!action) return;
    setActionError("");
    if (action.kind === "receive" && !action.locked) {
      const qty = Number(actionQty);
      const max = Math.min(500, action.order.pending_quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > max) {
        setActionError(`Enter a whole number from 1 to ${max}.`);
        return;
      }
    } else if (actionText.trim().length < 5) {
      setActionError("Enter a reason of at least 5 characters.");
      return;
    }

    setSaving(true);
    try {
      if (action.kind === "receive") {
        const entry = pending.entries[action.order.id];
        const body: ReceiptBody =
          action.locked && entry
            ? entry.payload
            : { received_quantity: Number(actionQty), condition_notes: actionText.trim() || null };
        const { problem, kept } = await sendReceipt(action.order.id, action.key, body, action.order.title);
        if (problem) {
          // Unconfirmed: lock the form to this body. Refused: a new key for a new attempt.
          setAction({ ...action, locked: kept, key: kept ? action.key : newIdempotencyKey() });
          setActionError(problem);
          return;
        }
      } else {
        await cancelOrder(action.order.id, actionText.trim());
        setNotice(`Order ${action.order.order_code} cancelled.`);
        void reload();
      }
      setAction(null);
    } catch (err) {
      setActionError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  // Sends a delivery receipt. The key and exact body are saved BEFORE the
  // request goes out, so a refresh, navigation or closed tab while it is in
  // flight leaves it listed as unconfirmed. They are removed only after
  // success (new or replayed) or a definitive refusal (isRefusedRequest).
  async function sendReceipt(
    orderId: string,
    key: string,
    body: ReceiptBody,
    label: string
  ): Promise<{ problem: string; kept: boolean }> {
    pending.save(orderId, { key, payload: body, label, at: new Date().toISOString() });
    try {
      const result = await receiveOrder(orderId, { idempotency_key: key, ...body });
      pending.clear(orderId);
      setNotice(
        result.replayed
          ? `The earlier receipt of ${copyCount(body.received_quantity)} of "${label}" was already saved. Nothing was added twice.`
          : `${copyCount(body.received_quantity)} of "${label}" received and added to the catalogue.`
      );
      return { problem: "", kept: false };
    } catch (err) {
      if (isRefusedRequest(err)) {
        pending.clear(orderId);
        return { problem: errorText(err), kept: false };
      }
      return {
        kept: true,
        problem: `We could not confirm the receipt (${errorText(err)}). Send it again unchanged: copies will not be added twice.`,
      };
    } finally {
      void reload();
    }
  }

  async function resendPending(orderId: string) {
    const entry = pending.entries[orderId];
    if (!entry) return;
    setSaving(true);
    const { problem } = await sendReceipt(orderId, entry.key, entry.payload, entry.label);
    if (problem) setNotice(problem);
    setSaving(false);
  }

  // Cancelling an order is for admins only (the backend refuses others).
  const isAdmin = useIsAdmin();

  // Receipts whose result is unknown, kept with their key and exact body
  // across refresh and navigation. Until one is confirmed, the order can
  // only be received by resending that body.
  const pending = usePendingRequests<ReceiptBody>("order-receipt");
  const pendingIds = Object.keys(pending.entries);

  function openReceive(o: BookOrder) {
    const entry = pending.entries[o.id];
    setAction({ kind: "receive", order: o, key: entry?.key ?? newIdempotencyKey(), locked: Boolean(entry) });
    setActionQty(entry ? String(entry.payload.received_quantity) : String(Math.min(500, o.pending_quantity)));
    setActionText(entry?.payload.condition_notes ?? "");
    setActionError(
      entry
        ? "The last receipt for this order was not confirmed. Send it again unchanged: copies will not be added twice."
        : ""
    );
  }

  const isOpen = (o: BookOrder) => o.status === "ordered" || o.status === "partially_received";

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Acquire Book</h1>
        <p className="text-sm text-gray-500">Track orders for new books</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase text-gray-500">Pending Orders</div>
          <div className="mt-1 text-2xl font-bold text-yellow-600">
            {summary ? summary.ordered_count + summary.partially_received_count : loading ? <DotsLoader size="sm" /> : "—"}
          </div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase text-gray-500">Spent on Received Books</div>
          <div className="mt-1 text-2xl font-bold text-green-600">
            {summary ? money(summary.total_received_value) : loading ? <DotsLoader size="sm" /> : "—"}
          </div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase text-gray-500">Pending Value</div>
          <div className="mt-1 text-2xl font-bold text-gray-700">
            {summary ? money(summary.total_pending_value) : loading ? <DotsLoader size="sm" /> : "—"}
          </div>
        </div>
      </div>

      {notice && (
        <div role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          {notice}
        </div>
      )}

      {pendingIds.length > 0 && (
        <div role="alert" className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-semibold">
            {pendingIds.length === 1 ? "1 delivery receipt was" : `${pendingIds.length} delivery receipts were`} not
            confirmed by the server. Send each again unchanged: copies already added are not added twice.
          </p>
          {pendingIds.map((id) => (
            <div key={id} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {pending.entries[id].label} · {copyCount(pending.entries[id].payload.received_quantity)}
              </span>
              <button type="button" disabled={saving} onClick={() => void resendPending(id)} className={smallBtn}>
                Send again
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by title, supplier or order no..."
              className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#27348b] sm:w-[320px]"
            />
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#27348b]"
            >
              <option value="All">All statuses</option>
              {Object.keys(statusStyle).map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </select>
          </div>
          <button onClick={openForm} className={primaryBtn}>
            + New Order
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-800">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Order No.</th>
                <th className="px-4 py-3">Book</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Qty (Received)</th>
                <th className="px-4 py-3">Total Cost</th>
                <th className="px-4 py-3">Order Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {!loading &&
                !error &&
                orders.map((o) => (
                  <tr key={o.id} className="border-t border-gray-200 hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">{o.order_code}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{o.title}</div>
                      <div className="text-xs text-gray-500">{o.accession_code ?? ""}</div>
                    </td>
                    <td className="px-4 py-3">{o.supplier_name}</td>
                    <td className="px-4 py-3">
                      {o.quantity} ({o.received_quantity})
                    </td>
                    <td className="px-4 py-3">{money(o.total_order_amount)}</td>
                    <td className="px-4 py-3">{shortDate(o.order_date)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusStyle[o.status] ?? ""}`}>
                        {titleCase(o.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {isOpen(o) && (
                        <div className="flex gap-2">
                          <button
                            onClick={() => openReceive(o)}
                            className={smallBtn}
                          >
                            Mark Received
                          </button>
                          {isAdmin && o.status === "ordered" && o.received_quantity === 0 && (
                            <button
                              onClick={() => {
                                setAction({ kind: "cancel", order: o });
                                setActionText("");
                                setActionError("");
                              }}
                              className={smallBtn}
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              <TableState
                colSpan={8}
                loading={loading}
                error={error}
                empty={orders.length === 0}
                emptyText="No orders found"
                onRetry={() => void reload()}
              />
            </tbody>
          </table>
        </div>

        <div className="border-t border-gray-200 px-5 py-3">
          <Pagination
            currentPage={data?.pagination.page ?? page}
            totalPages={Math.max(1, data?.pagination.totalPages ?? 1)}
            totalItems={data?.pagination.total ?? 0}
            pageSize={pageSize}
            onPageChange={(nextPage: number) => setPage(nextPage)}
            onPageSizeChange={(size: number) => {
              setPageSize(size);
              setPage(1);
            }}
            pageSizes={PAGE_SIZES}
            itemLabel="orders"
          />
        </div>
      </div>

      {showForm && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setShowForm(false)}
        >
          <div className="w-full max-w-[520px] rounded-xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <h2 className="text-lg font-bold text-gray-900">New Book Order</h2>
              <button
                onClick={() => setShowForm(false)}
                className="text-2xl leading-none text-gray-400 hover:text-gray-700"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">Book</label>
                <BookPicker value={book} onChange={setBook} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">Supplier</label>
                  <input
                    value={form.supplier}
                    onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                    className={inputStyle}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">Supplier Phone</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className={inputStyle}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">Quantity</label>
                  <input
                    type="number"
                    min={1}
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    className={inputStyle}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">Price / copy (₹)</label>
                  <input
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className={inputStyle}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">Remarks</label>
                <input
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  className={inputStyle}
                />
              </div>

              {formError && <p className="text-sm text-red-600">{formError}</p>}

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className={secondaryBtn}>
                  Cancel
                </button>
                <button type="submit" disabled={saving} className={primaryBtn}>
                  {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : "Save Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {action && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setAction(null)}
        >
          <div
            className="w-full max-w-[440px] space-y-4 rounded-xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {action.kind === "receive" ? "Receive Books" : "Cancel Order"}
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                {action.order.title} · {action.order.pending_quantity} pending
              </p>
              {action.kind === "cancel" && (
                <p className="mt-2 text-sm text-amber-700">
                  Order {action.order.order_code} will be cancelled and cannot receive books afterwards. This cannot be undone.
                </p>
              )}
            </div>
            {action.kind === "receive" && (
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Copies received</label>
                <input
                  type="number"
                  min={1}
                  value={actionQty}
                  disabled={action.locked}
                  onChange={(e) => setActionQty(e.target.value)}
                  className={inputStyle}
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                {action.kind === "receive" ? "Condition notes (optional)" : "Reason"}
              </label>
              <input
                value={actionText}
                disabled={action.kind === "receive" && action.locked}
                onChange={(e) => setActionText(e.target.value)}
                className={inputStyle}
              />
            </div>
            {actionError && <p className="text-sm text-red-600">{actionError}</p>}
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setAction(null)} className={secondaryBtn}>
                Close
              </button>
              <button type="button" onClick={() => void submitAction()} disabled={saving} className={primaryBtn}>
                {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : action.kind === "receive" ? (action.locked ? "Send again" : "Receive") : "Cancel Order"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function OrderBook() {
  return (
    <SessionBoundary>
      <OrderBookContent />
    </SessionBoundary>
  );
}
