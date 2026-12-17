// Teacher > Enter Marks
// The logged-in teacher enters marks for their own exam papers only.
// Papers come from GET /api/teacher/exams: the backend finds the teacher from
// the login session and returns only the class + subject pairs assigned to them
// (Class-Subject-Teacher), for the current academic year.
// Marks are loaded from and saved to the database (exam_results) through
// /api/teacher/marks; the backend refuses a paper that is not theirs and works
// out each grade from the exam's grading scale. Nothing is kept in the browser.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ClipboardList } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import MarksSheet from "../../components/common/MarksSheet";
import { getTeacherPapers } from "../../../api/teacher/marksApi";
import type { TeacherPaper } from "../../../api/teacher/marksApi";

const STATUS_LABELS: Record<string, string> = {
  scheduled: "Not started",
  ongoing: "Marks open",
  completed: "Completed",
  published: "Published",
};

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-[#27348b] focus:ring-2 focus:ring-[#27348b]/10";

function errorText(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function formatDate(value: string | null) {
  if (!value) return "";
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

export default function EnterMarks() {
  const [papers, setPapers] = useState<TeacherPaper[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [examId, setExamId] = useState("");
  const [paperId, setPaperId] = useState("");
  const dirty = useRef(false);

  useEffect(() => {
    let cancelled = false;
    getTeacherPapers()
      .then((data) => {
        if (cancelled) return;
        setPapers(data);
        // Open on a paper whose marks can be entered now, if any
        const first = data.find((p) => p.exams.status === "ongoing") ?? data[0];
        if (first) {
          setExamId(first.exams.id);
          setPaperId(first.id);
        }
      })
      .catch((error) => {
        if (!cancelled) setLoadError(errorText(error, "Could not load your exam papers."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Exams that have at least one of this teacher's papers
  const exams = useMemo(() => {
    const map = new Map<string, TeacherPaper["exams"]>();
    for (const p of papers) map.set(p.exams.id, p.exams);
    return [...map.values()];
  }, [papers]);

  const examPapers = papers.filter((p) => p.exams.id === examId);
  const openCount = papers.filter((p) => p.exams.status === "ongoing").length;

  const handleDirtyChange = useCallback((value: boolean) => {
    dirty.current = value;
  }, []);

  function confirmDiscard() {
    return !dirty.current || window.confirm("You have unsaved marks. Discard them?");
  }

  function selectExam(id: string) {
    if (!confirmDiscard()) return;
    setExamId(id);
    setPaperId(papers.find((p) => p.exams.id === id)?.id ?? "");
  }

  function selectPaper(id: string) {
    if (!confirmDiscard()) return;
    setPaperId(id);
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <DotsLoader block size="lg" label="Loading your exam papers" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-600">
            <BookOpen size={18} />
            Teacher Portal
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Enter Student Marks</h1>
          <p className="mt-1 text-sm text-slate-500">
            Enter marks for the exam papers of your own classes and subjects. Grades are worked out automatically.
          </p>
        </div>

        {loadError && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {loadError}
          </div>
        )}

        {!loadError && papers.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <ClipboardList size={36} className="mx-auto text-slate-400" />
            <h2 className="mt-3 font-semibold text-slate-900">No exam papers for you yet</h2>
            <p className="mt-1 text-sm text-slate-500">
              Papers appear here once the admin schedules an exam with a paper for a class and subject you teach.
            </p>
          </div>
        )}

        {papers.length > 0 && (
          <>
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-900">Choose a paper</h2>
                <span className="text-sm text-slate-500">
                  {openCount} paper{openCount === 1 ? "" : "s"} open for marks
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">Exam</span>
                  <select value={examId} onChange={(e) => selectExam(e.target.value)} className={inputClass}>
                    {exams.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                        {e.exam_type ? ` · ${e.exam_type}` : ""} ({STATUS_LABELS[e.status] ?? e.status})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">Paper (class + subject)</span>
                  <select value={paperId} onChange={(e) => selectPaper(e.target.value)} className={inputClass}>
                    {examPapers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sections.classes.name}-{p.sections.name} · {p.subjects.name}
                        {p.exam_date ? ` (${formatDate(p.exam_date)})` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>

            <MarksSheet key={paperId} paperId={paperId} role="teacher" onDirtyChange={handleDirtyChange} />
          </>
        )}
      </div>
    </div>
  );
}
