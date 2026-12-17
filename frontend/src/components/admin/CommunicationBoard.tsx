// Admin > Communication: one board for Announcements and Notices.
// Posts are drafts until published; only drafts can be edited; published posts can be archived.

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Plus, Search, X, Send, Archive, Pencil, Megaphone, FileText, CalendarClock, Users, AlertTriangle } from "lucide-react";
import DotsLoader from "../common/DotsLoader";
import Pagination from "../common/Pagination";
import {
  getBoardPosts,
  createBoardPost,
  updateBoardPost,
  publishBoardPost,
  archiveBoardPost,
} from "../../../api/admin/adminCommunicationApi";
import type {
  Audience,
  BoardKind,
  BoardPost,
  BoardSummary,
  NoticeType,
  PostStatus,
  Priority,
} from "../../../api/admin/adminCommunicationApi";
import { getStudentFormOptions } from "../../../api/admin/studentApi";
import type { StudentFormOptions } from "../../../api/admin/studentApi";

const AUDIENCES: { value: Audience; label: string; noticesOnly?: boolean }[] = [
  { value: "all", label: "Everyone" },
  { value: "students_parents", label: "Students & Parents" },
  { value: "student", label: "Students" },
  { value: "parent", label: "Parents" },
  { value: "teacher", label: "Teachers" },
  { value: "staff", label: "All Staff", noticesOnly: true },
  { value: "accountant", label: "Accountants" },
  { value: "librarian", label: "Librarians" },
  { value: "admin", label: "Admins" },
];

// Class targeting is allowed only for these audiences (announcements)
const CLASS_AUDIENCES: Audience[] = ["student", "parent", "students_parents"];

const PRIORITIES: { value: Priority; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "important", label: "Important" },
  { value: "urgent", label: "Urgent" },
];

const priorityStyle: Record<string, string> = {
  normal: "bg-slate-100 text-slate-700",
  important: "bg-amber-50 text-amber-700",
  urgent: "bg-rose-50 text-rose-700",
};

const statusStyle: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700",
  published: "bg-emerald-50 text-emerald-700",
  expired: "bg-amber-50 text-amber-700",
  archived: "bg-zinc-100 text-zinc-500",
};

const PAGE_SIZES = [10, 20, 50];

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100";

type FormState = {
  title: string;
  text: string;
  target_audience: Audience;
  priority: Priority;
  expires_on: string; // yyyy-mm-dd, end of that day
  class_id: string;
  section_id: string;
  notice_type: NoticeType;
};

const blankForm: FormState = {
  title: "",
  text: "",
  target_audience: "all",
  priority: "normal",
  expires_on: "",
  class_id: "",
  section_id: "",
  notice_type: "notice",
};

function errorText(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

// End of the chosen day in India time, as an ISO date-time with offset
function expiryIso(day: string) {
  return day ? `${day}T23:59:59+05:30` : null;
}

function audienceLabel(value: string) {
  return AUDIENCES.find((a) => a.value === value)?.label ?? value;
}

export default function CommunicationBoard({
  kind,
  title,
  description,
  breadcrumb,
}: {
  kind: BoardKind;
  title: string;
  description: string;
  breadcrumb: string;
}) {
  const isNotice = kind === "notices";
  const noun = isNotice ? "notice" : "announcement";

  const [records, setRecords] = useState<BoardPost[]>([]);
  const [summary, setSummary] = useState<BoardSummary | null>(null);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loadedKey, setLoadedKey] = useState("");
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | PostStatus>("");
  const [audienceFilter, setAudienceFilter] = useState<"" | Audience>("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [options, setOptions] = useState<StudentFormOptions | null>(null);

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<BoardPost | null>(null);
  const [form, setForm] = useState<FormState>(blankForm);
  const [saving, setSaving] = useState<"" | "draft" | "publish">("");
  const [formError, setFormError] = useState("");

  const [viewing, setViewing] = useState<BoardPost | null>(null);
  const [rowError, setRowError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (isNotice) return;
    getStudentFormOptions()
      .then(setOptions)
      .catch(() => setOptions(null));
  }, [isNotice]);

  // Loading until the answer for these exact filters arrives
  const requestKey = JSON.stringify([kind, debouncedSearch, statusFilter, audienceFilter, page, pageSize, reloadKey]);
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    getBoardPosts(kind, {
      search: debouncedSearch || undefined,
      status: statusFilter || undefined,
      target_audience: audienceFilter || undefined,
      page,
      limit: pageSize,
    })
      .then((data) => {
        if (cancelled) return;
        setRecords(data.records);
        setSummary(data.summary);
        setTotalItems(data.pagination.total);
        setTotalPages(Math.max(1, data.pagination.totalPages));
        setLoadError("");
      })
      .catch((err) => {
        if (!cancelled) setLoadError(errorText(err, `Could not load ${kind}`));
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });
    return () => {
      cancelled = true;
    };
  }, [kind, debouncedSearch, statusFilter, audienceFilter, page, pageSize, reloadKey, requestKey]);

  const audiences = AUDIENCES.filter((a) => isNotice || !a.noticesOnly);
  const canTargetClass = !isNotice && CLASS_AUDIENCES.includes(form.target_audience);
  const sections = options?.classes.find((c) => c.id === form.class_id)?.sections ?? [];

  function openCreate() {
    setEditing(null);
    setForm(blankForm);
    setFormError("");
    setModal(true);
  }

  function openEdit(post: BoardPost) {
    setEditing(post);
    setForm({
      title: post.title,
      text: (isNotice ? post.body : post.content) ?? "",
      target_audience: post.target_audience as Audience,
      priority: (post.priority as Priority) ?? "normal",
      expires_on: post.expires_at ? post.expires_at.slice(0, 10) : "",
      class_id: post.class_id ?? "",
      section_id: post.section_id ?? "",
      notice_type: (post.notice_type as NoticeType) ?? "notice",
    });
    setFormError("");
    setModal(true);
  }

  async function submit(e: FormEvent, publish: boolean) {
    e.preventDefault();
    setSaving(publish ? "publish" : "draft");
    setFormError("");

    const classId = canTargetClass && form.class_id ? form.class_id : null;
    const input = {
      title: form.title.trim(),
      text: form.text.trim(),
      target_audience: form.target_audience,
      priority: form.priority,
      expires_at: expiryIso(form.expires_on),
      class_id: classId,
      section_id: classId && form.section_id ? form.section_id : null,
      academic_year_id: classId ? options?.current_academic_year?.id ?? null : null,
      notice_type: form.notice_type,
    };

    try {
      const saved = editing ? await updateBoardPost(kind, editing.id, input) : await createBoardPost(kind, input);
      if (publish) await publishBoardPost(kind, saved.id);
      setModal(false);
      if (!editing) setPage(1);
      reload();
    } catch (err) {
      setFormError(errorText(err, `Could not save the ${noun}`));
    } finally {
      setSaving("");
    }
  }

  async function runAction(post: BoardPost, action: "publish" | "archive") {
    if (action === "archive" && !window.confirm(`Archive "${post.title}"? It will no longer be shown to readers.`)) return;
    setBusyId(post.id);
    setRowError("");
    try {
      if (action === "publish") await publishBoardPost(kind, post.id);
      else await archiveBoardPost(kind, post.id);
      setViewing(null);
      reload();
    } catch (err) {
      setRowError(errorText(err, `Could not ${action} the ${noun}`));
    } finally {
      setBusyId(null);
    }
  }

  const stats = [
    { label: "Total", value: summary?.total ?? 0, icon: <FileText size={20} />, tone: "bg-indigo-50 text-indigo-700" },
    { label: "Published", value: summary?.published_count ?? 0, icon: <Send size={20} />, tone: "bg-emerald-50 text-emerald-700" },
    { label: "Drafts", value: summary?.draft_count ?? 0, icon: <Pencil size={20} />, tone: "bg-slate-100 text-slate-700" },
    {
      label: "Expired / Archived",
      value: (summary?.expired_count ?? 0) + (summary?.archived_count ?? 0),
      icon: <Archive size={20} />,
      tone: "bg-amber-50 text-amber-700",
    },
  ];

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-800 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-500">
              <Megaphone size={16} /> {breadcrumb}
            </div>
            <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">{title}</h1>
            <p className="mt-1 text-slate-500">{description}</p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-3 text-sm font-semibold text-white shadow-sm"
          >
            <Plus size={18} /> New {noun}
          </button>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">{s.label}</span>
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${s.tone}`}>{s.icon}</span>
              </div>
              <div className="mt-4 text-3xl font-bold tracking-tight text-slate-900">{s.value}</div>
            </div>
          ))}
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <h2 className="font-semibold capitalize text-slate-900">All {kind}</h2>
              {loading && <DotsLoader size="sm" />}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="relative block">
                <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search title..."
                  className={`${inputClass} pl-9 sm:w-64`}
                />
              </label>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as "" | PostStatus);
                  setPage(1);
                }}
                className={`${inputClass} sm:w-40`}
              >
                <option value="">All statuses</option>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
              <select
                value={audienceFilter}
                onChange={(e) => {
                  setAudienceFilter(e.target.value as "" | Audience);
                  setPage(1);
                }}
                className={`${inputClass} sm:w-48`}
              >
                <option value="">All audiences</option>
                {audiences.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(loadError || rowError) && (
            <p role="alert" className="m-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {loadError || rowError}
            </p>
          )}

          <ul className="divide-y divide-slate-100">
            {records.map((post) => {
              const status = post.display_status || post.status;
              const text = (isNotice ? post.body : post.content) ?? "";
              return (
                <li key={post.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                  <button type="button" onClick={() => setViewing(post)} className="min-w-0 flex-1 text-left">
                    <div className="flex flex-wrap items-center gap-2">
                      {post.priority === "urgent" && <AlertTriangle size={16} className="text-rose-600" />}
                      <h3 className="font-semibold text-slate-900 hover:text-indigo-700">{post.title}</h3>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${statusStyle[status] ?? statusStyle.draft}`}>
                        {status}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${priorityStyle[post.priority] ?? priorityStyle.normal}`}>
                        {post.priority}
                      </span>
                      {isNotice && post.notice_type && (
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-semibold capitalize text-indigo-700">
                          {post.notice_type}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-600">{text}</p>
                    <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      {post.reference_no && <span className="font-mono">{post.reference_no}</span>}
                      <span className="inline-flex items-center gap-1">
                        <Users size={12} />
                        {audienceLabel(post.target_audience)}
                        {post.class_name ? ` · ${post.class_name}${post.section_name ? ` ${post.section_name}` : ""}` : ""}
                      </span>
                      <span>
                        {post.published_at ? `Published ${formatDate(post.published_at)}` : `Created ${formatDate(post.created_at)}`}
                        {post.created_by_name ? ` by ${post.created_by_name}` : ""}
                      </span>
                      {post.expires_at && (
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock size={12} />
                          Expires {formatDate(post.expires_at)}
                        </span>
                      )}
                    </p>
                  </button>
                  <div className="flex shrink-0 gap-2">
                    {post.status === "draft" && (
                      <>
                        <ActionButton onClick={() => openEdit(post)} icon={<Pencil size={14} />}>
                          Edit
                        </ActionButton>
                        <ActionButton onClick={() => runAction(post, "publish")} disabled={busyId === post.id} icon={<Send size={14} />} primary>
                          Publish
                        </ActionButton>
                      </>
                    )}
                    {post.status === "published" && (
                      <ActionButton onClick={() => runAction(post, "archive")} disabled={busyId === post.id} icon={<Archive size={14} />}>
                        Archive
                      </ActionButton>
                    )}
                  </div>
                </li>
              );
            })}
            {!loading && records.length === 0 && (
              <li className="px-5 py-14 text-center">
                <p className="font-semibold text-slate-700">No {kind} found</p>
                <p className="mt-1 text-sm text-slate-500">Create one, or change the search and filters.</p>
              </li>
            )}
          </ul>

          <Pagination
            currentPage={Math.min(page, totalPages)}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            pageSizes={PAGE_SIZES}
            itemLabel={kind}
          />
        </section>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <form onSubmit={(e) => submit(e, false)} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h2 className="text-xl font-bold capitalize text-slate-900">{editing ? `Edit ${noun}` : `New ${noun}`}</h2>
                <p className="mt-1 text-sm text-slate-500">Save as a draft, or publish it straight away.</p>
              </div>
              <button type="button" onClick={() => setModal(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>

            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Title *" wide>
                <input
                  autoFocus
                  required
                  minLength={3}
                  maxLength={200}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Message *" wide>
                <textarea
                  required
                  rows={6}
                  maxLength={20000}
                  value={form.text}
                  onChange={(e) => setForm({ ...form, text: e.target.value })}
                  className={inputClass}
                />
              </Field>
              {isNotice && (
                <Field label="Type">
                  <select
                    disabled={Boolean(editing)}
                    value={form.notice_type}
                    onChange={(e) => setForm({ ...form, notice_type: e.target.value as NoticeType })}
                    className={inputClass}
                  >
                    <option value="notice">Notice</option>
                    <option value="circular">Circular</option>
                  </select>
                </Field>
              )}
              <Field label="Audience *">
                <select
                  value={form.target_audience}
                  onChange={(e) => setForm({ ...form, target_audience: e.target.value as Audience })}
                  className={inputClass}
                >
                  {audiences.map((a) => (
                    <option key={a.value} value={a.value}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Priority">
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}
                  className={inputClass}
                >
                  {PRIORITIES.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Expires on (optional)">
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={form.expires_on}
                  onChange={(e) => setForm({ ...form, expires_on: e.target.value })}
                  className={inputClass}
                />
              </Field>
              {canTargetClass && (
                <>
                  <Field label="Class (optional, whole school if empty)">
                    <select
                      value={form.class_id}
                      onChange={(e) => setForm({ ...form, class_id: e.target.value, section_id: "" })}
                      className={inputClass}
                    >
                      <option value="">All classes</option>
                      {(options?.classes ?? []).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Section (optional)">
                    <select
                      disabled={!form.class_id}
                      value={form.section_id}
                      onChange={(e) => setForm({ ...form, section_id: e.target.value })}
                      className={inputClass}
                    >
                      <option value="">All sections</option>
                      {sections.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                </>
              )}
              {formError && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:col-span-2">{formError}</p>}
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 p-4">
              <button
                type="button"
                onClick={() => setModal(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving !== ""}
                className="rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60"
              >
                {saving === "draft" ? "Saving…" : "Save draft"}
              </button>
              <button
                type="button"
                disabled={saving !== ""}
                onClick={(e) => {
                  const formEl = (e.currentTarget as HTMLButtonElement).form;
                  if (formEl && !formEl.reportValidity()) return;
                  void submit(e as unknown as FormEvent, true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-semibold text-white hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-60"
              >
                <Send size={16} />
                {saving === "publish" ? "Publishing…" : "Publish"}
              </button>
            </div>
          </form>
        </div>
      )}

      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && setViewing(null)}>
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">{viewing.title}</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {viewing.reference_no ? `${viewing.reference_no} · ` : ""}
                  {audienceLabel(viewing.target_audience)}
                  {viewing.class_name ? ` · ${viewing.class_name}${viewing.section_name ? ` ${viewing.section_name}` : ""}` : ""}
                </p>
              </div>
              <button type="button" onClick={() => setViewing(null)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>
            <p className="whitespace-pre-line p-5 text-sm leading-6 text-slate-700">{(isNotice ? viewing.body : viewing.content) ?? ""}</p>
            <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
              <span className="capitalize">Status: {viewing.display_status || viewing.status}</span>
              <span>Created {formatDate(viewing.created_at)}{viewing.created_by_name ? ` by ${viewing.created_by_name}` : ""}</span>
              {viewing.published_at && <span>Published {formatDate(viewing.published_at)}{viewing.published_by_name ? ` by ${viewing.published_by_name}` : ""}</span>}
              {viewing.expires_at && <span>Expires {formatDate(viewing.expires_at)}</span>}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`block text-sm font-medium text-slate-700 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="mb-1.5 block">{label}</span>
      {children}
    </label>
  );
}

function ActionButton({
  children,
  icon,
  onClick,
  disabled,
  primary,
}: {
  children: ReactNode;
  icon: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-50 ${
        primary ? "bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 text-white hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}
