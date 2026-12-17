// Admin > Exam Management
// Exams of the current academic year, loaded from and saved to the backend
// (/api/admin/exams). An exam (e.g. "Half Yearly") has papers: one per class
// section + subject, with date, time and marks.
// Flow: Planned (edit, add papers) -> Scheduled (student list created for marks)
//       -> Ongoing -> Completed. Nothing is kept in the browser.

import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, CheckCircle2, Clock, FileText, Plus, Search, Trash2, X } from "lucide-react";

import { EditButton, DeleteButton } from "../../components/common/ActionButtons";
import DotsLoader from "../../components/common/DotsLoader";
import Pagination from "../../components/common/Pagination";
import { getAcademicYears } from "../../../api/admin/academicYearApi";
import type { AcademicYear } from "../../../api/admin/academicYearApi";
import { getClassOverview } from "../../../api/admin/classApi";
import type { SchoolClass } from "../../../api/admin/classApi";
import {
  addExamPaper,
  createExam,
  createStandardGradingScale,
  deleteExam,
  getExams,
  getGradingScales,
  removeExamPaper,
  updateExam,
  updateExamStatus,
} from "../../../api/admin/examApi";
import type { Exam, ExamPaper, GradingScale } from "../../../api/admin/examApi";
import SummaryCard from "../../components/common/SummaryCard";

type ExamForm = {
  name: string;
  exam_type: string;
  start_date: string;
  end_date: string;
  grading_scale_id: string;
};

type PaperForm = {
  class_id: string;
  section_id: string;
  subject_id: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  max_marks: string;
  pass_marks: string;
  room_no: string;
};

const EXAM_TYPES = ["Unit Test", "Periodic Test", "Half Yearly", "Annual", "Pre-Board", "Practical"];

const STATUS_STYLES: Record<string, string> = {
  planned: "bg-slate-100 text-slate-700",
  scheduled: "bg-indigo-100 text-indigo-700",
  ongoing: "bg-amber-100 text-amber-700",
  completed: "bg-emerald-100 text-emerald-700",
  published: "bg-violet-100 text-violet-700",
};

const STATUS_LABELS: Record<string, string> = {
  planned: "Planned",
  scheduled: "Scheduled",
  ongoing: "Ongoing",
  completed: "Completed",
  published: "Published",
};

// Next step of the flow and the button text for it
const NEXT_STEP: Record<string, { status: "scheduled" | "ongoing" | "completed"; label: string; confirm: string }> = {
  planned: {
    status: "scheduled",
    label: "Schedule",
    confirm:
      "Schedule this exam? The student list for marks entry is created and the papers can no longer be changed.",
  },
  scheduled: { status: "ongoing", label: "Start", confirm: "Mark this exam as ongoing?" },
  ongoing: {
    status: "completed",
    label: "Complete",
    confirm: "Mark this exam as completed? All marks must be entered first.",
  },
};

const emptyExamForm: ExamForm = { name: "", exam_type: "", start_date: "", end_date: "", grading_scale_id: "" };

const emptyPaperForm: PaperForm = {
  class_id: "",
  section_id: "",
  subject_id: "",
  exam_date: "",
  start_time: "09:00",
  end_time: "12:00",
  max_marks: "100",
  pass_marks: "33",
  room_no: "",
};

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 disabled:bg-slate-100";

function errorText(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

// "1970-01-01T09:30:00.000Z" -> "09:30 AM"
function formatTime(value: string | null) {
  if (!value) return "--";
  const hhmm = value.includes("T") ? value.slice(11, 16) : value.slice(0, 5);
  const [h, m] = hhmm.split(":").map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour).padStart(2, "0")}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

// Papers in date-sheet order: date, then start time, then class
function sortedPapers(exam: Exam) {
  return [...exam.exam_subjects].sort(
    (a, b) =>
      (a.exam_date ?? "").localeCompare(b.exam_date ?? "") ||
      (a.start_time ?? "").localeCompare(b.start_time ?? "") ||
      `${a.sections.classes.name}-${a.sections.name}`.localeCompare(
        `${b.sections.classes.name}-${b.sections.name}`,
        undefined,
        { numeric: true }
      )
  );
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
        STATUS_STYLES[status] ?? "bg-slate-100 text-slate-700"
      }`}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

// Same card as the rest of the admin pages (colourful on admin pages)
function StatCard({ title, value, icon, iconClass }: { title: string; value: number; icon: ReactNode; iconClass: string }) {
  return <SummaryCard label={title} value={value} icon={icon} iconClassName={iconClass} iconBackgroundClassName="" />;
}

export default function AdminExams() {
  // Data from the backend
  const [year, setYear] = useState<AcademicYear | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [scales, setScales] = useState<GradingScale[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creatingScale, setCreatingScale] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // Exam form
  const [showExamForm, setShowExamForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [examForm, setExamForm] = useState<ExamForm>(emptyExamForm);
  const [examFormError, setExamFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Papers dialog
  const [papersExamId, setPapersExamId] = useState<string | null>(null);
  const [paperForm, setPaperForm] = useState<PaperForm>(emptyPaperForm);
  const [paperError, setPaperError] = useState("");
  const [savingPaper, setSavingPaper] = useState(false);

  async function reloadExams(yearId: string) {
    setExams(await getExams(yearId));
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [years, overview, gradingScales] = await Promise.all([
          getAcademicYears(),
          getClassOverview(),
          getGradingScales(),
        ]);
        if (cancelled) return;
        const current = years.find((y) => y.is_current) ?? null;
        setYear(current);
        setClasses(overview.classes.filter((c) => c.status === "active"));
        setScales(gradingScales);
        if (current) {
          const data = await getExams(current.id);
          if (!cancelled) setExams(data);
        }
      } catch (error) {
        if (!cancelled) setLoadError(errorText(error, "Could not load exams."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const yearLocked = year?.status === "completed";
  const activeScales = scales.filter((s) => s.status === "active");

  const filteredExams = useMemo(() => {
    const query = search.trim().toLowerCase();
    return exams.filter((exam) => {
      if (statusFilter !== "all" && exam.status !== statusFilter) return false;
      if (!query) return true;
      return [
        exam.name,
        exam.exam_type ?? "",
        ...exam.exam_subjects.map((p) => `${p.subjects.name} ${p.sections.classes.name} ${p.sections.name}`),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [exams, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredExams.length / pageSize));
  const page = Math.min(currentPage, totalPages);
  const paginatedExams = filteredExams.slice((page - 1) * pageSize, page * pageSize);

  const stats = {
    total: exams.length,
    upcoming: exams.filter((e) => e.status === "planned" || e.status === "scheduled").length,
    ongoing: exams.filter((e) => e.status === "ongoing").length,
    completed: exams.filter((e) => e.status === "completed" || e.status === "published").length,
  };

  const papersExam = exams.find((e) => e.id === papersExamId) ?? null;
  const paperClass = classes.find((c) => c.id === paperForm.class_id) ?? null;

  async function handleCreateScale() {
    setCreatingScale(true);
    try {
      await createStandardGradingScale();
      setScales(await getGradingScales());
      setNotice({ kind: "success", text: "Standard grading scale (A1-E) created. You can now create exams." });
    } catch (error) {
      setNotice({ kind: "error", text: errorText(error, "Could not create the grading scale.") });
    } finally {
      setCreatingScale(false);
    }
  }

  // ---------- Exam create / edit / delete ----------

  function openAddExam() {
    setEditingId(null);
    setExamForm({ ...emptyExamForm, grading_scale_id: activeScales[0]?.id ?? "" });
    setExamFormError("");
    setShowExamForm(true);
  }

  function openEditExam(exam: Exam) {
    setEditingId(exam.id);
    setExamForm({
      name: exam.name,
      exam_type: exam.exam_type ?? "",
      start_date: exam.start_date?.slice(0, 10) ?? "",
      end_date: exam.end_date?.slice(0, 10) ?? "",
      grading_scale_id: exam.grading_scale_id ?? "",
    });
    setExamFormError("");
    setShowExamForm(true);
  }

  function closeExamForm() {
    if (saving) return;
    setShowExamForm(false);
    setEditingId(null);
  }

  async function handleExamSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!year) return;

    const name = examForm.name.trim();
    const examType = examForm.exam_type.trim();
    if (!name || !examType || !examForm.start_date || !examForm.end_date || !examForm.grading_scale_id) {
      setExamFormError("Please fill in all required fields.");
      return;
    }
    if (examForm.end_date < examForm.start_date) {
      setExamFormError("End date cannot be before the start date.");
      return;
    }
    if (examForm.start_date < year.start_date.slice(0, 10) || examForm.end_date > year.end_date.slice(0, 10)) {
      setExamFormError(
        `Dates must be within ${year.name} (${formatDate(year.start_date)} to ${formatDate(year.end_date)}).`
      );
      return;
    }

    const payload = {
      name,
      exam_type: examType,
      start_date: examForm.start_date,
      end_date: examForm.end_date,
      grading_scale_id: examForm.grading_scale_id,
    };

    setSaving(true);
    setExamFormError("");
    try {
      if (editingId) {
        await updateExam(editingId, payload);
      } else {
        await createExam({ ...payload, academic_year_id: year.id });
      }
      await reloadExams(year.id);
      setNotice({
        kind: "success",
        text: editingId ? `"${name}" updated.` : `"${name}" created. Now add its papers (subjects).`,
      });
      setShowExamForm(false);
      setEditingId(null);
    } catch (error) {
      setExamFormError(errorText(error, "Could not save the exam."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteExam(exam: Exam) {
    if (!year || !window.confirm(`Delete "${exam.name}" and all its papers?`)) return;
    setBusyId(exam.id);
    try {
      await deleteExam(exam.id);
      await reloadExams(year.id);
      setNotice({ kind: "success", text: `"${exam.name}" deleted.` });
    } catch (error) {
      setNotice({ kind: "error", text: errorText(error, "Could not delete the exam.") });
    } finally {
      setBusyId(null);
    }
  }

  async function handleNextStep(exam: Exam) {
    const step = NEXT_STEP[exam.status];
    if (!year || !step || !window.confirm(step.confirm)) return;
    setBusyId(exam.id);
    try {
      await updateExamStatus(exam.id, step.status);
      await reloadExams(year.id);
      setNotice({ kind: "success", text: `"${exam.name}" is now ${STATUS_LABELS[step.status].toLowerCase()}.` });
    } catch (error) {
      setNotice({ kind: "error", text: errorText(error, "Could not change the exam status.") });
    } finally {
      setBusyId(null);
    }
  }

  // ---------- Papers ----------

  function openPapers(exam: Exam) {
    setPapersExamId(exam.id);
    setPaperForm({ ...emptyPaperForm, exam_date: exam.start_date?.slice(0, 10) ?? "" });
    setPaperError("");
  }

  async function handleAddPaper(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!year || !papersExam) return;

    const maxMarks = Number(paperForm.max_marks);
    const passMarks = Number(paperForm.pass_marks);
    if (!paperForm.section_id || !paperForm.subject_id || !paperForm.exam_date) {
      setPaperError("Select class, section, subject and date.");
      return;
    }
    if (paperForm.end_time <= paperForm.start_time) {
      setPaperError("End time must be after the start time.");
      return;
    }
    if (!(maxMarks > 0) || passMarks < 0 || passMarks > maxMarks) {
      setPaperError("Maximum marks must be above 0 and pass marks between 0 and the maximum.");
      return;
    }

    setSavingPaper(true);
    setPaperError("");
    try {
      await addExamPaper(papersExam.id, {
        section_id: paperForm.section_id,
        subject_id: paperForm.subject_id,
        exam_date: paperForm.exam_date,
        start_time: paperForm.start_time,
        end_time: paperForm.end_time,
        max_marks: maxMarks,
        pass_marks: passMarks,
        room_no: paperForm.room_no.trim() || null,
        instructions: null,
      });
      await reloadExams(year.id);
      // Keep class/section/date for the next paper; clear the subject
      setPaperForm((f) => ({ ...f, subject_id: "", room_no: "" }));
    } catch (error) {
      setPaperError(errorText(error, "Could not add the paper."));
    } finally {
      setSavingPaper(false);
    }
  }

  async function handleRemovePaper(paper: ExamPaper) {
    if (!year || !papersExam) return;
    if (!window.confirm(`Remove ${paper.subjects.name} (${paper.sections.classes.name}-${paper.sections.name})?`)) return;
    setPaperError("");
    try {
      await removeExamPaper(papersExam.id, paper.id);
      await reloadExams(year.id);
    } catch (error) {
      setPaperError(errorText(error, "Could not remove the paper."));
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <DotsLoader block size="lg" label="Loading exams" />
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">Exam Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Schedule examinations and manage exam details.
            {year && <span className="ml-1 font-medium text-slate-700">Academic year: {year.name}</span>}
          </p>
        </div>

        <button
          type="button"
          onClick={openAddExam}
          disabled={!year || yearLocked || activeScales.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-semibold text-white hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus size={18} />
          Create Exam
        </button>
      </div>

      {loadError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {!loadError && !year && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          No current academic year is set. Set one on the{" "}
          <Link to="/admin/academic-years" className="font-medium underline">
            Academic Years
          </Link>{" "}
          page first.
        </div>
      )}

      {!loadError && year && activeScales.length === 0 && (
        <div className="flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 sm:flex-row sm:items-center sm:justify-between">
          <span>
            No active grading scale exists. Every exam needs one to turn marks into grades.
          </span>
          <button
            type="button"
            onClick={() => void handleCreateScale()}
            disabled={creatingScale}
            className="shrink-0 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-3 py-2 text-xs font-semibold text-white hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-60"
          >
            {creatingScale ? <DotsLoader size="sm" tone="inherit" label="Creating..." /> : "Create standard grading scale (A1–E)"}
          </button>
        </div>
      )}

      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
            notice.kind === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss" className="opacity-70 hover:opacity-100">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total Exams" value={stats.total} icon={<FileText size={22} />} iconClass="bg-indigo-100 text-indigo-600" />
        <StatCard title="Upcoming" value={stats.upcoming} icon={<CalendarDays size={22} />} iconClass="bg-violet-100 text-violet-600" />
        <StatCard title="Ongoing" value={stats.ongoing} icon={<Clock size={22} />} iconClass="bg-amber-100 text-amber-600" />
        <StatCard title="Completed" value={stats.completed} icon={<CheckCircle2 size={22} />} iconClass="bg-emerald-100 text-emerald-600" />
      </div>

      {/* Search and filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by exam, class, or subject..."
              aria-label="Search exams"
              className={`${inputClass} pl-10`}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setCurrentPage(1);
            }}
            className={`${inputClass} md:w-48`}
            aria-label="Filter exams by status"
          >
            <option value="all">All status</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Exams: one card each, with its date sheet */}
      <div className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">Exams &amp; Date Sheets</h2>
            <p className="mt-1 text-sm text-slate-500">
              {filteredExams.length} exam{filteredExams.length === 1 ? "" : "s"} found
            </p>
          </div>
        </div>

        {paginatedExams.map((exam) => {
          const planned = exam.status === "planned";
          const step = NEXT_STEP[exam.status];
          const papers = sortedPapers(exam);
          const canEditPapers = planned && !yearLocked;
          return (
            <div key={exam.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              {/* Exam header */}
              <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">{exam.name}</h3>
                    <StatusBadge status={exam.status} />
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {exam.exam_type && <span>{exam.exam_type} · </span>}
                    {formatDate(exam.start_date)}
                    {exam.end_date && exam.end_date !== exam.start_date && <> – {formatDate(exam.end_date)}</>}
                    {" · "}
                    {papers.length} paper{papers.length === 1 ? "" : "s"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openPapers(exam)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {canEditPapers ? "Add / Remove Papers" : "View Papers"}
                  </button>
                  {step && !yearLocked && (
                    <button
                      type="button"
                      onClick={() => void handleNextStep(exam)}
                      disabled={busyId === exam.id || (planned && papers.length === 0)}
                      title={planned && papers.length === 0 ? "Add at least one paper first" : step.confirm}
                      className="rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-3 py-1.5 text-xs font-semibold text-white hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {busyId === exam.id ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : step.label}
                    </button>
                  )}
                  {planned && !yearLocked && (
                    <>
                      <EditButton title="Edit Exam" onClick={() => openEditExam(exam)} />
                      <DeleteButton
                        title="Delete Exam"
                        disabled={busyId === exam.id}
                        onClick={() => void handleDeleteExam(exam)}
                      />
                    </>
                  )}
                </div>
              </div>

              {/* Date sheet: which class writes which subject, when and where */}
              {papers.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                      <tr>
                        <th className="px-5 py-2.5 font-semibold">Date</th>
                        <th className="px-5 py-2.5 font-semibold">Time</th>
                        <th className="px-5 py-2.5 font-semibold">Class</th>
                        <th className="px-5 py-2.5 font-semibold">Subject</th>
                        <th className="px-5 py-2.5 font-semibold">Room</th>
                        <th className="px-5 py-2.5 font-semibold">Marks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {papers.map((paper) => (
                        <tr key={paper.id} className="hover:bg-slate-50">
                          <td className="whitespace-nowrap px-5 py-2.5 font-medium text-slate-800">
                            {formatDate(paper.exam_date)}
                          </td>
                          <td className="whitespace-nowrap px-5 py-2.5 text-slate-600">
                            {formatTime(paper.start_time)} – {formatTime(paper.end_time)}
                          </td>
                          <td className="px-5 py-2.5">
                            <span className="rounded-md bg-indigo-600/10 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                              {paper.sections.classes.name}-{paper.sections.name}
                            </span>
                          </td>
                          <td className="px-5 py-2.5 text-slate-800">{paper.subjects.name}</td>
                          <td className="px-5 py-2.5 text-slate-600">{paper.room_no || "—"}</td>
                          <td className="whitespace-nowrap px-5 py-2.5 text-slate-600">
                            {Number(paper.max_marks)}
                            <span className="text-xs text-slate-400"> (pass {Number(paper.pass_marks)})</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="px-5 py-6 text-center text-sm text-slate-500">
                  No papers yet.{" "}
                  {canEditPapers && (
                    <button type="button" onClick={() => openPapers(exam)} className="font-medium text-indigo-700 underline">
                      Add the first paper
                    </button>
                  )}
                </p>
              )}
            </div>
          );
        })}

        {filteredExams.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white px-5 py-12 text-center shadow-sm">
            <FileText size={32} className="mx-auto mb-3 text-slate-300" />
            <p className="font-medium text-slate-700">No exams found</p>
            <p className="mt-1 text-sm text-slate-500">
              {exams.length === 0 ? "Click \"Create Exam\" to add the first exam." : "Change your search or filter."}
            </p>
          </div>
        )}

        {filteredExams.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalItems={filteredExams.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setCurrentPage(1);
              }}
              pageSizes={[5, 10, 20, 50]}
            />
          </div>
        )}
      </div>

      {/* Create / Edit exam */}
      {showExamForm && year && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeExamForm();
          }}
        >
          <div role="dialog" aria-modal="true" aria-labelledby="exam-modal-title" className="my-6 w-full max-w-2xl rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 id="exam-modal-title" className="text-lg font-bold text-slate-900">
                  {editingId ? "Edit Exam" : "Create New Exam"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {year.name}: {formatDate(year.start_date)} to {formatDate(year.end_date)}
                </p>
              </div>
              <button type="button" onClick={closeExamForm} aria-label="Close dialog" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleExamSubmit} className="space-y-5 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">Exam Name *</span>
                  <input
                    value={examForm.name}
                    onChange={(e) => setExamForm({ ...examForm, name: e.target.value })}
                    placeholder="e.g. First Term Examination"
                    maxLength={160}
                    className={inputClass}
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">Exam Type *</span>
                  <input
                    list="exam-type-options"
                    value={examForm.exam_type}
                    onChange={(e) => setExamForm({ ...examForm, exam_type: e.target.value })}
                    placeholder="e.g. Half Yearly"
                    maxLength={60}
                    className={inputClass}
                  />
                  <datalist id="exam-type-options">
                    {EXAM_TYPES.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </label>

                <label className="space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">Start Date *</span>
                  <input
                    type="date"
                    value={examForm.start_date}
                    min={year.start_date.slice(0, 10)}
                    max={year.end_date.slice(0, 10)}
                    onChange={(e) => setExamForm({ ...examForm, start_date: e.target.value })}
                    className={inputClass}
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">End Date *</span>
                  <input
                    type="date"
                    value={examForm.end_date}
                    min={examForm.start_date || year.start_date.slice(0, 10)}
                    max={year.end_date.slice(0, 10)}
                    onChange={(e) => setExamForm({ ...examForm, end_date: e.target.value })}
                    className={inputClass}
                  />
                </label>

                <label className="space-y-1.5 sm:col-span-2">
                  <span className="text-sm font-medium text-slate-700">Grading Scale *</span>
                  <select
                    value={examForm.grading_scale_id}
                    onChange={(e) => setExamForm({ ...examForm, grading_scale_id: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Select grading scale</option>
                    {activeScales.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {examFormError && (
                <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                  {examFormError}
                </p>
              )}

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={closeExamForm}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-5 py-2.5 text-sm font-semibold text-white hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-60"
                >
                  {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : editingId ? "Save Changes" : "Create Exam"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Papers of an exam */}
      {papersExam && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !savingPaper) setPapersExamId(null);
          }}
        >
          <div role="dialog" aria-modal="true" aria-labelledby="papers-title" className="my-6 w-full max-w-4xl rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 id="papers-title" className="text-lg font-bold text-slate-900">
                  {papersExam.name} – Papers
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {formatDate(papersExam.start_date)} to {formatDate(papersExam.end_date)} ·{" "}
                  <StatusBadge status={papersExam.status} />
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPapersExamId(null)}
                aria-label="Close dialog"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-6">
              {paperError && (
                <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                  {paperError}
                </p>
              )}

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Class</th>
                      <th className="px-4 py-3 font-semibold">Subject</th>
                      <th className="px-4 py-3 font-semibold">Date & Time</th>
                      <th className="px-4 py-3 font-semibold">Marks (Max / Pass)</th>
                      <th className="px-4 py-3 font-semibold">Room</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {papersExam.exam_subjects.map((paper) => (
                      <tr key={paper.id}>
                        <td className="px-4 py-3 text-slate-800">
                          {paper.sections.classes.name}-{paper.sections.name}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">{paper.subjects.name}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {formatDate(paper.exam_date)}
                          <p className="text-xs text-slate-500">
                            {formatTime(paper.start_time)} – {formatTime(paper.end_time)}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {Number(paper.max_marks)} / {Number(paper.pass_marks)}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{paper.room_no || "—"}</td>
                        <td className="px-4 py-3 text-right">
                          {papersExam.status === "planned" && !yearLocked && (
                            <button
                              type="button"
                              onClick={() => void handleRemovePaper(paper)}
                              aria-label={`Remove ${paper.subjects.name}`}
                              title="Remove paper"
                              className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {papersExam.exam_subjects.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                          No papers yet. Add one below.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {papersExam.status === "planned" && !yearLocked ? (
                <form onSubmit={handleAddPaper} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <h3 className="mb-3 text-sm font-semibold text-slate-800">Add paper</h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <select
                      value={paperForm.class_id}
                      onChange={(e) =>
                        setPaperForm({ ...paperForm, class_id: e.target.value, section_id: "", subject_id: "" })
                      }
                      aria-label="Class"
                      className={inputClass}
                    >
                      <option value="">Select class</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={paperForm.section_id}
                      onChange={(e) => setPaperForm({ ...paperForm, section_id: e.target.value })}
                      disabled={!paperClass}
                      aria-label="Section"
                      className={inputClass}
                    >
                      <option value="">Select section</option>
                      {paperClass?.sections
                        .filter((s) => s.status === "active")
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                    </select>
                    <select
                      value={paperForm.subject_id}
                      onChange={(e) => setPaperForm({ ...paperForm, subject_id: e.target.value })}
                      disabled={!paperClass}
                      aria-label="Subject"
                      className={inputClass}
                    >
                      <option value="">Select subject</option>
                      {paperClass?.subjects.map((s) => (
                        <option key={s.subject_id} value={s.subject_id}>
                          {s.name}
                        </option>
                      ))}
                    </select>

                    <label className="space-y-1">
                      <span className="text-xs text-slate-500">Date</span>
                      <input
                        type="date"
                        value={paperForm.exam_date}
                        min={papersExam.start_date?.slice(0, 10)}
                        max={papersExam.end_date?.slice(0, 10)}
                        onChange={(e) => setPaperForm({ ...paperForm, exam_date: e.target.value })}
                        className={inputClass}
                      />
                      {/* Paper dates must fall inside the exam's dates */}
                      <span className="block text-xs text-slate-500">
                        {papersExam.start_date?.slice(0, 10) === papersExam.end_date?.slice(0, 10)
                          ? `Only ${formatDate(papersExam.start_date)}: this exam is one day. Edit the exam's end date to allow more days.`
                          : `Allowed: ${formatDate(papersExam.start_date)} to ${formatDate(papersExam.end_date)}`}
                      </span>
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs text-slate-500">Start time</span>
                      <input
                        type="time"
                        value={paperForm.start_time}
                        onChange={(e) => setPaperForm({ ...paperForm, start_time: e.target.value })}
                        className={inputClass}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs text-slate-500">End time</span>
                      <input
                        type="time"
                        value={paperForm.end_time}
                        onChange={(e) => setPaperForm({ ...paperForm, end_time: e.target.value })}
                        className={inputClass}
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="text-xs text-slate-500">Max marks</span>
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        value={paperForm.max_marks}
                        onChange={(e) => setPaperForm({ ...paperForm, max_marks: e.target.value })}
                        className={inputClass}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs text-slate-500">Pass marks</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={paperForm.pass_marks}
                        onChange={(e) => setPaperForm({ ...paperForm, pass_marks: e.target.value })}
                        className={inputClass}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs text-slate-500">Room (optional)</span>
                      <input
                        value={paperForm.room_no}
                        maxLength={60}
                        onChange={(e) => setPaperForm({ ...paperForm, room_no: e.target.value })}
                        className={inputClass}
                      />
                    </label>
                  </div>
                  {paperClass && paperClass.subjects.length === 0 && (
                    <p className="mt-3 text-xs text-amber-700">
                      No subjects are assigned to {paperClass.name}. Assign them on the{" "}
                      <Link to="/admin/class-subject-teacher" className="underline">
                        Class-Subject-Teacher
                      </Link>{" "}
                      page.
                    </p>
                  )}
                  <div className="mt-4 flex justify-end">
                    <button
                      type="submit"
                      disabled={savingPaper}
                      className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-semibold text-white hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-60"
                    >
                      <Plus size={16} />
                      {savingPaper ? <DotsLoader size="sm" tone="inherit" label="Adding..." /> : "Add Paper"}
                    </button>
                  </div>
                </form>
              ) : (
                <p className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  Papers are locked because this exam is {STATUS_LABELS[papersExam.status]?.toLowerCase() ?? papersExam.status}.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
