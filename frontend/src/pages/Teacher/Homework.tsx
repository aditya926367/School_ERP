import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Plus,
  Search,
  CalendarDays,
  Clock3,
  Users,
  FileText,
  Pencil,
  Trash2,
  X,
  ClipboardList,
  CheckCircle2,
  AlertCircle,
  Send,
  Lock,
  Eye,
  RefreshCw,
  Loader2,
  FileEdit,
} from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import { getMyClasses, type MyClass } from "../../../api/teacherPortalApi";
import {
  createHomework,
  deleteHomework,
  evaluateSubmission,
  getHomeworkList,
  getSubmissions,
  updateHomework,
  updateHomeworkStatus,
  type Homework,
  type HomeworkUpdate,
  type SubmissionRecord,
  type SubmissionsData,
} from "../../../api/homeworkApi";

// What the teacher sees: draft / published / closed, plus "overdue" for
// published homework whose due date has passed
type ViewStatus = "Draft" | "Published" | "Overdue" | "Closed";

const statusStyles: Record<ViewStatus, string> = {
  Draft: "border-slate-200 bg-slate-50 text-slate-700",
  Published: "border-blue-200 bg-blue-50 text-blue-700",
  Overdue: "border-red-200 bg-red-50 text-red-700",
  Closed: "border-emerald-200 bg-emerald-50 text-emerald-700",
};

// Local date as "YYYY-MM-DD"
function todayDay() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function day(value: string | null) {
  return value ? value.slice(0, 10) : "";
}

function formatDay(value: string | null) {
  if (!value) return "No due date";
  return new Date(`${day(value)}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function viewStatus(item: Homework): ViewStatus {
  if (item.status === "draft") return "Draft";
  if (item.status === "closed") return "Closed";
  return item.due_date && day(item.due_date) < todayDay() ? "Overdue" : "Published";
}

// "1" + "B" -> "Class 1-B"
function classLabel(className: string, sectionName: string) {
  const name = /^class\b/i.test(className) ? className : `Class ${className}`;
  return `${name}-${sectionName}`;
}

function homeworkClass(item: Homework) {
  return classLabel(item.sections.classes.name, item.sections.name);
}

function errorText(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

const emptyForm = {
  target: "", // "sectionId|subjectId"
  title: "",
  instructions: "",
  assignedDate: todayDay(),
  dueDate: "",
  maxMarks: "",
};

type Loaded = {
  key: number;
  yearId: string | null;
  yearName: string | null;
  targets: MyClass[];
  homework: Homework[];
  total: number;
  error: string | null;
};

type Notice = { tone: "success" | "error"; text: string } | null;

export default function TeacherHomework() {
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Homework | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [viewing, setViewing] = useState<Homework | null>(null);

  // 1) the teacher's classes (gives the academic year + class/subject options)
  // 2) their homework for that year
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const classes = await getMyClasses();
        const year = classes.academic_year;
        const list = year ? await getHomeworkList(year.id) : null;
        if (cancelled) return;
        setLoaded({
          key: reloadKey,
          yearId: year?.id ?? null,
          yearName: year?.name ?? null,
          targets: classes.classes.filter((c) => c.subject_id),
          homework: list?.homework ?? [],
          total: list?.pagination.total ?? 0,
          error: null,
        });
      } catch (err) {
        if (cancelled) return;
        setLoaded((prev) => ({
          key: reloadKey,
          yearId: prev?.yearId ?? null,
          yearName: prev?.yearName ?? null,
          targets: prev?.targets ?? [],
          homework: prev?.homework ?? [],
          total: prev?.total ?? 0,
          error: errorText(err, "Could not load homework"),
        }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const loading = loaded?.key !== reloadKey;
  const homework = useMemo(() => loaded?.homework ?? [], [loaded]);
  const targets = useMemo(() => loaded?.targets ?? [], [loaded]);
  const reload = () => setReloadKey((k) => k + 1);

  const classOptions = useMemo(() => {
    const map = new Map<string, string>();
    homework.forEach((h) => map.set(h.section_id, homeworkClass(h)));
    targets.forEach((t) => map.set(t.section_id, classLabel(t.class_name, t.section_name)));
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [homework, targets]);

  const subjectOptions = useMemo(() => {
    const map = new Map<string, string>();
    homework.forEach((h) => map.set(h.subject_id, h.subjects.name));
    targets.forEach((t) => t.subject_id && map.set(t.subject_id, t.subject_name ?? ""));
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [homework, targets]);

  const filteredHomework = useMemo(() => {
    const query = search.trim().toLowerCase();

    return homework.filter((item) => {
      const matchesSearch =
        !query ||
        `${item.title} ${item.instructions ?? ""} ${item.subjects.name} ${homeworkClass(item)}`
          .toLowerCase()
          .includes(query);
      const matchesClass = classFilter === "all" || item.section_id === classFilter;
      const matchesSubject = subjectFilter === "all" || item.subject_id === subjectFilter;
      const matchesStatus = statusFilter === "all" || viewStatus(item) === statusFilter;
      return matchesSearch && matchesClass && matchesSubject && matchesStatus;
    });
  }, [homework, search, classFilter, subjectFilter, statusFilter]);

  const stats = useMemo(() => ({
    total: homework.length,
    published: homework.filter((item) => viewStatus(item) === "Published").length,
    drafts: homework.filter((item) => item.status === "draft").length,
    closed: homework.filter((item) => item.status === "closed").length,
    overdue: homework.filter((item) => viewStatus(item) === "Overdue").length,
  }), [homework]);

  const openCreateModal = () => {
    setEditing(null);
    setForm({ ...emptyForm, assignedDate: todayDay(), target: targets.length === 1 ? `${targets[0].section_id}|${targets[0].subject_id}` : "" });
    setFormError("");
    setShowModal(true);
  };

  const openEditModal = (item: Homework) => {
    setEditing(item);
    setForm({
      target: `${item.section_id}|${item.subject_id}`,
      title: item.title,
      instructions: item.instructions ?? "",
      assignedDate: day(item.assigned_date),
      dueDate: day(item.due_date),
      maxMarks: item.max_marks === null ? "" : String(Number(item.max_marks)),
    });
    setFormError("");
    setShowModal(true);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const publish = submitter?.value === "publish";

    if (form.dueDate && form.dueDate < form.assignedDate) {
      setFormError("Due date cannot be earlier than the assigned date.");
      return;
    }

    const maxMarks = form.maxMarks.trim() === "" ? null : Number(form.maxMarks);
    if (maxMarks !== null && (!Number.isFinite(maxMarks) || maxMarks <= 0)) {
      setFormError("Max marks must be a number above 0, or left empty.");
      return;
    }

    setSaving(true);
    setFormError("");

    try {
      if (editing) {
        // Send only what changed: the backend refuses date/marks changes after submissions
        const changes: HomeworkUpdate = {};
        if (form.title.trim() !== editing.title) changes.title = form.title.trim();
        if (form.instructions.trim() !== (editing.instructions ?? "")) changes.instructions = form.instructions.trim() || null;
        if (form.assignedDate !== day(editing.assigned_date)) changes.assigned_date = form.assignedDate;
        if (form.dueDate !== day(editing.due_date)) changes.due_date = form.dueDate || null;
        const oldMax = editing.max_marks === null ? null : Number(editing.max_marks);
        if (maxMarks !== oldMax) changes.max_marks = maxMarks;

        if (Object.keys(changes).length > 0) await updateHomework(editing.id, changes);
        setNotice({ tone: "success", text: "Homework updated." });
      } else {
        const [sectionId, subjectId] = form.target.split("|");
        if (!loaded?.yearId || !sectionId || !subjectId) {
          setFormError("Choose a class and subject.");
          setSaving(false);
          return;
        }
        await createHomework({
          academic_year_id: loaded.yearId,
          section_id: sectionId,
          subject_id: subjectId,
          title: form.title.trim(),
          instructions: form.instructions.trim() || null,
          assigned_date: form.assignedDate,
          due_date: form.dueDate || null,
          max_marks: maxMarks,
          status: publish ? "published" : "draft",
        });
        setNotice({
          tone: "success",
          text: publish ? "Homework assigned and published to students." : "Homework saved as draft.",
        });
      }

      setShowModal(false);
      setEditing(null);
      reload();
    } catch (err) {
      setFormError(errorText(err, "Could not save homework"));
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (item: Homework, action: () => Promise<unknown>, success: string) => {
    setBusyId(item.id);
    setNotice(null);
    try {
      await action();
      setNotice({ tone: "success", text: success });
      reload();
    } catch (err) {
      setNotice({ tone: "error", text: errorText(err, "Action failed") });
    } finally {
      setBusyId(null);
    }
  };

  const publishHomework = (item: Homework) =>
    runAction(item, () => updateHomeworkStatus(item.id, "published"), `"${item.title}" published to students.`);

  const closeHomework = (item: Homework) => {
    if (!window.confirm(`Close "${item.title}"? Students can no longer submit, and it cannot be edited.`)) return;
    runAction(item, () => updateHomeworkStatus(item.id, "closed"), `"${item.title}" closed.`);
  };

  const removeHomework = (item: Homework) => {
    if (!window.confirm(`Delete "${item.title}"? This action cannot be undone.`)) return;
    runAction(item, () => deleteHomework(item.id), "Homework deleted.");
  };

  // Full-page loader (same as the dashboard) on the first load
  if (!loaded) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading homework" />
      </div>
    );
  }

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50 disabled:text-slate-500";

  const noClasses = targets.length === 0;

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-600">
              <BookOpen size={18} />
              Teacher Portal
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Homework Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Create assignments, manage deadlines, and track submissions
              {loaded.yearName ? ` (${loaded.yearName})` : ""}.
            </p>
          </div>

          <button
            onClick={openCreateModal}
            disabled={noClasses || !loaded.yearId}
            title={noClasses ? "No subject is assigned to you yet" : undefined}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#27348b] px-4 py-3 text-sm font-semibold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={18} />
            Assign Homework
          </button>
        </div>

        {noClasses && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            No subject is assigned to you for this year, so you cannot assign homework yet. Ask the admin to map you on Class-Subject-Teacher.
          </div>
        )}

        {notice && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              notice.tone === "success"
                ? "border-indigo-100 bg-indigo-50 text-indigo-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {notice.text}
            <button onClick={() => setNotice(null)} aria-label="Dismiss" className="rounded p-1 hover:bg-white/60">
              <X size={15} />
            </button>
          </div>
        )}

        {loaded.error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span className="flex items-center gap-2">
              <AlertCircle size={17} />
              {loaded.error}
            </span>
            <button
              onClick={reload}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
            >
              <RefreshCw size={14} />
              Try again
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard title="Total Assignments" value={stats.total} icon={<ClipboardList size={20} />} tone="indigo" />
          <StatCard title="Published" value={stats.published} icon={<Clock3 size={20} />} tone="blue" hint={stats.overdue ? `+ ${stats.overdue} past due` : undefined} />
          <StatCard title="Drafts" value={stats.drafts} icon={<FileEdit size={20} />} tone="amber" hint="Not visible to students" />
          <StatCard title="Closed" value={stats.closed} icon={<CheckCircle2 size={20} />} tone="green" />
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="mb-4 text-lg font-bold text-slate-900">Find Homework</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="relative">
              <label htmlFor="homework-search" className="mb-2 block text-sm font-medium text-slate-700">
                Search
              </label>
              <Search size={17} className="absolute left-3 top-[43px] text-slate-400" />
              <input
                id="homework-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Title, subject or class"
                className="w-full rounded-xl border border-slate-200 py-3 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label htmlFor="homework-class" className="mb-2 block text-sm font-medium text-slate-700">
                Class
              </label>
              <select id="homework-class" value={classFilter} onChange={(event) => setClassFilter(event.target.value)} className={inputClass}>
                <option value="all">All Classes</option>
                {classOptions.map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="homework-subject" className="mb-2 block text-sm font-medium text-slate-700">
                Subject
              </label>
              <select id="homework-subject" value={subjectFilter} onChange={(event) => setSubjectFilter(event.target.value)} className={`${inputClass} capitalize`}>
                <option value="all">All Subjects</option>
                {subjectOptions.map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="homework-status" className="mb-2 block text-sm font-medium text-slate-700">
                Status
              </label>
              <select id="homework-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={inputClass}>
                <option value="all">All Statuses</option>
                <option value="Draft">Draft</option>
                <option value="Published">Published</option>
                <option value="Overdue">Overdue</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
          </div>
        </section>

        <section>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Assignments</h2>
              <p className="mt-1 text-sm text-slate-500">
                {filteredHomework.length} assignment(s) found
                {loaded.total > homework.length ? ` · showing the latest ${homework.length} of ${loaded.total}` : ""}
              </p>
            </div>
            {loading && <Loader2 size={18} className="animate-spin text-indigo-500" aria-label="Refreshing" />}
          </div>

          {filteredHomework.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
              <Search size={32} className="mx-auto mb-3 text-slate-300" />
              <p className="font-semibold text-slate-700">No homework found</p>
              <p className="mt-1 text-sm text-slate-500">
                {homework.length === 0
                  ? "Click Assign Homework to create your first assignment."
                  : "Try changing the filters."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredHomework.map((item) => {
                const status = viewStatus(item);
                const strength = item.submission_stats?.total_students ?? 0;
                const submitted = item.submission_stats?.submitted ?? 0;
                const submissionPercentage = strength ? Math.round((submitted / strength) * 100) : 0;
                const busy = busyId === item.id;

                return (
                  <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md sm:p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                          <BookOpen size={23} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-slate-900">{item.title}</h3>
                          <p className="mt-1 text-sm capitalize text-slate-500">
                            {item.subjects.name} · {homeworkClass(item)}
                          </p>
                        </div>
                      </div>

                      <span className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${statusStyles[status]}`}>
                        {status}
                      </span>
                    </div>

                    <p className="mt-4 whitespace-pre-line text-sm leading-6 text-slate-600">
                      {item.instructions || <span className="text-slate-400">No instructions added.</span>}
                    </p>

                    <div className="mt-5 grid grid-cols-2 gap-3">
                      <InfoItem icon={<CalendarDays size={16} />} label="Assigned" value={formatDay(item.assigned_date)} />
                      <InfoItem icon={<Clock3 size={16} />} label="Due Date" value={formatDay(item.due_date)} />
                      <InfoItem icon={<Users size={16} />} label="Class Strength" value={`${strength} students`} />
                      <InfoItem
                        icon={<FileText size={16} />}
                        label={item.max_marks === null ? "Submissions" : `Submissions · Max ${Number(item.max_marks)} marks`}
                        value={item.status === "draft" ? "Not published yet" : `${submitted}/${strength}`}
                      />
                    </div>

                    {item.status !== "draft" && (
                      <div className="mt-5">
                        <div className="mb-2 flex justify-between text-xs">
                          <span className="font-medium text-slate-500">
                            Submission progress
                            {item.submission_stats?.evaluated ? ` · ${item.submission_stats.evaluated} checked` : ""}
                          </span>
                          <span className="font-bold text-slate-700">{submissionPercentage}%</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${submissionPercentage}%` }} />
                        </div>
                      </div>
                    )}

                    <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
                      {item.status !== "draft" && (
                        <ActionButton onClick={() => setViewing(item)} icon={<Eye size={15} />} label="Submissions" />
                      )}
                      {item.status !== "closed" && (
                        <ActionButton onClick={() => openEditModal(item)} icon={<Pencil size={15} />} label="Edit" disabled={busy} />
                      )}
                      {item.status === "draft" && (
                        <>
                          <ActionButton onClick={() => removeHomework(item)} icon={<Trash2 size={15} />} label="Delete" tone="red" disabled={busy} />
                          <ActionButton onClick={() => publishHomework(item)} icon={busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} label="Publish" tone="primary" disabled={busy} />
                        </>
                      )}
                      {item.status === "published" && (
                        <ActionButton onClick={() => closeHomework(item)} icon={busy ? <Loader2 size={15} className="animate-spin" /> : <Lock size={15} />} label="Close" disabled={busy} />
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {showModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !saving) setShowModal(false);
            }}
          >
            <div role="dialog" aria-modal="true" aria-labelledby="homework-modal-title" className="my-6 w-full max-w-2xl rounded-2xl bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
                <div>
                  <h2 id="homework-modal-title" className="text-lg font-bold text-slate-900">
                    {editing ? "Edit Homework" : "Assign New Homework"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {editing
                      ? "Class and subject cannot be changed after creating."
                      : "Save as draft to finish later, or publish so students see it now."}
                  </p>
                </div>
                <button onClick={() => setShowModal(false)} disabled={saving} aria-label="Close dialog" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
                <div>
                  <label htmlFor="hw-target" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Class & Subject *
                  </label>
                  <select
                    id="hw-target"
                    required
                    disabled={Boolean(editing)}
                    value={form.target}
                    onChange={(event) => setForm({ ...form, target: event.target.value })}
                    className={`${inputClass} capitalize`}
                  >
                    <option value="">Select class & subject</option>
                    {editing && !targets.some((t) => `${t.section_id}|${t.subject_id}` === form.target) && (
                      <option value={form.target}>
                        {homeworkClass(editing)} · {editing.subjects.name}
                      </option>
                    )}
                    {targets.map((t) => (
                      <option key={t.key} value={`${t.section_id}|${t.subject_id}`}>
                        {classLabel(t.class_name, t.section_name)} · {t.subject_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="hw-title" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Homework Title *
                  </label>
                  <input
                    id="hw-title"
                    required
                    maxLength={180}
                    value={form.title}
                    onChange={(event) => setForm({ ...form, title: event.target.value })}
                    placeholder="Enter homework title"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="hw-description" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Instructions
                  </label>
                  <textarea
                    id="hw-description"
                    rows={3}
                    maxLength={10000}
                    value={form.instructions}
                    onChange={(event) => setForm({ ...form, instructions: event.target.value })}
                    placeholder="Explain the homework task..."
                    className={`${inputClass} resize-y`}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="hw-assigned-date" className="mb-1.5 block text-sm font-medium text-slate-700">
                      Assigned Date *
                    </label>
                    <input
                      id="hw-assigned-date"
                      type="date"
                      required
                      value={form.assignedDate}
                      onChange={(event) => setForm({ ...form, assignedDate: event.target.value })}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="hw-due-date" className="mb-1.5 block text-sm font-medium text-slate-700">
                      Due Date
                    </label>
                    <input
                      id="hw-due-date"
                      type="date"
                      min={form.assignedDate}
                      value={form.dueDate}
                      onChange={(event) => setForm({ ...form, dueDate: event.target.value })}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="hw-max-marks" className="mb-1.5 block text-sm font-medium text-slate-700">
                      Max Marks
                    </label>
                    <input
                      id="hw-max-marks"
                      type="number"
                      min={1}
                      step="0.5"
                      value={form.maxMarks}
                      onChange={(event) => setForm({ ...form, maxMarks: event.target.value })}
                      placeholder="Optional"
                      className={inputClass}
                    />
                  </div>
                </div>

                <p className="text-xs text-slate-500">
                  Leave Max Marks empty for feedback-only homework. Assigned date and max marks cannot change once students submit.
                </p>

                {formError && (
                  <p className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                    <AlertCircle size={16} />
                    {formError}
                  </p>
                )}

                <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-4 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    disabled={saving}
                    className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  {editing ? (
                    <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60">
                      {saving && <Loader2 size={16} className="animate-spin" />}
                      Save Changes
                    </button>
                  ) : (
                    <>
                      <button type="submit" value="draft" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 px-5 py-3 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60">
                        {saving && <Loader2 size={16} className="animate-spin" />}
                        Save as Draft
                      </button>
                      <button type="submit" value="publish" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60">
                        {saving && <Loader2 size={16} className="animate-spin" />}
                        Assign & Publish
                      </button>
                    </>
                  )}
                </div>
              </form>
            </div>
          </div>
        )}

        {viewing && (
          <SubmissionsModal
            homework={viewing}
            onClose={() => setViewing(null)}
            onChanged={reload}
          />
        )}
      </div>
    </div>
  );
}

// Students of the section with their submission; check submitted work here
function SubmissionsModal({
  homework,
  onClose,
  onChanged,
}: {
  homework: Homework;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<{ key: number; data: SubmissionsData | null; error: string | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    getSubmissions(homework.id)
      .then((data) => !cancelled && setLoaded({ key: reloadKey, data, error: null }))
      .catch((err) => !cancelled && setLoaded({ key: reloadKey, data: null, error: errorText(err, "Could not load submissions") }));
    return () => {
      cancelled = true;
    };
  }, [homework.id, reloadKey]);

  const loading = loaded?.key !== reloadKey;
  const data = loaded?.data ?? null;
  const maxMarks = homework.max_marks === null ? null : Number(homework.max_marks);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="submissions-title" className="my-6 w-full max-w-4xl rounded-2xl bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 id="submissions-title" className="text-lg font-bold text-slate-900">{homework.title}</h2>
            <p className="mt-1 text-sm capitalize text-slate-500">
              {homework.subjects.name} · {homeworkClass(homework)}
              {maxMarks !== null ? ` · Max ${maxMarks} marks` : " · Feedback only"}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close submissions" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
            <X size={20} />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          {loading && !data ? (
            <DotsLoader block label="Loading submissions" />
          ) : loaded?.error ? (
            <div className="py-8 text-center">
              <p className="text-sm text-red-600">{loaded.error}</p>
              <button onClick={() => setReloadKey((k) => k + 1)} className="mt-3 text-sm font-semibold text-indigo-600 hover:underline">
                Try again
              </button>
            </div>
          ) : data ? (
            <>
              <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <MiniStat label="Students" value={data.total_students} />
                <MiniStat label="Not submitted" value={data.pending} />
                <MiniStat label="To check" value={data.submitted} />
                <MiniStat label="Checked" value={data.evaluated} />
              </div>

              {data.records.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No students are enrolled in this class.</p>
              ) : (
                <div className="space-y-3">
                  {data.records.map((record) => (
                    <SubmissionRow
                      key={record.student.id}
                      homework={homework}
                      record={record}
                      maxMarks={maxMarks}
                      onSaved={() => {
                        setReloadKey((k) => k + 1);
                        onChanged();
                      }}
                    />
                  ))}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function SubmissionRow({
  homework,
  record,
  maxMarks,
  onSaved,
}: {
  homework: Homework;
  record: SubmissionRecord;
  maxMarks: number | null;
  onSaved: () => void;
}) {
  const submission = record.submission;
  const [marks, setMarks] = useState(submission?.marks == null ? "" : String(Number(submission.marks)));
  const [feedback, setFeedback] = useState(submission?.feedback ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const name = [record.student.first_name, record.student.last_name].filter(Boolean).join(" ");
  const canCheck = Boolean(submission?.submitted_at) && (record.status === "submitted" || record.status === "evaluated");

  const save = async () => {
    const marksValue = marks.trim() === "" ? null : Number(marks);
    if (marksValue !== null && (!Number.isFinite(marksValue) || marksValue < 0 || (maxMarks !== null && marksValue > maxMarks))) {
      setError(`Marks must be between 0 and ${maxMarks}.`);
      return;
    }
    if (marksValue === null && !feedback.trim()) {
      setError("Enter marks or feedback.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await evaluateSubmission(homework.id, submission!.id, {
        ...(maxMarks !== null ? { marks: marksValue } : {}),
        feedback: feedback.trim() || null,
      });
      onSaved();
    } catch (err) {
      setError(errorText(err, "Could not save"));
    } finally {
      setSaving(false);
    }
  };

  const badge =
    record.status === "evaluated"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : record.status === "submitted"
        ? "border-blue-200 bg-blue-50 text-blue-700"
        : "border-slate-200 bg-slate-50 text-slate-600";

  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold capitalize text-slate-900">{name}</p>
          <p className="text-xs text-slate-500">
            Roll {record.roll_no ?? "--"} · {record.student.admission_no}
            {submission?.submitted_at ? ` · Submitted ${new Date(submission.submitted_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}` : ""}
          </p>
        </div>
        <span className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${badge}`}>
          {record.status === "pending" ? "Not submitted" : record.status === "evaluated" ? "Checked" : "Submitted"}
        </span>
      </div>

      {submission?.submission_text && (
        <p className="mt-3 whitespace-pre-line rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{submission.submission_text}</p>
      )}

      {canCheck && homework.status !== "draft" && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start">
          {maxMarks !== null && (
            <input
              type="number"
              min={0}
              max={maxMarks}
              step="0.5"
              value={marks}
              onChange={(event) => setMarks(event.target.value)}
              placeholder={`Marks / ${maxMarks}`}
              aria-label={`Marks for ${name}`}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 sm:w-32"
            />
          )}
          <input
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            maxLength={5000}
            placeholder="Feedback for the student"
            aria-label={`Feedback for ${name}`}
            className="w-full flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          />
          <button
            onClick={save}
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving && <Loader2 size={14} className="animate-spin" />}
            {record.status === "evaluated" ? "Update" : "Save"}
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-bold text-slate-900">{value}</p>
    </div>
  );
}

function ActionButton({
  onClick,
  icon,
  label,
  tone = "default",
  disabled,
}: {
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  tone?: "default" | "red" | "primary";
  disabled?: boolean;
}) {
  const tones = {
    default: "border-slate-200 text-slate-700 hover:bg-slate-50",
    red: "border-red-100 text-red-600 hover:bg-red-50",
    primary: "border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-700",
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${tones[tone]}`}
    >
      {icon}
      {label}
    </button>
  );
}

function StatCard({
  title,
  value,
  icon,
  tone,
  hint,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  tone: "indigo" | "blue" | "green" | "red" | "amber";
  hint?: string;
}) {
  const tones = {
    indigo: "bg-indigo-50 text-indigo-600",
    blue: "bg-blue-50 text-blue-600",
    green: "bg-emerald-50 text-emerald-600",
    red: "bg-red-50 text-red-600",
    amber: "bg-amber-50 text-amber-600",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
          {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
        </div>
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${tones[tone]}`}>{icon}</div>
      </div>
    </div>
  );
}

function InfoItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3">
      <span className="mt-0.5 text-slate-400">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="mt-1 break-words text-sm font-semibold text-slate-800">{value}</p>
      </div>
    </div>
  );
}
