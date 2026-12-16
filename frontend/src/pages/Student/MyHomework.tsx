// Student > My Homework
// GET  /api/student/homework?academic_year_id=<current year>
// POST /api/student/homework/:id/submit  { submission_text }
// The server returns only published or closed homework of the student's own
// section, with the student's own submission. A student can submit (or
// resubmit) while the homework is open and not past its due date, until the
// teacher has evaluated it; the server enforces the same rules.
import { useMemo, useState } from "react";
import { BookOpen, CheckCircle2, Clock, Paperclip, Search, X } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import { getMyHomework, submitHomework, type StudentHomework } from "../../../api/studentPortalApi";
import { EmptyState, ErrorBox, InfoBox, PageTitle, StatCard, StatusPill } from "../../components/parent/ParentPortalUi";
import { dateOnly, errorMessage, formatDate, formatDateTime } from "../../utils/parentFormat";
import { useStudentContext, useStudentData } from "../../utils/useStudentData";

type View = "pending" | "overdue" | "submitted" | "evaluated" | "closed";

const notSubmitted = (h: StudentHomework) => !h.submission || h.submission_status === "pending";

function homeworkView(h: StudentHomework, today: string): View {
  if (!notSubmitted(h)) return h.submission_status === "evaluated" ? "evaluated" : "submitted";
  if (today && dateOnly(h.due_date) < today) return "overdue";
  if (h.status === "closed") return "closed";
  return "pending";
}

// Same rules as the server: open, not past due, not yet evaluated
const canSubmit = (h: StudentHomework, today: string) =>
  h.status === "published" && !(today && dateOnly(h.due_date) < today) && h.submission_status !== "evaluated";

const VIEW_LABEL: Record<View, string> = {
  pending: "Pending",
  overdue: "Overdue",
  submitted: "Submitted",
  evaluated: "Evaluated",
  closed: "Closed",
};

// Only open web links; never internal storage paths
const safeLink = (url: string | null) => (url && /^https:\/\//i.test(url) ? url : null);

type Submission = NonNullable<StudentHomework["submission"]> & { submission_text?: string | null };

export default function MyHomework() {
  const context = useStudentContext();
  const [filter, setFilter] = useState<"all" | View>("all");
  const [subject, setSubject] = useState("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState("");
  const [answer, setAnswer] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [notice, setNotice] = useState("");

  const ctx = context.data;
  const yearId = ctx?.enrollment ? ctx.academic_year?.id ?? null : null;
  const today = ctx?.school_today ?? "";
  const homework = useStudentData(yearId ? (signal) => getMyHomework(yearId, signal) : null, [yearId]);

  const items = useMemo(() => (homework.data ?? []).map((h) => ({ h, view: homeworkView(h, today) })), [homework.data, today]);
  const subjects = useMemo(
    () => [...new Map(items.filter((i) => i.h.subjects).map((i) => [i.h.subjects!.id, i.h.subjects!.name])).entries()],
    [items]
  );
  const query = search.trim().toLowerCase();
  const shown = items.filter(
    (i) =>
      (filter === "all" || i.view === filter) &&
      (subject === "all" || i.h.subjects?.id === subject) &&
      (!query || `${i.h.title} ${i.h.subjects?.name ?? ""}`.toLowerCase().includes(query))
  );
  const count = (v: View) => items.filter((i) => i.view === v).length;
  const open = items.find((i) => i.h.id === openId) ?? null;
  const openSubmission = open?.h.submission as Submission | null | undefined;

  function openHomework(h: StudentHomework) {
    setOpenId(h.id);
    setAnswer((h.submission as Submission | null)?.submission_text ?? "");
    setSendError("");
  }

  async function send() {
    if (!open || !answer.trim()) return;
    setSending(true);
    setSendError("");
    try {
      await submitHomework(open.h.id, answer.trim());
      setNotice(`"${open.h.title}" submitted.`);
      setOpenId("");
      homework.retry();
    } catch (err) {
      setSendError(errorMessage(err, "Could not submit your homework."));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageTitle title="My Homework" subtitle="Homework set for your class. Open one to read it and submit your answer." />

      {context.loading ? (
        <DotsLoader block label="Loading homework" />
      ) : !ctx ? (
        <ErrorBox message={errorMessage(context.error, "Could not load your class details.")} onRetry={context.retry} pending={context.pending} />
      ) : !yearId ? (
        <InfoBox>You are not enrolled in a class for the current academic year, so there is no homework to show.</InfoBox>
      ) : homework.loading ? (
        <DotsLoader block label="Loading homework" />
      ) : !homework.data ? (
        <ErrorBox message={errorMessage(homework.error, "Could not load homework.")} onRetry={homework.retry} pending={homework.pending} />
      ) : (
        <>
          {notice && <p role="status" className="rounded-lg bg-green-50 px-4 py-2 text-sm text-green-800">{notice}</p>}
          <div className="grid grid-cols-2 gap-5 xl:grid-cols-4">
            <StatCard label="Pending" value={count("pending")} tone="amber" icon={<Clock size={21} className="text-amber-600" />} />
            <StatCard label="Overdue" value={count("overdue")} tone="red" hint="Not submitted, due date passed" />
            <StatCard label="Submitted" value={count("submitted")} tone="blue" />
            <StatCard label="Evaluated" value={count("evaluated")} tone="green" icon={<CheckCircle2 size={21} className="text-green-600" />} />
          </div>

          <section className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:flex-row sm:items-end">
            <div>
              <label htmlFor="hw-status" className="mb-1 block text-xs font-medium text-gray-500">Status</label>
              <select id="hw-status" value={filter} onChange={(e) => setFilter(e.target.value as "all" | View)} className="rounded-lg border border-gray-200 px-3 py-2 text-sm">
                <option value="all">All</option>
                {(Object.keys(VIEW_LABEL) as View[]).map((v) => (
                  <option key={v} value={v}>{VIEW_LABEL[v]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="hw-subject" className="mb-1 block text-xs font-medium text-gray-500">Subject</label>
              <select id="hw-subject" value={subject} onChange={(e) => setSubject(e.target.value)} className="rounded-lg border border-gray-200 px-3 py-2 text-sm">
                <option value="all">All subjects</option>
                {subjects.map(([sid, name]) => (
                  <option key={sid} value={sid}>{name}</option>
                ))}
              </select>
            </div>
            <div className="relative sm:ml-auto sm:w-72">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search homework or subjects" aria-label="Search homework"
                className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#27348b]" />
            </div>
          </section>

          <section className="space-y-3">
            {shown.length === 0 ? (
              <EmptyState text={items.length === 0 ? "No homework has been set for your class yet." : "No homework matches these filters."} />
            ) : (
              shown.map(({ h, view }) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => openHomework(h)}
                  className="flex w-full flex-col gap-2 rounded-xl border border-gray-200 bg-white p-5 text-left shadow-sm hover:border-[#27348b] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-semibold text-gray-900">
                      <BookOpen size={17} className="shrink-0 text-[#27348b]" />
                      <span className="truncate">{h.title}</span>
                    </p>
                    <p className="mt-1 text-sm text-gray-500">
                      {h.subjects?.name ?? "General"} · Assigned {formatDate(h.assigned_date)} · Due {formatDate(h.due_date)}
                    </p>
                  </div>
                  <StatusPill status={VIEW_LABEL[view]} />
                </button>
              ))
            )}
          </section>
        </>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="hw-title">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h2 id="hw-title" className="text-lg font-bold text-gray-900">{open.h.title}</h2>
              <button type="button" onClick={() => setOpenId("")} disabled={sending} className="rounded-lg p-1 text-gray-500 hover:bg-gray-100" aria-label="Close">
                <X size={20} />
              </button>
            </div>
            <p className="mt-1 text-sm text-gray-500">
              {open.h.subjects?.name ?? "General"}
              {open.h.staff ? ` · ${[open.h.staff.first_name, open.h.staff.last_name].filter(Boolean).join(" ")}` : ""}
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
              <div><dt className="text-xs text-gray-500">Assigned</dt><dd className="font-semibold">{formatDate(open.h.assigned_date)}</dd></div>
              <div><dt className="text-xs text-gray-500">Due</dt><dd className="font-semibold">{formatDate(open.h.due_date)}</dd></div>
              <div><dt className="text-xs text-gray-500">Status</dt><dd><StatusPill status={VIEW_LABEL[open.view]} /></dd></div>
              <div><dt className="text-xs text-gray-500">Maximum marks</dt><dd className="font-semibold">{open.h.max_marks ?? "Not graded"}</dd></div>
            </dl>
            {open.h.instructions && <p className="mt-4 whitespace-pre-wrap rounded-lg bg-gray-50 p-4 text-sm text-gray-700">{open.h.instructions}</p>}
            {(open.h.homework_documents.length > 0 || safeLink(open.h.attachment_url)) && (
              <p className="mt-3 flex items-center gap-2 text-sm text-gray-600">
                <Paperclip size={15} />
                {safeLink(open.h.attachment_url) ? (
                  <a href={safeLink(open.h.attachment_url)!} target="_blank" rel="noopener noreferrer" className="text-[#27348b] underline">Open attachment</a>
                ) : (
                  `${open.h.homework_documents.length} attachment(s) — ask your class teacher`
                )}
              </p>
            )}

            {/* Teacher's evaluation */}
            {open.h.submission_status === "evaluated" && (
              <div className="mt-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm">
                <h3 className="font-semibold text-gray-900">Evaluated</h3>
                <p className="mt-1">Marks: <strong>{openSubmission?.marks != null ? `${openSubmission.marks}${open.h.max_marks ? ` / ${open.h.max_marks}` : ""}` : "—"}</strong></p>
                {openSubmission?.feedback && <p className="mt-1 whitespace-pre-wrap">Feedback: {openSubmission.feedback}</p>}
              </div>
            )}

            {/* Answer: write / resubmit while allowed, otherwise show what was sent */}
            <div className="mt-5 rounded-lg border border-gray-200 p-4 text-sm">
              <h3 className="font-semibold text-gray-900">Your answer</h3>
              {!notSubmitted(open.h) && (
                <p className="mt-1 text-xs text-gray-500">Submitted {formatDateTime(openSubmission?.submitted_at)}</p>
              )}
              {canSubmit(open.h, today) ? (
                <>
                  <textarea
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    maxLength={20000}
                    rows={6}
                    disabled={sending}
                    placeholder="Type your answer here..."
                    aria-label="Your answer"
                    className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#27348b]"
                  />
                  {sendError && <p role="alert" className="mt-2 text-sm text-red-600">{sendError}</p>}
                  <div className="mt-3 flex justify-end">
                    <button type="button" onClick={send} disabled={sending || !answer.trim()}
                      className="rounded-lg bg-[#27348b] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1f2a73] disabled:opacity-50">
                      {sending ? "Submitting…" : notSubmitted(open.h) ? "Submit homework" : "Submit again"}
                    </button>
                  </div>
                </>
              ) : openSubmission?.submission_text ? (
                <p className="mt-2 whitespace-pre-wrap text-gray-700">{openSubmission.submission_text}</p>
              ) : (
                <p className="mt-1 text-gray-500">
                  {open.h.status === "closed" ? "This homework is closed." : "The due date has passed."} {notSubmitted(open.h) ? "It was not submitted." : ""}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
