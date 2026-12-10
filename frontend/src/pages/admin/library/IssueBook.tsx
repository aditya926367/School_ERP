// src/pages/admin/library/IssueBook.tsx
// Issue / return / renew. Data: GET/POST /api/library/book-issues,
// GET /book-issues/barcode/:barcode, GET /members/code/:code,
// PATCH /book-issues/:id/return, PATCH /book-issues/:id/renew.
// The due date comes from the library settings (loan days), not from this page.
import { useState } from "react";
import { ArrowLeftRight, BookOpenCheck, CheckCircle2, Clock, Plus } from "lucide-react";

import {
  getIssues,
  getMemberByCode,
  issueBook,
  lookupBarcode,
  renewBook,
  returnBook,
  type BookIssue,
  type CopyLookup,
  type LibraryMember,
} from "../../../../api/libraryApi";

import DataTable from "../../../components/common/DataTable";
import FilterSelect from "../../../components/common/FilterSelect";
import PageHeader from "../../../components/common/PageHeader";
import Pagination from "../../../components/common/Pagination";
import SearchBar from "../../../components/common/SearchBar";
import StatusBadge from "../../../components/common/StatusBadge";
import SummaryCard from "../../../components/common/SummaryCard";
import {
  PAGE_SIZES,
  errorText,
  inputStyle,
  money,
  primaryBtn,
  secondaryBtn,
  shortDate,
  smallBtn,
  titleCase,
  useDebounced,
  useRemote,
} from "./libraryShared";
import { SessionBoundary } from "./libraryUi";

type ReturnCondition = "available" | "damaged" | "lost";

function IssueBookContent() {
  const [memberCode, setMemberCode] = useState("");
  const [barcode, setBarcode] = useState("");
  const [member, setMember] = useState<LibraryMember | null>(null);
  const [copy, setCopy] = useState<CopyLookup | null>(null);
  const [checking, setChecking] = useState<"" | "member" | "copy">("");
  const [issuing, setIssuing] = useState(false);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");

  const [returning, setReturning] = useState<BookIssue | null>(null);
  const [condition, setCondition] = useState<ReturnCondition>("available");
  const [returnRemarks, setReturnRemarks] = useState("");
  const [returnError, setReturnError] = useState("");

  const { data, loading, error, reload } = useRemote(
    () =>
      getIssues({
        search: debouncedSearch.trim(),
        status: statusFilter === "All" ? undefined : statusFilter,
        page,
        limit: pageSize,
      }),
    [debouncedSearch, statusFilter, page, pageSize]
  );

  const records = data?.records ?? [];
  const summary = data?.summary;

  async function findMember() {
    const code = memberCode.trim();
    setMember(null);
    if (!code) return;
    setChecking("member");
    setFormError("");
    try {
      setMember(await getMemberByCode(code));
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setChecking("");
    }
  }

  async function findCopy() {
    const code = barcode.trim();
    setCopy(null);
    if (!code) return;
    setChecking("copy");
    setFormError("");
    try {
      setCopy(await lookupBarcode(code));
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setChecking("");
    }
  }

  async function handleIssue() {
    setFormError("");
    setNotice("");
    if (!member || !copy) {
      setFormError("Find the member and the book copy first.");
      return;
    }
    if (!copy.can_issue) {
      setFormError("This copy cannot be issued right now.");
      return;
    }
    setIssuing(true);
    try {
      const issue = await issueBook({ member_id: member.id, copy_id: copy.copy_id });
      setNotice(`"${issue.book_title}" issued to ${issue.member_name}. Due on ${shortDate(issue.due_date)}.`);
      setMember(null);
      setCopy(null);
      setMemberCode("");
      setBarcode("");
      setPage(1);
      void reload();
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setIssuing(false);
    }
  }

  async function handleRenew(issue: BookIssue) {
    setNotice("");
    setFormError("");
    setBusyId(issue.id);
    try {
      const renewed = await renewBook(issue.id, issue.renewal_count);
      setNotice(`Renewed. New due date: ${shortDate(renewed.due_date)}.`);
      void reload();
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setBusyId("");
    }
  }

  async function confirmReturn() {
    if (!returning) return;
    if (condition !== "available" && !returnRemarks.trim()) {
      setReturnError("Remarks are required for damaged or lost books.");
      return;
    }
    setBusyId(returning.id);
    setReturnError("");
    try {
      const result = await returnBook(returning.id, {
        return_condition: condition,
        remarks: returnRemarks.trim() || null,
      });
      const fine = Number(result.fine_amount ?? 0);
      setNotice(
        fine > 0
          ? `Book returned. A fine of ${money(fine)} was added.`
          : "Book returned successfully."
      );
      setReturning(null);
      void reload();
    } catch (err) {
      setReturnError(errorText(err));
    } finally {
      setBusyId("");
    }
  }

  const columns = [
    {
      key: "member",
      header: "Member",
      render: (issue: BookIssue) => (
        <div>
          <p className="font-semibold text-gray-900">{issue.member_name}</p>
          <p className="text-xs text-gray-500">{issue.member_code}</p>
        </div>
      ),
    },
    {
      key: "book",
      header: "Book",
      render: (issue: BookIssue) => (
        <div>
          <p className="font-medium text-indigo-700">{issue.book_title}</p>
          <p className="font-mono text-xs text-gray-500">{issue.barcode}</p>
        </div>
      ),
    },
    {
      key: "issueDate",
      header: "Issue Date",
      render: (issue: BookIssue) => shortDate(issue.issued_on),
    },
    {
      key: "dueDate",
      header: "Due Date",
      render: (issue: BookIssue) => (
        <span>
          {shortDate(issue.due_date)}
          {issue.overdue_days > 0 && !issue.returned_on && (
            <span className="ml-1 text-xs text-red-600">({issue.overdue_days}d late)</span>
          )}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      className: "w-[140px] whitespace-nowrap px-3",
      render: (issue: BookIssue) => <StatusBadge status={titleCase(issue.display_status)} />,
    },
    {
      key: "action",
      header: "Action",
      className: "w-[200px] whitespace-nowrap text-right px-3",
      render: (issue: BookIssue) =>
        issue.returned_on ? (
          <span className="text-xs text-gray-400">Returned {shortDate(issue.returned_on)}</span>
        ) : (
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className={smallBtn}
              disabled={busyId === issue.id || issue.renewal_count >= issue.max_renewals}
              title={
                issue.renewal_count >= issue.max_renewals ? "Renewal limit reached" : "Renew"
              }
              onClick={() => void handleRenew(issue)}
            >
              Renew
            </button>
            <button
              type="button"
              className={smallBtn}
              disabled={busyId === issue.id}
              onClick={() => {
                setReturning(issue);
                setCondition("available");
                setReturnRemarks("");
                setReturnError("");
              }}
            >
              Mark Returned
            </button>
          </div>
        ),
    },
  ];

  const emptyState = loading ? (
    "Loading records..."
  ) : error ? (
    <span className="text-red-600">
      {error}{" "}
      <button onClick={() => void reload()} className="ml-2 font-semibold text-[#27348b] underline">
        Retry
      </button>
    </span>
  ) : (
    "No records match your search or filter."
  );

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageHeader
        title="Issue / Return"
        description="Record book issues, monitor due dates, and mark books as returned."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard
          label="Active Issues"
          value={summary?.currently_issued ?? (loading ? "..." : "—")}
          icon={<ArrowLeftRight size={21} />}
          iconClassName="text-indigo-700"
          iconBackgroundClassName="bg-indigo-50"
        />
        <SummaryCard
          label="Books Returned"
          value={summary?.returned ?? (loading ? "..." : "—")}
          icon={<CheckCircle2 size={21} />}
          iconClassName="text-green-700"
          iconBackgroundClassName="bg-green-50"
        />
        <SummaryCard
          label="Overdue Issues"
          value={summary?.overdue ?? (loading ? "..." : "—")}
          icon={<Clock size={21} />}
          iconClassName="text-red-700"
          iconBackgroundClassName="bg-red-50"
        />
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <span className="rounded-lg bg-indigo-50 p-2 text-indigo-700">
            <BookOpenCheck size={20} />
          </span>
          <div>
            <h2 className="font-semibold text-gray-900">Issue a Book</h2>
            <p className="mt-0.5 text-sm text-gray-500">
              Enter the membership code and scan the copy barcode. The due date follows the library settings.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="min-w-0">
            <label htmlFor="memberCode" className="mb-1 block text-sm font-medium text-gray-700">
              Membership Code
            </label>
            <input
              id="memberCode"
              value={memberCode}
              onChange={(event) => {
                setMemberCode(event.target.value);
                setMember(null);
              }}
              onBlur={() => void findMember()}
              onKeyDown={(event) => event.key === "Enter" && void findMember()}
              className={inputStyle}
            />
            <p className="mt-1 min-h-[1rem] text-xs">
              {checking === "member" ? (
                <span className="text-gray-500">Checking...</span>
              ) : member ? (
                <span className={member.status === "active" ? "text-green-700" : "text-red-600"}>
                  {member.member_name} · {titleCase(member.status)} · borrowed{" "}
                  {member.currently_borrowed ?? 0}/{member.borrowing_limit}
                </span>
              ) : null}
            </p>
          </div>

          <div className="min-w-0">
            <label htmlFor="barcode" className="mb-1 block text-sm font-medium text-gray-700">
              Copy Barcode
            </label>
            <input
              id="barcode"
              value={barcode}
              onChange={(event) => {
                setBarcode(event.target.value);
                setCopy(null);
              }}
              onBlur={() => void findCopy()}
              onKeyDown={(event) => event.key === "Enter" && void findCopy()}
              className={inputStyle}
            />
            <p className="mt-1 min-h-[1rem] text-xs">
              {checking === "copy" ? (
                <span className="text-gray-500">Checking...</span>
              ) : copy ? (
                <span className={copy.can_issue ? "text-green-700" : "text-red-600"}>
                  {copy.title} · {titleCase(copy.copy_status)}
                  {copy.active_issue_id && copy.due_date ? ` · due ${shortDate(copy.due_date)}` : ""}
                </span>
              ) : null}
            </p>
          </div>

          <div className="pt-6">
            <button
              type="button"
              onClick={() => void handleIssue()}
              disabled={issuing || !member || !copy}
              className="inline-flex h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#27348b] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1f2a73] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              <Plus size={17} />
              {issuing ? "Issuing..." : "Issue Book"}
            </button>
          </div>
        </div>

        {formError && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {formError}
          </p>
        )}
      </section>

      {notice && (
        <div role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          {notice}
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-semibold text-gray-900">Issue History</h2>
            <p className="mt-1 text-sm text-gray-500">{data?.pagination.total ?? 0} matching records</p>
          </div>

          <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:w-auto lg:min-w-[520px]">
            <div className="min-w-0">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                Search transactions
              </label>
              <SearchBar
                value={search}
                onChange={(value) => {
                  setSearch(value);
                  setPage(1);
                }}
                placeholder="Search member, book or barcode..."
              />
            </div>
            <div className="min-w-0">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                Filter by status
              </label>
              <FilterSelect
                value={statusFilter}
                onChange={(value) => {
                  setStatusFilter(value);
                  setPage(1);
                }}
                options={[
                  { label: "Issued", value: "issued" },
                  { label: "Returned", value: "returned" },
                  { label: "Overdue", value: "overdue" },
                ]}
                placeholder="All statuses"
              />
            </div>
          </div>
        </div>

        <DataTable<BookIssue>
          data={loading || error ? [] : records}
          columns={columns}
          rowKey={(issue) => issue.id}
          tableClassName="min-w-[900px] text-sm text-gray-800"
          emptyState={emptyState}
        />

        <div className="border-t border-gray-200 px-5 py-3">
          <Pagination
            currentPage={data?.pagination.page ?? page}
            totalPages={Math.max(1, data?.pagination.totalPages ?? 1)}
            totalItems={data?.pagination.total ?? 0}
            pageSize={pageSize}
            onPageChange={(nextPage) => setPage(nextPage)}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            pageSizes={PAGE_SIZES}
            itemLabel="records"
          />
        </div>
      </section>

      {returning && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setReturning(null)}
        >
          <div
            className="w-full max-w-[440px] space-y-4 rounded-xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h2 className="text-lg font-bold text-gray-900">Return Book</h2>
              <p className="mt-1 text-sm text-gray-500">
                {returning.book_title} · {returning.member_name}
              </p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Condition</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ReturnCondition)}
                className={inputStyle}
              >
                <option value="available">Good</option>
                <option value="damaged">Damaged</option>
                <option value="lost">Lost</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Remarks</label>
              <input value={returnRemarks} onChange={(e) => setReturnRemarks(e.target.value)} className={inputStyle} />
            </div>
            {returnError && <p className="text-sm text-red-600">{returnError}</p>}
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setReturning(null)} className={secondaryBtn}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmReturn()}
                disabled={busyId === returning.id}
                className={primaryBtn}
              >
                {busyId === returning.id ? "Saving..." : "Confirm Return"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function IssueBook() {
  return (
    <SessionBoundary>
      <IssueBookContent />
    </SessionBoundary>
  );
}
