// src/pages/admin/library/stockVerification.tsx
// Stock verification, one book at a time: every copy is checked by its copy
// code (typed by hand), then submitted and approved. Data: /api/library/stock-verifications/*.
import { useState } from "react";
import Pagination from "../../../components/common/Pagination";
import {
  approveStockVerification,
  cancelStockVerification,
  createStockVerification,
  getStockItems,
  getStockVerifications,
  rejectStockVerification,
  submitStockVerification,
  verifyStockItem,
  type LibraryBook,
  type ObservedStatus,
  type StockItem,
  type StockVerification as Verification,
} from "../../../../api/library/libraryApi";
import {
  PAGE_SIZES,
  errorText,
  inputStyle,
  primaryBtn,
  secondaryBtn,
  shortDate,
  smallBtn,
  titleCase,
  useDebounced,
  useIsAdmin,
  useRemote,
} from "./libraryShared";
import { BookPicker, TableState, SessionBoundary } from "./libraryUi";
import DotsLoader from "../../../components/common/DotsLoader";

const statusStyle: Record<string, string> = {
  draft: "bg-gray-200 text-gray-700",
  submitted: "bg-yellow-100 text-yellow-700",
  approved: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

const observedOptions: ObservedStatus[] = [
  "pending",
  "found",
  "damaged",
  "missing",
  "accounted_issued",
  "confirmed_lost",
];

const needsRemarks = (s: ObservedStatus) => s === "missing" || s === "damaged" || s === "confirmed_lost";

// Checking one verification: copies list with an observed status each.
function VerificationDetail({ verification, onBack }: { verification: Verification; onBack: () => void }) {
  const { data, loading, error, reload } = useRemote(() => getStockItems(verification.id), [verification.id]);
  const [edits, setEdits] = useState<Record<string, { status: ObservedStatus; remarks: string }>>({});
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  const [status, setStatus] = useState(verification.status);
  const [reason, setReason] = useState("");
  const [scanCode, setScanCode] = useState("");

  // Approve, reject and cancel are admin-only in the backend.
  const isAdmin = useIsAdmin();
  // Verifications without a code are historical records and read-only.
  const managed = Boolean(verification.verification_code);
  const editable = managed && status === "draft";
  const items = data?.items ?? [];
  const summary = data?.summary;

  const current = (item: StockItem) => edits[item.id] ?? { status: item.observed_status, remarks: item.remarks ?? "" };

  async function saveItem(item: StockItem) {
    const edit = current(item);
    if (needsRemarks(edit.status) && !edit.remarks.trim()) {
      setFailure(`Remarks are required for ${titleCase(edit.status)} (${item.barcode}).`);
      return;
    }
    setBusy(item.id);
    setFailure("");
    try {
      await verifyStockItem(verification.id, {
        barcode: item.barcode,
        observed_status: edit.status,
        remarks: edit.remarks.trim() || null,
      });
      setEdits((e) => {
        const next = { ...e };
        delete next[item.id];
        return next;
      });
      void reload();
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setBusy("");
    }
  }

  // A copy found on the shelf: type its code to mark it Found.
  async function markFoundByCode() {
    const code = scanCode.trim();
    if (!code) return;
    setFailure("");
    setMessage("");
    const exact = items.filter((i) => i.barcode === code);
    const loose = items.filter((i) => i.barcode.toUpperCase() === code.toUpperCase());
    const item = exact.length === 1 ? exact[0] : loose.length === 1 ? loose[0] : undefined;
    if (!item) {
      setFailure(
        loose.length > 1
          ? `More than one copy matches "${code}" with different letter case. Type the code exactly.`
          : `"${code}" is not a copy of this book.`
      );
      return;
    }
    // Each copy is one row, counted once. Scanning it again changes nothing.
    if (item.observed_status === "found") {
      setMessage(`${item.barcode} was already verified as Found. It is counted once; nothing changed.`);
      setScanCode("");
      return;
    }
    setBusy(item.id);
    try {
      const result = await verifyStockItem(verification.id, { barcode: item.barcode, observed_status: "found", remarks: null });
      setEdits((e) => {
        const next = { ...e };
        delete next[item.id];
        return next;
      });
      setMessage(
        result.already_verified
          ? `${item.barcode} was already verified as ${titleCase(result.previous_status ?? "")}; now marked Found (counted once).`
          : `${item.barcode} marked Found.`
      );
      setScanCode("");
      void reload();
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setBusy("");
    }
  }

  async function run(kind: "submit" | "approve" | "reject" | "cancel") {
    if ((kind === "reject" || kind === "cancel") && reason.trim().length < 5) {
      setFailure("Enter a reason of at least 5 characters first.");
      return;
    }
    setBusy(kind);
    setFailure("");
    setMessage("");
    try {
      if (kind === "submit") await submitStockVerification(verification.id);
      if (kind === "approve") await approveStockVerification(verification.id);
      if (kind === "reject") await rejectStockVerification(verification.id, reason.trim());
      if (kind === "cancel") await cancelStockVerification(verification.id, reason.trim());
      const next = { submit: "submitted", approve: "approved", reject: "draft", cancel: "cancelled" } as const;
      setStatus(next[kind]);
      setMessage(
        kind === "approve"
          ? "Verification approved. Copy statuses have been updated."
          : `Verification ${kind === "reject" ? "sent back for re-checking" : next[kind]}.`
      );
      setReason("");
      void reload();
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="text-sm font-semibold text-[#27348b] underline">
        ← Back to verifications
      </button>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          ["System Copies", summary?.total],
          ["Pending", summary?.pending],
          ["Physical Count", summary?.physical_count],
          ["Missing / Lost", summary?.discrepancy_count],
        ].map(([label, value]) => (
          <div key={label as string} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase text-gray-500">{label}</div>
            <div className="mt-1 text-2xl font-bold text-gray-900">{value ?? (loading ? <DotsLoader size="sm" /> : "—")}</div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-gray-900">
              {verification.book_title} ({verification.accession_code})
            </h2>
            <p className="text-xs text-gray-500">
              {verification.verification_code ?? ""} ·{" "}
              <span className={`rounded-full px-2 py-0.5 ${statusStyle[status] ?? ""}`}>{titleCase(status)}</span>
            </p>
            {/* A rejected verification goes back to Draft with the admin's reason. */}
            {status === "draft" && verification.rejection_reason && (
              <p className="mt-1 text-xs text-red-600">
                Returned by admin for re-checking: {verification.rejection_reason}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {managed && isAdmin && (status === "draft" || status === "submitted") && (
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason (for reject / cancel)"
                className="h-10 rounded-lg border border-gray-300 px-3 text-sm sm:w-56"
              />
            )}
            {editable && (
              <>
                {isAdmin && (
                  <button className={secondaryBtn} disabled={!!busy} onClick={() => void run("cancel")}>
                    {busy === "cancel" ? <DotsLoader size="sm" tone="inherit" label="Cancelling..." /> : "Cancel"}
                  </button>
                )}
                <button
                  className={primaryBtn}
                  disabled={!!busy || (summary?.pending ?? 1) > 0}
                  title={(summary?.pending ?? 0) > 0 ? "Check every copy first" : ""}
                  onClick={() => void run("submit")}
                >
                  {busy === "submit" ? <DotsLoader size="sm" tone="inherit" label="Submitting..." /> : "Submit"}
                </button>
              </>
            )}
            {managed && status === "submitted" && !isAdmin && (
              <span className="text-sm text-gray-500">Waiting for admin approval</span>
            )}
            {managed && isAdmin && status === "submitted" && (
              <>
                <button className={secondaryBtn} disabled={!!busy} onClick={() => void run("reject")}>
                  {busy === "reject" ? <DotsLoader size="sm" tone="inherit" label="Rejecting..." /> : "Reject"}
                </button>
                <button className={secondaryBtn} disabled={!!busy} onClick={() => void run("cancel")}>
                  {busy === "cancel" ? <DotsLoader size="sm" tone="inherit" label="Cancelling..." /> : "Cancel"}
                </button>
                <button className={primaryBtn} disabled={!!busy} onClick={() => void run("approve")}>
                  {busy === "approve" ? <DotsLoader size="sm" tone="inherit" label="Approving..." /> : "Approve"}
                </button>
              </>
            )}
          </div>
        </div>

        {editable && (
          <div className="flex flex-col gap-2 border-b border-gray-200 p-4 sm:flex-row sm:items-center">
            <input
              value={scanCode}
              onChange={(e) => setScanCode(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void markFoundByCode()}
              placeholder="Type a copy code to mark it Found"
              aria-label="Copy code found on the shelf"
              className="h-10 rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#27348b] sm:w-80"
            />
            <button className={secondaryBtn} disabled={!!busy} onClick={() => void markFoundByCode()}>
              Mark Found
            </button>
          </div>
        )}

        {message && <p className="border-b border-gray-200 px-4 py-3 text-sm font-semibold text-green-700">{message}</p>}
        {failure && <p className="border-b border-gray-200 px-4 py-3 text-sm font-semibold text-red-600">{failure}</p>}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-800">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Copy Code</th>
                <th className="px-4 py-3">System Status</th>
                <th className="px-4 py-3">Found As</th>
                <th className="px-4 py-3">Remarks</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {!loading &&
                !error &&
                items.map((item) => {
                  const edit = current(item);
                  const changed = !!edits[item.id];
                  return (
                    <tr key={item.id} className="border-t border-gray-200 hover:bg-gray-50">
                      <td className="px-4 py-3 font-mono text-xs">{item.barcode}</td>
                      <td className="px-4 py-3">{titleCase(item.expected_status)}</td>
                      <td className="px-4 py-3">
                        <select
                          value={edit.status}
                          disabled={!editable}
                          onChange={(e) =>
                            setEdits({ ...edits, [item.id]: { ...edit, status: e.target.value as ObservedStatus } })
                          }
                          className="h-9 rounded-lg border border-gray-300 px-2 text-sm"
                        >
                          {observedOptions.map((o) => (
                            <option key={o} value={o}>
                              {titleCase(o)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          value={edit.remarks}
                          disabled={!editable}
                          onChange={(e) => setEdits({ ...edits, [item.id]: { ...edit, remarks: e.target.value } })}
                          className="h-9 w-full rounded-lg border border-gray-300 px-2 text-sm"
                        />
                      </td>
                      <td className="px-4 py-3">
                        {editable && changed && (
                          <button className={smallBtn} disabled={busy === item.id} onClick={() => void saveItem(item)}>
                            {busy === item.id ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : "Save"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              <TableState
                colSpan={5}
                loading={loading}
                error={error}
                empty={items.length === 0}
                emptyText="This book has no copies to verify"
                onRetry={() => void reload()}
              />
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StockVerificationContent() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [book, setBook] = useState<LibraryBook | null>(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const [selected, setSelected] = useState<Verification | null>(null);

  const { data, loading, error, reload } = useRemote(
    () =>
      getStockVerifications({
        search: debouncedSearch.trim(),
        status: statusFilter === "All" ? undefined : statusFilter,
        page,
        limit: pageSize,
      }),
    [debouncedSearch, statusFilter, page, pageSize],
    { cache: "library:stock-verifications" }
  );

  const records = data?.records ?? [];
  const summary = data?.summary;

  async function start() {
    if (!book) return;
    setStarting(true);
    setStartError("");
    try {
      const created = await createStockVerification({ book_id: book.id });
      setBook(null);
      setSelected({ ...created, book_title: book.title, accession_code: book.accession_code });
    } catch (err) {
      setStartError(errorText(err));
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Stock Verification</h1>
        <p className="text-sm text-gray-500">Compare the physical stock with the system records</p>
      </div>

      {selected ? (
        <VerificationDetail
          verification={selected}
          onBack={() => {
            setSelected(null);
            void reload();
          }}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-semibold uppercase text-gray-500">In Progress</div>
              <div className="mt-1 text-2xl font-bold text-gray-900">{summary?.draft_count ?? (loading ? <DotsLoader size="sm" /> : "—")}</div>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-semibold uppercase text-gray-500">Awaiting Approval</div>
              <div className="mt-1 text-2xl font-bold text-[#27348b]">
                {summary?.submitted_count ?? (loading ? <DotsLoader size="sm" /> : "—")}
              </div>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-semibold uppercase text-gray-500">Approved</div>
              <div className="mt-1 text-2xl font-bold text-green-600">
                {summary?.approved_count ?? (loading ? <DotsLoader size="sm" /> : "—")}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <h2 className="mb-2 font-semibold text-gray-900">Start a verification</h2>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="flex-1">
                <BookPicker value={book} onChange={setBook} />
              </div>
              <button className={primaryBtn} disabled={!book || starting} onClick={() => void start()}>
                {starting ? <DotsLoader size="sm" tone="inherit" label="Starting..." /> : "Start"}
              </button>
            </div>
            {startError && <p className="mt-2 text-sm text-red-600">{startError}</p>}
          </div>

          <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center">
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by title or book code..."
                className={`${inputStyle} sm:w-[320px]`}
              />
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-10 rounded-lg border border-gray-300 px-3 text-sm"
              >
                <option value="All">All statuses</option>
                {Object.keys(statusStyle).map((s) => (
                  <option key={s} value={s}>
                    {titleCase(s)}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-800">
                <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">System Count</th>
                    <th className="px-4 py-3">Physical Count</th>
                    <th className="px-4 py-3">Difference</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {!loading &&
                    !error &&
                    records.map((v) => (
                      <tr key={v.id} className="border-t border-gray-200 hover:bg-gray-50">
                        <td className="px-4 py-3 text-gray-500">{shortDate(v.created_at)}</td>
                        <td className="px-4 py-3 font-semibold">
                          {v.book_title}
                          <div className="text-xs font-normal text-gray-500">{v.accession_code}</div>
                        </td>
                        <td className="px-4 py-3">{v.system_copies}</td>
                        <td className="px-4 py-3">{v.physical_count ?? "-"}</td>
                        <td className={`px-4 py-3 ${v.difference < 0 ? "text-red-600" : ""}`}>{v.difference}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusStyle[v.status] ?? ""}`}>
                            {titleCase(v.status)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <button className={smallBtn} onClick={() => setSelected(v)}>
                            {v.status === "draft" ? "Continue" : "View"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  <TableState
                    colSpan={7}
                    loading={loading}
                    error={error}
                    empty={records.length === 0}
                    emptyText="No verifications yet"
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
                onPageChange={setPage}
                onPageSizeChange={(size: number) => {
                  setPageSize(size);
                  setPage(1);
                }}
                pageSizes={PAGE_SIZES}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function StockVerification() {
  return (
    <SessionBoundary>
      <StockVerificationContent />
    </SessionBoundary>
  );
}
