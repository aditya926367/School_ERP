// src/pages/admin/library/Members.tsx
// Library members. Data: GET/POST /api/library/members, GET /members/lookup,
// PATCH /members/:id/status.
import { useState } from "react";
import type { FormEvent } from "react";
import { AlertCircle, BookUser, CheckCircle2, Plus, Users, X } from "lucide-react";

import {
  createMember,
  findMemberCandidate,
  searchMemberCandidates,
  getMembers,
  updateMemberStatus,
  type LibraryMember,
  type MemberCandidate,
  type MemberStatus,
  type MemberType,
} from "../../../../api/library/libraryApi";

import DataTable from "../../../components/common/DataTable";
import FilterSelect from "../../../components/common/FilterSelect";
import PageHeader from "../../../components/common/PageHeader";
import Pagination from "../../../components/common/Pagination";
import SearchBar from "../../../components/common/SearchBar";
import StatusBadge from "../../../components/common/StatusBadge";
import SummaryCard from "../../../components/common/SummaryCard";
import {
  BORROW_LIMIT_MAX,
  PAGE_SIZES,
  errorText,
  inputStyle,
  primaryBtn,
  secondaryBtn,
  smallBtn,
  memberTypeLabel,
  titleCase,
  useDebounced,
  useRemote,
} from "./libraryShared";
import { SessionBoundary } from "./libraryUi";
import DotsLoader from "../../../components/common/DotsLoader";

const emptyForm = {
  type: "student" as MemberType,
  code: "",
  borrowingLimit: "",
};

function MembersContent() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [candidate, setCandidate] = useState<MemberCandidate | null>(null);
  const [lookupError, setLookupError] = useState("");
  const [checking, setChecking] = useState(false);
  // Search-as-you-type suggestions (name or code), 10 per page.
  type Suggestion = Omit<MemberCandidate, "member_type" | "person_status">;
  const [suggestPage, setSuggestPage] = useState(1);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const debouncedCode = useDebounced(form.code.trim());
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [statusEdit, setStatusEdit] = useState<{ member: LibraryMember; status: MemberStatus } | null>(null);
  const [statusRemarks, setStatusRemarks] = useState("");
  const [statusError, setStatusError] = useState("");

  const { data, loading, error, reload } = useRemote(
    () =>
      getMembers({
        search: debouncedSearch.trim(),
        member_type: typeFilter === "All" ? undefined : typeFilter,
        status: statusFilter === "All" ? undefined : statusFilter,
        page,
        limit: pageSize,
      }),
    [debouncedSearch, typeFilter, statusFilter, page, pageSize]
  );

  const members = data?.members ?? [];
  const summary = data?.summary;

  function closeForm() {
    setShowForm(false);
    setForm(emptyForm);
    setCandidate(null);
    setLookupError("");
    setFormError("");
  }

  const suggestActive = showForm && suggestOpen && !candidate && debouncedCode.length >= 2;
  const suggest = useRemote(
    () =>
      suggestActive
        ? searchMemberCandidates(form.type, { search: debouncedCode, page: suggestPage, limit: 10 })
        : Promise.resolve(null),
    [suggestActive, debouncedCode, form.type, suggestPage]
  );
  const suggestions: Suggestion[] = suggest.data?.records ?? [];
  const suggestTotalPages = suggest.data?.pagination.totalPages ?? 0;

  function pickSuggestion(item: Suggestion) {
    setCandidate({ ...item, member_type: form.type, person_status: "active" });
    setForm((prev) => ({ ...prev, code: item.person_code }));
    setSuggestOpen(false);
    setLookupError("");
  }

  async function verify() {
    const code = form.code.trim();
    setCandidate(null);
    setLookupError("");
    if (!code) return;
    setChecking(true);
    try {
      setCandidate(await findMemberCandidate(form.type, code));
    } catch (err) {
      setLookupError(errorText(err));
    } finally {
      setChecking(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");

    if (!candidate) {
      setFormError(
        form.type === "student"
          ? "Search the student by name or admission number and select one."
          : "Search the teacher by name or teacher code and select one."
      );
      return;
    }
    if (candidate.member_id) {
      setFormError("This person is already a library member.");
      return;
    }
    if (candidate.person_status !== "active") {
      setFormError("Only active students and teachers can become members.");
      return;
    }
    const limit = form.borrowingLimit.trim() ? Number(form.borrowingLimit) : undefined;
    const maxLimit = BORROW_LIMIT_MAX[candidate.member_type];
    if (limit !== undefined && (!Number.isInteger(limit) || limit < 1 || limit > maxLimit)) {
      setFormError(`Borrowing limit must be a whole number from 1 to ${maxLimit}.`);
      return;
    }

    setSaving(true);
    try {
      if (candidate.member_type === "student") {
        await createMember({ member_type: "student", student_id: candidate.person_id, borrowing_limit: limit });
      } else {
        await createMember({ member_type: "staff", staff_id: candidate.person_id, borrowing_limit: limit });
      }
      closeForm();
      setPage(1);
      void reload();
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function saveStatus() {
    if (!statusEdit) return;
    if (statusRemarks.trim().length < 3) {
      setStatusError("Enter a reason of at least 3 characters.");
      return;
    }
    setSaving(true);
    setStatusError("");
    try {
      await updateMemberStatus(statusEdit.member.id, statusEdit.status, statusRemarks.trim());
      setStatusEdit(null);
      void reload();
    } catch (err) {
      setStatusError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  const columns = [
    {
      key: "member",
      header: "Member",
      render: (member: LibraryMember) => (
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
            {member.member_name.charAt(0).toUpperCase()}
          </span>
          <div>
            <p className="font-semibold text-gray-900">{member.member_name}</p>
            <p className="mt-0.5 text-xs text-gray-500">{member.member_code}</p>
            {member.person_code && (
              <p className="mt-0.5 text-xs text-gray-400">
                {member.member_type === "student" ? "Admission No" : "Teacher Code"}: {member.person_code}
              </p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "type",
      header: "Member Type",
      render: (member: LibraryMember) => (
        <span className="inline-flex items-center gap-1.5 text-gray-700">
          <BookUser size={15} className="text-gray-400" />
          {memberTypeLabel(member.member_type)}
        </span>
      ),
    },
    {
      key: "className",
      header: "Class",
      render: (member: LibraryMember) =>
        member.member_type === "student"
          ? member.class_name
            ? `${member.class_name}${member.section_name ? `-${member.section_name}` : ""}`
            : "-"
          : member.designation || "-",
    },
    {
      key: "limit",
      header: "Borrowing Limit",
      render: (member: LibraryMember) => member.borrowing_limit,
    },
    {
      key: "booksIssued",
      header: "Books Issued",
      render: (member: LibraryMember) => (
        <span className="font-medium">
          {member.currently_borrowed ?? 0}
          {(member.overdue_books ?? 0) > 0 && (
            <span className="ml-1 text-xs text-red-600">({member.overdue_books} overdue)</span>
          )}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (member: LibraryMember) => <StatusBadge status={titleCase(member.status)} />,
    },
    {
      key: "actions",
      header: "Change Status",
      render: (member: LibraryMember) => (
        <div className="flex gap-2">
          {(["active", "suspended", "inactive"] as MemberStatus[])
            .filter((s) => s !== member.status)
            .map((s) => (
              <button
                key={s}
                type="button"
                className={smallBtn}
                onClick={() => {
                  setStatusEdit({ member, status: s });
                  setStatusRemarks("");
                  setStatusError("");
                }}
              >
                {s === "active" ? "Activate" : s === "suspended" ? "Suspend" : "Deactivate"}
              </button>
            ))}
        </div>
      ),
    },
  ];

  const emptyState = loading ? (
    <DotsLoader block label="Loading members..." />
  ) : error ? (
    <span className="text-red-600">
      {error}{" "}
      <button onClick={() => void reload()} className="ml-2 font-semibold text-[#27348b] underline">
        Retry
      </button>
    </span>
  ) : (
    "No members match your search or filters."
  );

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageHeader
        title="Library Members"
        description="Manage students and teachers who are allowed to borrow library books."
        actions={
          <button
            type="button"
            onClick={() => {
              closeForm();
              setShowForm(true);
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#27348b] px-4 text-sm font-semibold text-white hover:bg-[#1f2a73]"
          >
            <Plus size={17} />
            Add Member
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          label="Total Members"
          value={summary?.total ?? (loading ? <DotsLoader size="sm" /> : "—")}
          icon={<Users size={21} />}
          iconClassName="text-indigo-700"
          iconBackgroundClassName="bg-indigo-50"
        />
        <SummaryCard
          label="Student Members"
          value={summary?.student_count ?? (loading ? <DotsLoader size="sm" /> : "—")}
          icon={<BookUser size={21} />}
          iconClassName="text-blue-700"
          iconBackgroundClassName="bg-blue-50"
        />
        <SummaryCard
          label="Teacher Members"
          value={summary?.staff_count ?? (loading ? <DotsLoader size="sm" /> : "—")}
          icon={<BookUser size={21} />}
          iconClassName="text-purple-700"
          iconBackgroundClassName="bg-purple-50"
        />
        <SummaryCard
          label="Active Members"
          value={summary?.active_count ?? (loading ? <DotsLoader size="sm" /> : "—")}
          icon={<Users size={21} />}
          iconClassName="text-green-700"
          iconBackgroundClassName="bg-green-50"
        />
      </div>

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <SearchBar
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              placeholder="Search by name, member code, admission no..."
            />
          </div>
          <div className="w-full sm:w-44">
            <FilterSelect
              value={typeFilter}
              onChange={(value) => {
                setTypeFilter(value);
                setPage(1);
              }}
              options={[
                { label: "Student", value: "student" },
                { label: "Teacher", value: "staff" },
              ]}
              placeholder="All member types"
            />
          </div>
          <div className="w-full sm:w-40">
            <FilterSelect
              value={statusFilter}
              onChange={(value) => {
                setStatusFilter(value);
                setPage(1);
              }}
              options={[
                { label: "Active", value: "active" },
                { label: "Suspended", value: "suspended" },
                { label: "Inactive", value: "inactive" },
              ]}
              placeholder="All statuses"
            />
          </div>
        </div>

        <DataTable<LibraryMember>
          data={loading || error ? [] : members}
          columns={columns}
          rowKey={(member) => member.id}
          tableClassName="min-w-[1000px] text-sm text-gray-800"
          emptyState={emptyState}
        />

        <div className="border-t border-gray-200 px-5 py-3">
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
            itemLabel="members"
          />
        </div>
      </section>

      {showForm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4" onClick={closeForm}>
          <div
            className="w-full max-w-[480px] rounded-xl bg-white shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Add Member</h2>
                <p className="mt-1 text-sm text-gray-500">Register an existing student or teacher.</p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                aria-label="Close"
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Member Type</label>
                <select
                  value={form.type}
                  onChange={(event) => {
                    setForm({ ...emptyForm, type: event.target.value as MemberType });
                    setCandidate(null);
                    setLookupError("");
                    setFormError("");
                  }}
                  className={inputStyle}
                >
                  <option value="student">Student</option>
                  <option value="staff">Teacher</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  {form.type === "student" ? "Student (name or admission number)" : "Teacher (name or teacher code)"}
                </label>
                <div className="relative flex gap-2">
                  <input
                    value={form.code}
                    autoComplete="off"
                    placeholder={form.type === "student" ? "Type at least 2 letters" : "Type at least 2 letters"}
                    onFocus={() => setSuggestOpen(true)}
                    onChange={(event) => {
                      setForm({ ...form, code: event.target.value });
                      setCandidate(null);
                      setLookupError("");
                      setSuggestOpen(true);
                      setSuggestPage(1);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        setSuggestOpen(false);
                        void verify();
                      } else if (event.key === "Escape") {
                        setSuggestOpen(false);
                      }
                    }}
                    className={inputStyle}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSuggestOpen(false);
                      void verify();
                    }}
                    disabled={checking}
                    className={secondaryBtn}
                    title="Look up the exact admission number / teacher code"
                  >
                    {checking ? <DotsLoader size="sm" tone="inherit" label="Checking..." /> : "Verify"}
                  </button>
                  {suggestOpen && !candidate && debouncedCode.length >= 2 && (
                    <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg">
                      {suggestions.map((item) => (
                        <button
                          key={item.person_id}
                          type="button"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => pickSuggestion(item)}
                          className="flex w-full items-start justify-between gap-3 border-b border-gray-100 px-3 py-2 text-left text-sm hover:bg-gray-50"
                        >
                          <span>
                            <span className="font-medium text-gray-800">{item.person_name}</span>
                            <span className="ml-2 text-xs text-gray-500">{item.person_code}</span>
                            <span className="block text-xs text-gray-500">
                              {form.type === "student"
                                ? `${item.class_name ?? "-"}${item.section_name ? `-${item.section_name}` : ""}`
                                : item.designation ?? "Teacher"}
                            </span>
                          </span>
                          {item.member_id && (
                            <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700">
                              Member {item.member_code}
                            </span>
                          )}
                        </button>
                      ))}
                      {suggest.loading && <p className="px-3 py-2 text-sm text-gray-500"><DotsLoader size="sm" label="Searching..." /></p>}
                      {!suggest.loading && suggest.error && (
                        <p className="px-3 py-2 text-sm text-red-600">{suggest.error}</p>
                      )}
                      {!suggest.loading && !suggest.error && suggestions.length === 0 && (
                        <p className="px-3 py-2 text-sm text-gray-500">
                          {form.type === "student" ? "No active student found." : "No active teacher found."}
                        </p>
                      )}
                      {!suggest.loading && suggestTotalPages > 1 && (
                        <div className="flex items-center justify-between px-3 py-2 text-xs text-gray-600">
                          <button
                            type="button"
                            disabled={suggestPage <= 1}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => setSuggestPage((p) => p - 1)}
                            className="font-semibold text-[#27348b] disabled:text-gray-300"
                          >
                            Previous
                          </button>
                          <span>
                            Page {suggestPage} of {suggestTotalPages}
                          </span>
                          <button
                            type="button"
                            disabled={suggestPage >= suggestTotalPages}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => setSuggestPage((p) => p + 1)}
                            className="font-semibold text-[#27348b] disabled:text-gray-300"
                          >
                            Next
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {lookupError && (
                <div className="flex items-start gap-2 rounded-lg border p-3 text-red-600">
                  <AlertCircle size={19} className="mt-0.5 shrink-0" />
                  <p className="text-sm font-semibold">{lookupError}</p>
                </div>
              )}

              {candidate && (
                <div className="rounded-lg border p-3">
                  {candidate.member_id ? (
                    <div className="flex items-start gap-2 text-amber-600">
                      <AlertCircle size={19} className="mt-0.5 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold">Already Registered</p>
                        <p className="mt-1 text-xs">
                          {candidate.person_name} is already a member ({candidate.member_code}).
                        </p>
                      </div>
                    </div>
                  ) : candidate.person_status !== "active" ? (
                    <div className="flex items-start gap-2 text-red-600">
                      <AlertCircle size={19} className="mt-0.5 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold">{candidate.person_name} is {titleCase(candidate.person_status)}</p>
                        <p className="mt-1 text-xs">Only active students and teachers can become members.</p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-green-700">
                        <CheckCircle2 size={18} />
                        <p className="text-sm font-semibold">Verified Successfully</p>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <p className="text-xs text-gray-500">Name</p>
                          <p className="font-medium text-gray-800">{candidate.person_name}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">
                            {candidate.member_type === "student" ? "Admission Number" : "Teacher Code"}
                          </p>
                          <p className="font-medium text-gray-800">{candidate.person_code}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">
                            {candidate.member_type === "student" ? "Class" : "Designation"}
                          </p>
                          <p className="font-medium text-gray-800">
                            {candidate.member_type === "student"
                              ? `${candidate.class_name ?? "-"}${candidate.section_name ? `-${candidate.section_name}` : ""}`
                              : candidate.designation ?? "-"}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Borrowing Limit (optional)
                </label>
                <input
                  type="number"
                  min={1}
                  max={BORROW_LIMIT_MAX[form.type]}
                  value={form.borrowingLimit}
                  onChange={(event) => setForm({ ...form, borrowingLimit: event.target.value })}
                  placeholder="Default from library settings"
                  className={inputStyle}
                />
              </div>

              {formError && (
                <p role="alert" className="text-sm text-red-600">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={closeForm} className={secondaryBtn}>
                  Cancel
                </button>
                <button type="submit" disabled={saving} className={primaryBtn}>
                  {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : "Save Member"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {statusEdit && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setStatusEdit(null)}
        >
          <div
            className="w-full max-w-[440px] space-y-4 rounded-xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-gray-900">
              Mark {statusEdit.member.member_name} as {titleCase(statusEdit.status)}
            </h2>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Reason</label>
              <input value={statusRemarks} onChange={(e) => setStatusRemarks(e.target.value)} className={inputStyle} />
            </div>
            {statusError && <p className="text-sm text-red-600">{statusError}</p>}
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setStatusEdit(null)} className={secondaryBtn}>
                Cancel
              </button>
              <button type="button" onClick={() => void saveStatus()} disabled={saving} className={primaryBtn}>
                {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Members() {
  return (
    <SessionBoundary>
      <MembersContent />
    </SessionBoundary>
  );
}
