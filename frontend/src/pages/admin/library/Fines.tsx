// src/pages/admin/library/Fines.tsx
// Library fines. Data: GET /api/library/fines, POST /fines/:id/payments,
// PATCH /fines/:id/waive. Fine amounts are calculated by the server
// from the library settings (fine per day, grace days, maximum fine).
import { useState } from "react";
import Pagination from "../../../components/common/Pagination";
import {
  collectFine,
  getFines,
  waiveFine,
  type FinePaymentMode,
  type LibraryFine,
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
  smallBtn,
  titleCase,
  useDebounced,
  useIsAdmin,
  usePendingRequests,
  useRemote,
} from "./libraryShared";
import { TableState, SessionBoundary } from "./libraryUi";
import DotsLoader from "../../../components/common/DotsLoader";

const statusStyle: Record<string, string> = {
  unpaid: "bg-red-100 text-red-700",
  partially_paid: "bg-yellow-100 text-yellow-700",
  paid: "bg-green-100 text-green-700",
  waived: "bg-gray-200 text-gray-700",
};

const paymentModes: FinePaymentMode[] = ["cash", "upi", "bank_transfer", "card", "cheque", "dd"];

type PaymentBody = Omit<Parameters<typeof collectFine>[1], "idempotency_key">;

type Action =
  | { kind: "collect"; fine: LibraryFine; key: string; locked: boolean }
  | { kind: "waive"; fine: LibraryFine };

function FinesContent() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [action, setAction] = useState<Action | null>(null);
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<FinePaymentMode>("cash");
  const [reference, setReference] = useState("");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  const { data, loading, refreshing, error, reload } = useRemote(
    () =>
      getFines({
        search: debouncedSearch.trim(),
        status: statusFilter === "All" ? undefined : statusFilter,
        fine_type: typeFilter === "All" ? undefined : typeFilter,
        page,
        limit: pageSize,
      }),
    [debouncedSearch, statusFilter, typeFilter, page, pageSize],
    // Balances: a cached page is shown only while it is re-checked.
    { cache: "library:fines", freshMs: 0 }
  );

  const fines = data?.records ?? [];
  const summary = data?.summary;

  // Waivers are approved by admins only (the backend refuses others).
  const isAdmin = useIsAdmin();

  // Payments whose result is unknown (network or server failure), kept
  // with their key and exact body across refresh and navigation. Until
  // one is confirmed, the fine can only be paid by resending that body.
  const pending = usePendingRequests<PaymentBody>("fine-payment");
  const pendingIds = Object.keys(pending.entries);

  function openCollect(fine: LibraryFine) {
    const entry = pending.entries[fine.id];
    setAction({ kind: "collect", fine, key: entry?.key ?? newIdempotencyKey(), locked: Boolean(entry) });
    setAmount(entry ? entry.payload.amount : Number(fine.outstanding_amount).toFixed(2));
    setMode(entry ? entry.payload.payment_mode : "cash");
    setReference(entry?.payload.transaction_reference ?? "");
    setRemarks(entry?.payload.remarks ?? "");
    setActionError(
      entry
        ? "The last payment for this fine was not confirmed. Send it again unchanged: if it was already saved it will not be recorded twice."
        : ""
    );
  }

  // Sends a payment. The key and exact body are saved BEFORE the request
  // goes out, so a refresh, navigation or closed tab while it is in flight
  // leaves it listed as unconfirmed. They are removed only after success
  // (new or replayed) or a definitive refusal (isRefusedRequest).
  async function sendPayment(
    fineId: string,
    key: string,
    body: PaymentBody,
    label: string
  ): Promise<{ problem: string; kept: boolean }> {
    pending.save(fineId, { key, payload: body, label, at: new Date().toISOString() });
    try {
      const result = await collectFine(fineId, { idempotency_key: key, ...body });
      pending.clear(fineId);
      setNotice(
        result.replayed
          ? `The earlier payment of ${money(body.amount)} (${label}) was already saved. Nothing was recorded twice.`
          : `${money(body.amount)} collected (${label}).`
      );
      return { problem: "", kept: false };
    } catch (err) {
      if (isRefusedRequest(err)) {
        pending.clear(fineId);
        return { problem: errorText(err), kept: false };
      }
      return {
        kept: true,
        problem: `We could not confirm the payment (${errorText(err)}). Send it again unchanged: it will not be recorded twice.`,
      };
    } finally {
      void reload();
    }
  }

  async function resendPending(fineId: string) {
    const entry = pending.entries[fineId];
    if (!entry) return;
    setSaving(true);
    const { problem } = await sendPayment(fineId, entry.key, entry.payload, entry.label);
    if (problem) setNotice(problem);
    setSaving(false);
  }

  function openWaive(fine: LibraryFine) {
    setAction({ kind: "waive", fine });
    setRemarks("");
    setActionError("");
  }

  async function submitAction() {
    if (!action) return;
    setActionError("");

    if (action.kind === "collect" && !action.locked) {
      const value = Number(amount);
      if (!/^\d{1,8}(\.\d{1,2})?$/.test(amount.trim()) || value <= 0) {
        setActionError("Enter a valid amount.");
        return;
      }
      if (value > Number(action.fine.outstanding_amount)) {
        setActionError("Amount cannot be more than the outstanding fine.");
        return;
      }
      if (mode !== "cash" && !reference.trim()) {
        setActionError("Transaction reference is required for non-cash payments.");
        return;
      }
    } else if (remarks.trim().length < 5) {
      setActionError("Enter a reason of at least 5 characters.");
      return;
    }

    setSaving(true);
    try {
      if (action.kind === "collect") {
        const entry = pending.entries[action.fine.id];
        const body: PaymentBody =
          action.locked && entry
            ? entry.payload
            : {
                amount: amount.trim(),
                payment_mode: mode,
                transaction_reference: reference.trim() || null,
                remarks: remarks.trim() || null,
              };
        const { problem, kept } = await sendPayment(
          action.fine.id,
          action.key,
          body,
          `${action.fine.member_code}, fine ${money(action.fine.amount)}`
        );
        if (problem) {
          // Unconfirmed: lock the form to this body. Refused: a new key for a new attempt.
          setAction({ ...action, locked: kept, key: kept ? action.key : newIdempotencyKey() });
          setActionError(problem);
          return;
        }
      } else {
        await waiveFine(action.fine.id, remarks.trim());
        setNotice(`Fine waived for ${action.fine.member_name}.`);
        void reload();
      }
      setAction(null);
    } catch (err) {
      setActionError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  const open = (fine: LibraryFine) => fine.status === "unpaid" || fine.status === "partially_paid";

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Fines</h1>
        <p className="text-sm text-gray-500">
          Late return, damage and loss fines
          {refreshing && <span className="ml-2 text-xs text-gray-400"><DotsLoader size="sm" label="Updating balances…" /></span>}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase text-gray-500">Pending Fine</div>
          <div className="mt-1 text-2xl font-bold text-red-600">
            {summary ? money(summary.total_outstanding) : loading ? <DotsLoader size="sm" /> : "—"}
          </div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase text-gray-500">Collected</div>
          <div className="mt-1 text-2xl font-bold text-green-600">
            {summary ? money(summary.total_paid) : loading ? <DotsLoader size="sm" /> : "—"}
          </div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase text-gray-500">Waived</div>
          <div className="mt-1 text-2xl font-bold text-gray-700">
            {summary ? money(summary.total_waived) : loading ? <DotsLoader size="sm" /> : "—"}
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
            {pendingIds.length === 1 ? "1 payment was" : `${pendingIds.length} payments were`} not confirmed by the
            server. Send each again unchanged: a payment that was already saved is not recorded twice.
          </p>
          {pendingIds.map((id) => (
            <div key={id} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {pending.entries[id].label} · {money(pending.entries[id].payload.amount)} ·{" "}
                {titleCase(pending.entries[id].payload.payment_mode)}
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
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search member, book or copy code..."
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
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Charge type"
            className="h-10 rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#27348b]"
          >
            <option value="All">All charges</option>
            <option value="overdue">Overdue fine</option>
            <option value="damage">Damage charge</option>
            <option value="loss">Loss charge</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-800">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Book</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Days Late</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Outstanding</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {!loading &&
                !error &&
                fines.map((fine) => (
                  <tr key={fine.id} className="border-t border-gray-200 hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold">{fine.member_name}</p>
                      <p className="text-xs text-gray-500">{fine.member_code}</p>
                    </td>
                    <td className="px-4 py-3">{fine.book_title}</td>
                    <td className="px-4 py-3">
                      <p className="whitespace-nowrap">{fineTypeLabel(fine.fine_type)}</p>
                      {fine.fine_type !== "overdue" && fine.fine_remarks && (
                        <p className="max-w-[220px] text-xs text-gray-500">{fine.fine_remarks}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">{fine.fine_type === "overdue" ? fine.overdue_days : "-"}</td>
                    <td className="px-4 py-3">{money(fine.amount)}</td>
                    <td className="px-4 py-3 font-semibold">{money(fine.outstanding_amount)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusStyle[fine.status] ?? ""}`}
                      >
                        {titleCase(fine.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {open(fine) && (
                        <div className="flex gap-2">
                          <button onClick={() => openCollect(fine)} disabled={refreshing} title={refreshing ? "Updating balances…" : undefined} className={smallBtn}>
                            Collect
                          </button>
                          {isAdmin && (
                            <button onClick={() => openWaive(fine)} disabled={refreshing} title={refreshing ? "Updating balances…" : undefined} className={smallBtn}>
                              Waive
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
                empty={fines.length === 0}
                emptyText="No fines found"
                onRetry={() => void reload()}
              />
            </tbody>
          </table>
        </div>

        <div className="border-t border-gray-200 px-4 py-3">
          <Pagination
            currentPage={data?.pagination.page ?? page}
            totalPages={Math.max(1, data?.pagination.totalPages ?? 1)}
            totalItems={data?.pagination.total ?? 0}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            pageSizes={PAGE_SIZES}
            itemLabel="fines"
          />
        </div>
      </div>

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
                {action.kind === "collect" ? "Collect Fine" : "Waive Fine"}
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                {action.fine.member_name} · outstanding {money(action.fine.outstanding_amount)}
              </p>
            </div>

            {action.kind === "collect" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Amount</label>
                    <input
                      value={amount}
                      disabled={action.locked}
                      onChange={(e) => setAmount(e.target.value)}
                      className={inputStyle}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Payment Mode</label>
                    <select
                      value={mode}
                      disabled={action.locked}
                      onChange={(e) => setMode(e.target.value as FinePaymentMode)}
                      className={inputStyle}
                    >
                      {paymentModes.map((m) => (
                        <option key={m} value={m}>
                          {m === "upi" || m === "dd" ? m.toUpperCase() : titleCase(m)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {mode !== "cash" && (
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Transaction Reference</label>
                    <input
                      value={reference}
                      disabled={action.locked}
                      onChange={(e) => setReference(e.target.value)}
                      className={inputStyle}
                    />
                  </div>
                )}
              </>
            )}

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                {action.kind === "collect" ? "Remarks (optional)" : "Reason"}
              </label>
              <input
                value={remarks}
                disabled={action.kind === "collect" && action.locked}
                onChange={(e) => setRemarks(e.target.value)}
                className={inputStyle}
              />
            </div>

            {actionError && <p className="text-sm text-red-600">{actionError}</p>}

            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setAction(null)} className={secondaryBtn}>
                Cancel
              </button>
              <button type="button" onClick={() => void submitAction()} disabled={saving} className={primaryBtn}>
                {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : action.kind === "collect" ? (action.locked ? "Send again" : "Collect") : "Waive"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function fineTypeLabel(type: string | undefined) {
  if (type === "damage") return "Damage charge";
  if (type === "loss") return "Loss charge";
  return "Overdue fine";
}

export default function Fines() {
  return (
    <SessionBoundary>
      <FinesContent />
    </SessionBoundary>
  );
}
