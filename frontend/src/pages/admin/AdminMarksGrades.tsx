// Admin > Marks & Grades
// Enter marks for one exam paper (class section + subject) at a time.
// Loaded from and saved to the backend: exams from /api/admin/exams, the
// student list + marks from /api/admin/marks/exam-subjects/:paperId
// (table exam_results). The backend works out each grade from the exam's
// grading scale. Nothing is kept in the browser.
//
// Flow: an exam's student list exists once it is Scheduled; marks can be
// saved only while it is Ongoing; when no student is Pending, the exam can be
// Completed on the Exams page.

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Award, CheckCircle2, Clock, GraduationCap, Save, Search, Users, X } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import { getAcademicYears } from "../../../api/admin/academicYearApi";
import { getExams } from "../../../api/admin/examApi";
import type { Exam } from "../../../api/admin/examApi";
import { getMarksRoster, saveMarks } from "../../../api/teacher/marksApi";
import type { MarksInput, MarksRecord, MarksRoster } from "../../../api/teacher/marksApi";
import SummaryCard from "../../components/common/SummaryCard";

type Draft = {
  status: "pending" | "present" | "absent";
  marks: string;
  remarks: string;
};

const STATUS_LABELS: Record<string, string> = {
  scheduled: "Scheduled",
  ongoing: "Ongoing",
  completed: "Completed",
  published: "Published",
};

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 disabled:bg-slate-100";

function errorText(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function studentName(record: MarksRecord) {
  return `${record.students.first_name} ${record.students.last_name ?? ""}`.trim();
}

function formatDate(value: string | null) {
  if (!value) return "";
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

// What is saved in the database for a student, as a form row
function savedDraft(record: MarksRecord): Draft {
  return {
    status: (record.attendance_status as Draft["status"]) ?? "pending",
    marks: record.marks_obtained === null ? "" : String(Number(record.marks_obtained)),
    remarks: record.remarks ?? "",
  };
}

function sameDraft(a: Draft, b: Draft) {
  return a.status === b.status && a.marks === b.marks && a.remarks.trim() === b.remarks.trim();
}

// Same card as the rest of the admin pages (colourful on admin pages)
function StatCard({ title, value, icon, iconClass }: { title: string; value: string; icon: ReactNode; iconClass: string }) {
  return <SummaryCard label={title} value={value} icon={icon} iconClassName={iconClass} iconBackgroundClassName="" />;
}

export default function AdminMarksGrades() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [yearName, setYearName] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [examId, setExamId] = useState("");
  const [paperId, setPaperId] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // Student list + marks of the selected paper, tagged with the request it answers
  const [loaded, setLoaded] = useState<{ key: string; roster: MarksRoster | null; error: string }>({
    key: "",
    roster: null,
    error: "",
  });

  // Unsaved changes, by student id
  const [edits, setEdits] = useState<Record<string, Draft>>({});
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  // Exams of the current academic year that have a student list (scheduled or later)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const years = await getAcademicYears();
        const current = years.find((y) => y.is_current);
        if (!current) {
          if (!cancelled) setLoadError("No current academic year is set.");
          return;
        }
        const all = await getExams(current.id);
        if (cancelled) return;
        const withRoster = all.filter((e) => e.status !== "planned");
        setYearName(current.name);
        setExams(withRoster);
        const first = withRoster.find((e) => e.status === "ongoing") ?? withRoster[0];
        if (first) {
          setExamId(first.id);
          setPaperId(first.exam_subjects[0]?.id ?? "");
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

  const requestKey = `${paperId}:${reloadKey}`;
  useEffect(() => {
    if (!paperId) return;
    let cancelled = false;
    getMarksRoster(paperId)
      .then((roster) => {
        if (!cancelled) setLoaded({ key: requestKey, roster, error: "" });
      })
      .catch((error) => {
        if (!cancelled) setLoaded({ key: requestKey, roster: null, error: errorText(error, "Could not load marks.") });
      });
    return () => {
      cancelled = true;
    };
  }, [paperId, requestKey]);

  const exam = exams.find((e) => e.id === examId) ?? null;
  const papers = exam?.exam_subjects ?? [];
  const rosterLoading = Boolean(paperId) && loaded.key !== requestKey;
  const roster = loaded.key.startsWith(`${paperId}:`) ? loaded.roster : null;
  const rosterError = loaded.key === requestKey ? loaded.error : "";

  const maxMarks = Number(roster?.exam_subject.max_marks ?? 0);
  const passMarks = Number(roster?.exam_subject.pass_marks ?? 0);
  const examStatus = roster?.exam_subject.exams.status ?? exam?.status ?? "";
  const editable = examStatus === "ongoing";

  const rows = useMemo(() => {
    const records = roster?.records ?? [];
    const query = search.trim().toLowerCase();
    return records
      .filter(
        (r) => !query || `${studentName(r)} ${r.students.admission_no ?? ""}`.toLowerCase().includes(query)
      )
      .map((r) => ({ record: r, draft: edits[r.student_id] ?? savedDraft(r) }));
  }, [roster, edits, search]);

  const dirtyIds = useMemo(
    () =>
      (roster?.records ?? [])
        .filter((r) => edits[r.student_id] && !sameDraft(edits[r.student_id], savedDraft(r)))
        .map((r) => r.student_id),
    [roster, edits]
  );

  // Summary from what is saved in the database
  const stats = useMemo(() => {
    const records = roster?.records ?? [];
    const present = records.filter((r) => r.attendance_status === "present" && r.marks_obtained !== null);
    const marks = present.map((r) => Number(r.marks_obtained));
    const average = marks.length && maxMarks ? (marks.reduce((a, b) => a + b, 0) / marks.length / maxMarks) * 100 : 0;
    const passed = marks.filter((m) => m >= passMarks).length;
    return {
      total: records.length,
      pending: records.filter((r) => r.attendance_status === "pending").length,
      average: marks.length ? `${average.toFixed(1)}%` : "—",
      passRate: marks.length ? `${((passed / marks.length) * 100).toFixed(1)}%` : "—",
    };
  }, [roster, maxMarks, passMarks]);

  function confirmDiscard() {
    return dirtyIds.length === 0 || window.confirm("You have unsaved marks. Discard them?");
  }

  function selectExam(id: string) {
    if (!confirmDiscard()) return;
    const next = exams.find((e) => e.id === id);
    setExamId(id);
    setPaperId(next?.exam_subjects[0]?.id ?? "");
    setEdits({});
    setNotice(null);
  }

  function selectPaper(id: string) {
    if (!confirmDiscard()) return;
    setPaperId(id);
    setEdits({});
    setNotice(null);
  }

  function updateDraft(record: MarksRecord, change: Partial<Draft>) {
    setEdits((current) => {
      const base = current[record.student_id] ?? savedDraft(record);
      const next = { ...base, ...change };
      if (next.status === "absent") next.marks = "";
      return { ...current, [record.student_id]: next };
    });
  }

  // Quick fill: every student still Pending becomes Present (marks still to type)
  function markPendingPresent() {
    setEdits((current) => {
      const next = { ...current };
      for (const r of roster?.records ?? []) {
        const draft = next[r.student_id] ?? savedDraft(r);
        if (draft.status === "pending" && !r.published_at) next[r.student_id] = { ...draft, status: "present" };
      }
      return next;
    });
  }

  async function handleSave() {
    if (!roster || dirtyIds.length === 0) return;

    const records: MarksInput[] = [];
    for (const id of dirtyIds) {
      const record = roster.records.find((r) => r.student_id === id);
      const draft = edits[id];
      if (!record || !draft) continue;
      const name = studentName(record);

      if (draft.status === "pending") {
        setNotice({ kind: "error", text: `Choose Present or Absent for ${name}.` });
        return;
      }
      let marks: number | null = null;
      if (draft.status === "present") {
        marks = Number(draft.marks);
        if (draft.marks.trim() === "" || Number.isNaN(marks)) {
          setNotice({ kind: "error", text: `Enter marks for ${name} (or mark Absent).` });
          return;
        }
        if (marks < 0 || marks > maxMarks) {
          setNotice({ kind: "error", text: `${name}: marks must be between 0 and ${maxMarks}.` });
          return;
        }
        marks = Math.round(marks * 100) / 100;
      }
      records.push({
        student_id: id,
        attendance_status: draft.status,
        marks_obtained: marks,
        remarks: draft.remarks.trim() || null,
      });
    }

    setSaving(true);
    setNotice(null);
    try {
      const result = await saveMarks(roster.exam_subject.id, records);
      setEdits({});
      setReloadKey((k) => k + 1);
      setNotice({ kind: "success", text: `Saved marks for ${result.saved_count} student(s).` });
    } catch (error) {
      setNotice({ kind: "error", text: errorText(error, "Could not save marks.") });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <DotsLoader block size="lg" label="Loading marks" />
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      {/* Heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">Marks &amp; Grades</h1>
          <p className="mt-1 text-sm text-slate-500">
            Enter student marks for each exam paper. Grades are worked out from the exam's grading scale.
            {yearName && <span className="ml-1 font-medium text-slate-700">Academic year: {yearName}</span>}
          </p>
        </div>
        {editable && (
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || dirtyIds.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-semibold text-white hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save size={18} />
            {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : dirtyIds.length ? `Save Marks (${dirtyIds.length})` : "Save Marks"}
          </button>
        )}
      </div>

      {loadError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {!loadError && exams.length === 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          No exam is ready for marks yet. On the{" "}
          <Link to="/admin/exams" className="font-medium underline">
            Exams
          </Link>{" "}
          page, add papers to an exam, then click <b>Schedule</b> and <b>Start</b>.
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

      {exams.length > 0 && (
        <>
          {/* Exam + paper selection */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <label className="space-y-1.5">
                <span className="text-sm font-medium text-slate-700">Exam</span>
                <select value={examId} onChange={(e) => selectExam(e.target.value)} className={inputClass}>
                  {exams.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({STATUS_LABELS[e.status] ?? e.status})
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium text-slate-700">Paper (class + subject)</span>
                <select value={paperId} onChange={(e) => selectPaper(e.target.value)} className={inputClass}>
                  {papers.length === 0 && <option value="">No papers</option>}
                  {papers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sections.classes.name}-{p.sections.name} · {p.subjects.name}
                      {p.exam_date ? ` (${formatDate(p.exam_date)})` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium text-slate-700">Search student</span>
                <div className="relative">
                  <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Name or admission no..."
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </label>
            </div>
          </div>

          {/* Summary of the selected paper (saved data) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="Students" value={String(stats.total)} icon={<Users size={22} />} iconClass="bg-indigo-100 text-indigo-600" />
            <StatCard title="Pending" value={String(stats.pending)} icon={<Clock size={22} />} iconClass="bg-amber-100 text-amber-600" />
            <StatCard title="Average Percentage" value={stats.average} icon={<Award size={22} />} iconClass="bg-violet-100 text-violet-600" />
            <StatCard title="Pass Rate" value={stats.passRate} icon={<CheckCircle2 size={22} />} iconClass="bg-emerald-100 text-emerald-600" />
          </div>

          {/* Marks sheet */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-slate-900">
                  {roster
                    ? `${roster.exam_subject.sections.classes.name}-${roster.exam_subject.sections.name} · ${roster.exam_subject.subjects.name}`
                    : "Student Marks"}
                </h2>
                {roster && (
                  <p className="mt-1 text-sm text-slate-500">
                    Max marks {maxMarks} · Pass marks {passMarks} · {roster.exam_subject.exams.name}
                  </p>
                )}
              </div>
              {editable && roster && stats.pending > 0 && (
                <button
                  type="button"
                  onClick={markPendingPresent}
                  className="rounded-lg border border-indigo-500 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-600/10"
                >
                  Mark all pending as Present
                </button>
              )}
            </div>

            {roster && !editable && (
              <p className="border-b border-slate-100 bg-slate-50 px-5 py-3 text-sm text-slate-600">
                {examStatus === "scheduled"
                  ? "This exam is scheduled. Click Start on the Exams page to begin entering marks."
                  : `This exam is ${STATUS_LABELS[examStatus]?.toLowerCase() ?? examStatus}, so marks are read-only.`}
              </p>
            )}

            {rosterLoading ? (
              <DotsLoader block label="Loading students" />
            ) : rosterError ? (
              <p role="alert" className="m-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                {rosterError}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Student</th>
                      <th className="px-5 py-3 font-semibold">Attendance</th>
                      <th className="px-5 py-3 font-semibold">Marks</th>
                      <th className="px-5 py-3 font-semibold">Percentage</th>
                      <th className="px-5 py-3 font-semibold">Grade</th>
                      <th className="px-5 py-3 font-semibold">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map(({ record, draft }) => {
                      const locked = !editable || Boolean(record.published_at);
                      const changed = dirtyIds.includes(record.student_id);
                      const marksNum = draft.status === "present" && draft.marks !== "" ? Number(draft.marks) : null;
                      const percent = marksNum !== null && maxMarks ? (marksNum / maxMarks) * 100 : null;
                      return (
                        <tr key={record.id} className={changed ? "bg-amber-50/60" : "hover:bg-slate-50"}>
                          <td className="px-5 py-3">
                            <p className="font-medium text-slate-900">{studentName(record)}</p>
                            <p className="text-xs text-slate-500">{record.students.admission_no ?? "—"}</p>
                          </td>
                          <td className="px-5 py-3">
                            <div className="inline-flex rounded-lg border border-slate-300 p-0.5" role="group" aria-label="Attendance">
                              {(["present", "absent"] as const).map((value) => (
                                <button
                                  key={value}
                                  type="button"
                                  disabled={locked}
                                  onClick={() => updateDraft(record, { status: value })}
                                  aria-pressed={draft.status === value}
                                  className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition disabled:cursor-not-allowed ${
                                    draft.status === value
                                      ? value === "present"
                                        ? "bg-emerald-600 text-white"
                                        : "bg-red-600 text-white"
                                      : "text-slate-600 hover:bg-slate-100"
                                  }`}
                                >
                                  {value}
                                </button>
                              ))}
                            </div>
                            {draft.status === "pending" && <p className="mt-1 text-xs text-amber-600">Pending</p>}
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={maxMarks}
                                step="0.01"
                                value={draft.marks}
                                disabled={locked || draft.status !== "present"}
                                onChange={(e) => updateDraft(record, { marks: e.target.value })}
                                aria-label={`Marks for ${studentName(record)}`}
                                className={`${inputClass} w-24 py-1.5`}
                              />
                              <span className="text-xs text-slate-500">/ {maxMarks}</span>
                            </div>
                          </td>
                          <td className="px-5 py-3 text-slate-700">
                            {percent === null ? "—" : `${percent.toFixed(1)}%`}
                            {marksNum !== null && marksNum < passMarks && (
                              <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-600">Fail</span>
                            )}
                          </td>
                          <td className="px-5 py-3">
                            {changed ? (
                              <span className="text-xs text-slate-400" title="Grade is worked out when saved">
                                after save
                              </span>
                            ) : record.grade ? (
                              <span className="rounded-full bg-indigo-600/10 px-2.5 py-1 text-xs font-bold text-indigo-700">
                                {record.grade}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-5 py-3">
                            <input
                              value={draft.remarks}
                              disabled={locked}
                              maxLength={2000}
                              onChange={(e) => updateDraft(record, { remarks: e.target.value })}
                              placeholder="Optional"
                              aria-label={`Remarks for ${studentName(record)}`}
                              className={`${inputClass} py-1.5`}
                            />
                          </td>
                        </tr>
                      );
                    })}

                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-5 py-12 text-center">
                          <GraduationCap size={32} className="mx-auto mb-3 text-slate-300" />
                          <p className="text-sm text-slate-500">
                            {!paperId
                              ? "This exam has no papers."
                              : (roster?.records.length ?? 0) === 0
                                ? "No students in this paper."
                                : "No student matches your search."}
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {editable && roster && stats.pending === 0 && roster.records.length > 0 && dirtyIds.length === 0 && (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              All marks for this paper are entered. When every paper of {roster.exam_subject.exams.name} is done,
              click <b>Complete</b> on the{" "}
              <Link to="/admin/exams" className="font-medium underline">
                Exams
              </Link>{" "}
              page.
            </p>
          )}
        </>
      )}
    </div>
  );
}
