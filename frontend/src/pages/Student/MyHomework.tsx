import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  Search,
  Send,
  UserRound,
  X,
  AlertCircle,
} from "lucide-react";

import StudentAcademicRequest from "../../components/student/StudentAcademicRequest";
import { loadStudentHomework, submitStudentHomework, type HomeworkRecord, type Submission } from "../../../api/student/studentHomeworkApi";
import { ApiError } from "../../../api/common/apiClient";
import { SCHOOL_SESSION_CHANGED } from "../../utils/schoolAuth";

type HomeworkStatus = "Pending" | "Submitted" | "Overdue" | "Closed" | "Evaluated";

type Homework = {
  id: string;
  title: string;
  subject: string;
  teacher: string;
  assignedDate: string;
  dueDate: string | null;
  instructions: string;
  status: HomeworkStatus;
  marks?: number;
  feedback?: string;
  submittedAnswer?: string;
  submittedAt?: string;
};

type FilterType = "All" | HomeworkStatus;

function today(): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  return ["year", "month", "day"].map(type => parts.find(p => p.type === type)?.value ?? "").join("-");
}
function formatDate(value: string | null): string {
  if (!value) return "Not set";
  const date = new Date(value.slice(0, 10) + "T00:00:00Z");
  return Number.isNaN(date.getTime()) ? "Not set" : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
function withSubmission(item: Homework, submission: Submission): Homework {
  return { ...item, status: submission.status === "evaluated" ? "Evaluated" : "Submitted", submittedAnswer: submission.submission_text ?? undefined, submittedAt: submission.submitted_at ?? undefined, marks: submission.marks == null ? undefined : Number(submission.marks), feedback: submission.feedback ?? undefined };
}
function mapHomework(row: HomeworkRecord): Homework {
  const item: Homework = { id: row.id, title: row.title, subject: row.subjects?.name ?? "Subject not recorded", teacher: [row.staff?.first_name, row.staff?.last_name].filter(Boolean).join(" ") || "Teacher not recorded", assignedDate: row.assigned_date, dueDate: row.due_date, instructions: row.instructions ?? "No instructions provided.", status: row.status === "published" ? "Pending" : "Closed" };
  if (row.submission && ["submitted", "evaluated"].includes(row.submission.status)) return withSubmission(item, row.submission);
  return item;
}
function getEffectiveStatus(homework: Homework): HomeworkStatus {
  if (homework.status !== "Pending") return homework.status;
  return homework.dueDate && homework.dueDate.slice(0, 10) < today() ? "Overdue" : "Pending";
}
function isSubmitted(status: HomeworkStatus) { return status === "Submitted" || status === "Evaluated"; }

function statusStyles(status: HomeworkStatus): string {
  switch (status) {
    case "Evaluated":
    case "Submitted":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "Closed":
      return "bg-gray-100 text-gray-700 ring-gray-200";
    case "Overdue":
      return "bg-red-50 text-red-700 ring-red-200";
    default:
      return "bg-amber-50 text-amber-700 ring-amber-200";
  }
}

export default function MyHomework() {
  const [version, setVersion] = useState(0);
  return <StudentAcademicRequest key={version} load={loadStudentHomework} label="Loading homework...">
    {data => data.unavailable ? <div className="m-6 rounded-xl bg-white p-6">No active academic year or enrollment found.</div> : <HomeworkBody rows={data.rows} refresh={() => setVersion(v => v + 1)} />}
  </StudentAcademicRequest>;
}
function HomeworkBody({ rows, refresh }: { rows: readonly HomeworkRecord[]; refresh: () => void }) {
  const [homeworkList, setHomeworkList] = useState<Homework[]>(() => rows.map(mapHomework));
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const inFlight = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    const invalidate = () => { active.current = false; };
    const storage = (event: StorageEvent) => { if (event.key === null || event.key === "logged_in_user" || event.key === "role" || (event.key === "token" && !event.newValue)) invalidate(); };
    window.addEventListener(SCHOOL_SESSION_CHANGED, invalidate);
    window.addEventListener("storage", storage);
    return () => { invalidate(); window.removeEventListener(SCHOOL_SESSION_CHANGED, invalidate); window.removeEventListener("storage", storage); };
  }, []);
  const [activeFilter, setActiveFilter] = useState<FilterType>("All");
  const [search, setSearch] = useState("");
  const [selectedHomework, setSelectedHomework] =
    useState<Homework | null>(null);
  const [answer, setAnswer] = useState("");
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const homeworkWithStatus = useMemo(
    () =>
      homeworkList.map((item) => ({
        ...item,
        status: getEffectiveStatus(item),
      })),
    [homeworkList]
  );

  const counts = useMemo(() => {
    const all = homeworkWithStatus.length;
    const pending = homeworkWithStatus.filter(
      (item) => item.status === "Pending"
    ).length;
    const submitted = homeworkWithStatus.filter(
      (item) => isSubmitted(item.status)
    ).length;
    const overdue = homeworkWithStatus.filter(
      (item) => item.status === "Overdue"
    ).length;

    return { all, pending, submitted, overdue };
  }, [homeworkWithStatus]);

  const filteredHomework = homeworkWithStatus.filter((item) => {
    const matchesFilter =
      activeFilter === "All" || (activeFilter === "Submitted" ? isSubmitted(item.status) : item.status === activeFilter);

    const searchText =
      `${item.title} ${item.subject} ${item.teacher}`.toLowerCase();

    return matchesFilter && searchText.includes(search.toLowerCase());
  });

  function openHomework(homework: Homework) {
    setSelectedHomework(homework);
    setAnswer(homework.submittedAnswer ?? "");
    setFormError(uncertain ? "Refresh homework to verify the previous submission before trying again." : "");
    setSuccessMessage("");
  }

  function closeHomework() {
    if (inFlight.current) return;
    setSelectedHomework(null);
    setFormError("");
    setSuccessMessage("");
  }

  async function handleSubmit() {
    if (!selectedHomework || inFlight.current || uncertain || !active.current) return;
    if (getEffectiveStatus(selectedHomework) !== "Pending") { setFormError("This assignment is not open for submission."); return; }
    if (!answer.trim() || answer.trim().length > 20000) { setFormError("Enter an answer of 1–20000 characters."); return; }
    const id = selectedHomework.id;
    const session = localStorage.getItem("logged_in_user");
    const sameSession = () => active.current && session === localStorage.getItem("logged_in_user");
    inFlight.current = true;
    setBusy(true);
    setFormError("");
    try {
      const submission = await submitStudentHomework(id, answer);
      if (!sameSession()) return;
      setHomeworkList(previous => previous.map(item => item.id === id ? withSubmission(item, submission) : item));
      setSelectedHomework(previous => previous?.id === id ? withSubmission(previous, submission) : previous);
      setSuccessMessage("Homework submitted successfully.");
    } catch (error) {
      if (!sameSession()) return;
      setUncertain(true);
      if (error instanceof ApiError && [401, 403].includes(error.status)) { refresh(); return; }
      setFormError("Submission could not be confirmed. Refresh homework to check the server before trying again.");
    } finally {
      inFlight.current = false;
      if (sameSession()) setBusy(false);
    }
  }

  const filters: { label: FilterType; count: number }[] = [
    { label: "All", count: counts.all },
    { label: "Pending", count: counts.pending },
    { label: "Submitted", count: counts.submitted },
    { label: "Overdue", count: counts.overdue },
  ];

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Page heading */}
        <div>
          <button type="button" disabled={busy} onClick={refresh} className="float-right rounded-lg border bg-white px-4 py-2 text-sm disabled:opacity-50">Refresh</button>
          <h1 className="text-2xl font-bold text-gray-900">
            My Homework
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            View your assignments, track deadlines, and submit your work.
          </p>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <SummaryCard
            icon={<BookOpen size={21} />}
            label="Total Homework"
            value={counts.all}
            iconClass="bg-blue-50 text-blue-600"
          />
          <SummaryCard
            icon={<Clock size={21} />}
            label="Pending"
            value={counts.pending}
            iconClass="bg-amber-50 text-amber-600"
          />
          <SummaryCard
            icon={<CheckCircle2 size={21} />}
            label="Submitted"
            value={counts.submitted}
            iconClass="bg-emerald-50 text-emerald-600"
          />
          <SummaryCard
            icon={<AlertCircle size={21} />}
            label="Overdue"
            value={counts.overdue}
            iconClass="bg-red-50 text-red-600"
          />
        </div>

        {/* Search and filters */}
        <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
          <div className="relative max-w-md">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search homework or subjects..."
              aria-label="Search homework"
              className="w-full rounded-lg border border-gray-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {filters.map((filter) => (
              <button
                key={filter.label}
                type="button"
                onClick={() => setActiveFilter(filter.label)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                  activeFilter === filter.label
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {filter.label}
                <span className="ml-2 opacity-80">{filter.count}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Homework list */}
        <div className="space-y-4">
          {filteredHomework.map((homework) => (
            <HomeworkCard
              key={homework.id}
              homework={homework}
              onView={() => openHomework(homework)}
            />
          ))}

          {filteredHomework.length === 0 && (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
              <FileText
                size={36}
                className="mx-auto text-gray-400"
              />
              <h2 className="mt-3 font-semibold text-gray-900">
                No homework found
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Try another filter or search term.
              </p>
            </div>
          )}
        </div>

        
      </div>

      {/* Homework details and submission modal */}
      {selectedHomework && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4"
          onClick={closeHomework}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="homework-dialog-title"
            className="my-8 w-full max-w-2xl rounded-2xl bg-white shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-gray-100 p-5 sm:p-6">
              <div>
                <p className="text-sm font-medium text-blue-600">
                  {selectedHomework.subject}
                </p>
                <h2
                  id="homework-dialog-title"
                  className="mt-1 text-xl font-bold text-gray-900"
                >
                  {selectedHomework.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeHomework}
                aria-label="Close homework details"
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-3">
                <StatusBadge
                  status={getEffectiveStatus(selectedHomework)}
                />
                <span className="flex items-center gap-1.5 text-sm text-gray-500">
                  <CalendarDays size={16} />
                  Due {formatDate(selectedHomework.dueDate)}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 rounded-xl bg-gray-50 p-4 sm:grid-cols-2">
                <InfoItem
                  icon={<UserRound size={17} />}
                  label="Assigned by"
                  value={selectedHomework.teacher}
                />
                <InfoItem
                  icon={<CalendarDays size={17} />}
                  label="Assigned on"
                  value={formatDate(selectedHomework.assignedDate)}
                />
              </div>

              <div>
                <h3 className="font-semibold text-gray-900">
                  Instructions
                </h3>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-600">
                  {selectedHomework.instructions}
                </p>
              </div>

              {isSubmitted(selectedHomework.status) ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="flex items-center gap-2 font-semibold text-emerald-800">
                    <CheckCircle2 size={20} />
                    {selectedHomework.status === "Evaluated" ? "Homework evaluated" : "Homework submitted"}
                  </div>
                  <p className="mt-2 text-sm text-emerald-800">
                    Submitted on{" "}
                    {selectedHomework.submittedAt
                      ? formatDate(selectedHomework.submittedAt)
                      : "a previous date"}
                  </p>

                  {selectedHomework.submittedAnswer && (
                    <div className="mt-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                        Your answer
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">
                        {selectedHomework.submittedAnswer}
                      </p>
                    </div>
                  )}

                  {selectedHomework.marks !== undefined && (
                    <p className="mt-3 text-sm font-medium text-emerald-800">
                      Marks: {selectedHomework.marks}
                    </p>
                  )}

                  {selectedHomework.feedback && (
                    <p className="mt-2 text-sm text-emerald-800">
                      Teacher feedback: {selectedHomework.feedback}
                    </p>
                  )}
                </div>
              ) : getEffectiveStatus(selectedHomework) !== "Pending" ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                  <p className="font-semibold text-red-800">
                    {getEffectiveStatus(selectedHomework) === "Closed" ? "Assignment closed" : "Submission deadline has passed"}
                  </p>
                  <p className="mt-1 text-sm text-red-700">
                    Contact your teacher to ask whether a late submission is
                    allowed.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="homework-answer"
                      className="block text-sm font-semibold text-gray-800"
                    >
                      Your answer
                    </label>
                    <textarea
                      id="homework-answer"
                      value={answer}
                      onChange={(event) => setAnswer(event.target.value)}
                      rows={5}
                      maxLength={20000}
                      disabled={busy || uncertain}
                      placeholder="Type your answer here..."
                      className="mt-2 w-full rounded-lg border border-gray-200 p-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <p className="text-xs text-gray-500">Text submissions only. File upload is not supported by the current homework API.</p>
                  {uncertain && <button type="button" onClick={refresh} className="rounded-lg border px-4 py-2 text-sm">Refresh to check submission</button>}

                  {formError && (
                    <p role="alert" className="text-sm text-red-600">
                      {formError}
                    </p>
                  )}

                  {successMessage && (
                    <p
                      role="status"
                      className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700"
                    >
                      {successMessage}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={busy || uncertain}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-700"
                  >
                    <Send size={17} />
                    {busy ? "Submitting..." : "Submit Homework"}
                  </button>
                </div>
              )}

              {successMessage &&
                !isSubmitted(selectedHomework.status) && (
                  <p role="status" className="text-sm text-emerald-700">
                    {successMessage}
                  </p>
                )}

              <button
                type="button"
                onClick={closeHomework}
                className="w-full rounded-lg border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  iconClass,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  iconClass: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
      <div className={`rounded-lg p-3 ${iconClass}`}>{icon}</div>
      <div className="min-w-0">
        <p className="text-xs text-gray-500 sm:text-sm">{label}</p>
        <p className="mt-1 text-2xl font-bold text-gray-900">{value}</p>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: HomeworkStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${statusStyles(status)}`}
    >
      {status}
    </span>
  );
}

function HomeworkCard({
  homework,
  onView,
}: {
  homework: Homework;
  onView: () => void;
}) {
  const status = getEffectiveStatus(homework);

  return (
    <article className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-3">
          <div className="h-fit rounded-lg bg-blue-50 p-3 text-blue-600">
            <FileText size={23} />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                {homework.subject}
              </span>
              <StatusBadge status={status} />
            </div>

            <h2 className="mt-2 text-base font-bold text-gray-900 sm:text-lg">
              {homework.title}
            </h2>

            <p className="mt-2 flex items-center gap-2 text-sm text-gray-500">
              <UserRound size={15} />
              {homework.teacher}
            </p>

            <p className="mt-3 line-clamp-2 text-sm leading-6 text-gray-600">
              {homework.instructions}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-3 sm:items-end">
          <div className="text-sm">
            <p className="text-xs text-gray-400">Due date</p>
            <p
              className={`mt-1 flex items-center gap-1.5 font-semibold ${
                status === "Overdue" ? "text-red-600" : "text-gray-700"
              }`}
            >
              <CalendarDays size={15} />
              {formatDate(homework.dueDate)}
            </p>
          </div>

          <button
            type="button"
            onClick={onView}
            className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            {isSubmitted(status) ? "View Submission" : status === "Pending" ? "View / Submit" : "View Details"}
          </button>
        </div>
      </div>
    </article>
  );
}

function InfoItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 text-gray-400">{icon}</span>
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="mt-1 text-sm font-medium text-gray-800">{value}</p>
      </div>
    </div>
  );
}