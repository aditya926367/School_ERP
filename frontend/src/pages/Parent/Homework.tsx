// Parent > Homework
// GET /api/parent/homework/children/:id?academic_year_id=<child's current year>
// The server returns only published or closed homework of the child's own
// section (never drafts), with the child's own submission. Read only:
// parents cannot submit homework.
// Overdue = not submitted and the due date is before the school's today.
import { useMemo, useState } from "react";
import { BookOpen, CheckCircle2, Clock, Paperclip, X } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import { getChildHomework, type ChildHomework } from "../../../api/parent/parentPortalApi";
import { PARENT_POLICIES, useParentCalendar, useParentChildren, useParentResource } from "../../utils/parentChildSelection";
import { ChildPicker, EmptyState, ErrorBox, InfoBox, PageTitle, ResourceStatus, StatCard, StatusPill } from "../../components/parent/ParentPortalUi";
import { childGate, dateOnly, errorMessage, formatDate, formatDateTime } from "../../utils/parentFormat";

type View = "pending" | "overdue" | "submitted" | "evaluated" | "closed";

// Not yet handed in: no submission, or one still marked pending
const notSubmitted = (h: ChildHomework) => !h.submission || h.submission_status === "pending";

function homeworkView(h: ChildHomework, today: string): View {
  if (!notSubmitted(h)) return h.submission_status === "evaluated" ? "evaluated" : "submitted";
  if (today && dateOnly(h.due_date) < today) return "overdue";
  if (h.status === "closed") return "closed";
  return "pending";
}

const VIEW_LABEL: Record<View, string> = {
  pending: "Pending",
  overdue: "Overdue",
  submitted: "Submitted",
  evaluated: "Evaluated",
  closed: "Closed",
};

// Only open web links; never internal storage paths
const safeLink = (url: string | null) => (url && /^https:\/\//i.test(url) ? url : null);

export default function ParentHomework() {
  const selection = useParentChildren();
  const { calendar, error: calendarError, retry: retryCalendar, pending: calendarPending } = useParentCalendar();
  const [filter, setFilter] = useState<"all" | View>("all");
  const [subject, setSubject] = useState("all");
  const [openId, setOpenId] = useState("");

  const child = selection.selected;
  const yearId = child?.enrollment?.academic_year_id ?? null;
  const today = calendar?.school_today ?? "";
  const childId = child?.id ?? "";
  const homework = useParentResource(
    "homework",
    PARENT_POLICIES.academic,
    [childId, yearId],
    childId && yearId ? (signal) => getChildHomework(childId, yearId, signal) : null,
    [childId]
  );

  const items = useMemo(() => (homework.data ?? []).map((h) => ({ h, view: homeworkView(h, today) })), [homework.data, today]);
  const subjects = useMemo(
    () => [...new Map(items.filter((i) => i.h.subjects).map((i) => [i.h.subjects!.id, i.h.subjects!.name])).entries()],
    [items]
  );
  const shown = items.filter((i) => (filter === "all" || i.view === filter) && (subject === "all" || i.h.subjects?.id === subject));
  const count = (v: View) => items.filter((i) => i.view === v).length;
  const open = items.find((i) => i.h.id === openId) ?? null;

  const gate = childGate(selection, "homework");

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageTitle title="Homework" subtitle="Homework set for your child's class and its submission status.">
        <ChildPicker selection={selection} />
      </PageTitle>

      {gate ??
        (calendarError ? (
          <ErrorBox message={errorMessage(calendarError, "Could not load the school calendar.")} onRetry={retryCalendar} pending={calendarPending} />
        ) : !yearId ? (
          <InfoBox>{child?.name ?? "This child"} is not enrolled in a class for the current academic year, so there is no homework to show.</InfoBox>
        ) : homework.loading || !calendar ? (
          <DotsLoader block label="Loading homework" />
        ) : !homework.data ? (
          <ErrorBox message={errorMessage(homework.error, "Could not load homework.")} onRetry={homework.retry} pending={homework.pending} />
        ) : (
          <>
            <ResourceStatus r={homework} />
            <div className="grid grid-cols-2 gap-5 xl:grid-cols-4">
              <StatCard label="Pending" value={count("pending")} tone="amber" icon={<Clock size={21} className="text-amber-600" />} />
              <StatCard label="Overdue" value={count("overdue")} tone="red" hint="Not submitted, due date passed" />
              <StatCard label="Submitted" value={count("submitted")} tone="blue" />
              <StatCard label="Evaluated" value={count("evaluated")} tone="green" icon={<CheckCircle2 size={21} className="text-green-600" />} />
            </div>

            <section className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:flex-row">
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
            </section>

            <section className="space-y-3">
              {shown.length === 0 ? (
                <EmptyState text={items.length === 0 ? "No homework has been set for this class yet." : "No homework matches these filters."} />
              ) : (
                shown.map(({ h, view }) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setOpenId(h.id)}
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
        ))}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="hw-title">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h2 id="hw-title" className="text-lg font-bold text-gray-900">{open.h.title}</h2>
              <button type="button" onClick={() => setOpenId("")} className="rounded-lg p-1 text-gray-500 hover:bg-gray-100" aria-label="Close">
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
                  `${open.h.homework_documents.length} attachment(s) — available from the class teacher`
                )}
              </p>
            )}
            <div className="mt-5 rounded-lg border border-gray-200 p-4 text-sm">
              <h3 className="font-semibold text-gray-900">Submission</h3>
              {notSubmitted(open.h) ? (
                <p className="mt-1 text-gray-500">Not submitted yet.</p>
              ) : (
                <dl className="mt-2 grid grid-cols-2 gap-3">
                  <div><dt className="text-xs text-gray-500">Submitted</dt><dd className="font-medium">{formatDateTime(open.h.submission?.submitted_at, calendar?.school_timezone)}</dd></div>
                  <div><dt className="text-xs text-gray-500">Marks</dt><dd className="font-medium">{open.h.submission?.marks != null ? `${open.h.submission.marks}${open.h.max_marks ? ` / ${open.h.max_marks}` : ""}` : "Not evaluated yet"}</dd></div>
                  {open.h.submission?.feedback && (
                    <div className="col-span-2"><dt className="text-xs text-gray-500">Teacher feedback</dt><dd className="whitespace-pre-wrap">{open.h.submission.feedback}</dd></div>
                  )}
                </dl>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
