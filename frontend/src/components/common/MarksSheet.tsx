// Marks sheet for one exam paper (class section + subject).
// Loads the student list + saved marks from the backend (table exam_results)
// and saves changes back. The backend checks access (a teacher only gets their
// own papers) and works out each grade from the exam's grading scale.
// Used by Teacher > Enter Marks (and Admin > Marks & Grades).

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Award, CheckCircle2, Clock, GraduationCap, Save, Search, Users, X } from "lucide-react";

import DotsLoader from "./DotsLoader";
import { getMarksRoster, saveMarks } from "../../../api/teacher/marksApi";
import type { MarksInput, MarksRecord, MarksRoster } from "../../../api/teacher/marksApi";

type Draft = {
  status: "pending" | "present" | "absent";
  marks: string;
  remarks: string;
};

type Props = {
  paperId: string;
  role: "admin" | "teacher";
  // Called after a successful save (e.g. to refresh counts elsewhere)
  onSaved?: () => void;
  // Told whether there are unsaved changes (to warn before switching paper)
  onDirtyChange?: (dirty: boolean) => void;
};

const STATUS_LABELS: Record<string, string> = {
  planned: "planned",
  scheduled: "scheduled",
  ongoing: "ongoing",
  completed: "completed",
  published: "published",
};

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-[#27348b] focus:ring-2 focus:ring-[#27348b]/10 disabled:bg-gray-100";

function errorText(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function studentName(record: MarksRecord) {
  return `${record.students.first_name} ${record.students.last_name ?? ""}`.trim();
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

function StatCard({ title, value, icon, iconClass }: { title: string; value: string; icon: ReactNode; iconClass: string }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div>
        <p className="text-sm text-gray-500">{title}</p>
        <p className="mt-2 text-2xl font-bold text-gray-900">{value}</p>
      </div>
      <div className={`rounded-xl p-3 ${iconClass}`}>{icon}</div>
    </div>
  );
}

export default function MarksSheet({ paperId, role, onSaved, onDirtyChange }: Props) {
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; roster: MarksRoster | null; error: string }>({
    key: "",
    roster: null,
    error: "",
  });
  // Unsaved changes, by student id (cleared when the paper changes: see key below)
  const [edits, setEdits] = useState<{ paperId: string; rows: Record<string, Draft> }>({ paperId, rows: {} });
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const requestKey = `${paperId}:${reloadKey}`;
  useEffect(() => {
    if (!paperId) return;
    let cancelled = false;
    getMarksRoster(paperId, role)
      .then((roster) => {
        if (!cancelled) setLoaded({ key: requestKey, roster, error: "" });
      })
      .catch((error) => {
        if (!cancelled) setLoaded({ key: requestKey, roster: null, error: errorText(error, "Could not load marks.") });
      });
    return () => {
      cancelled = true;
    };
  }, [paperId, role, requestKey]);

  const rosterLoading = Boolean(paperId) && loaded.key !== requestKey;
  const roster = loaded.key.startsWith(`${paperId}:`) ? loaded.roster : null;
  const rosterError = loaded.key === requestKey ? loaded.error : "";
  const rowEdits = useMemo(() => (edits.paperId === paperId ? edits.rows : {}), [edits, paperId]);

  const maxMarks = Number(roster?.exam_subject.max_marks ?? 0);
  const passMarks = Number(roster?.exam_subject.pass_marks ?? 0);
  const examStatus = roster?.exam_subject.exams.status ?? "";
  const editable = examStatus === "ongoing";

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (roster?.records ?? [])
      .filter((r) => !query || `${studentName(r)} ${r.students.admission_no ?? ""}`.toLowerCase().includes(query))
      .map((r) => ({ record: r, draft: rowEdits[r.student_id] ?? savedDraft(r) }));
  }, [roster, rowEdits, search]);

  const dirtyIds = useMemo(
    () =>
      (roster?.records ?? [])
        .filter((r) => rowEdits[r.student_id] && !sameDraft(rowEdits[r.student_id], savedDraft(r)))
        .map((r) => r.student_id),
    [roster, rowEdits]
  );

  const isDirty = dirtyIds.length > 0;
  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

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

  function updateDraft(record: MarksRecord, change: Partial<Draft>) {
    setEdits((current) => {
      const base = current.paperId === paperId ? current.rows : {};
      const next = { ...(base[record.student_id] ?? savedDraft(record)), ...change };
      if (next.status === "absent") next.marks = "";
      return { paperId, rows: { ...base, [record.student_id]: next } };
    });
  }

  // Quick fill: every student still Pending becomes Present (marks still to type)
  function markPendingPresent() {
    setEdits((current) => {
      const next = { ...(current.paperId === paperId ? current.rows : {}) };
      for (const r of roster?.records ?? []) {
        const draft = next[r.student_id] ?? savedDraft(r);
        if (draft.status === "pending" && !r.published_at) next[r.student_id] = { ...draft, status: "present" };
      }
      return { paperId, rows: next };
    });
  }

  async function handleSave() {
    if (!roster || dirtyIds.length === 0) return;

    const records: MarksInput[] = [];
    for (const id of dirtyIds) {
      const record = roster.records.find((r) => r.student_id === id);
      const draft = rowEdits[id];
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
      const result = await saveMarks(roster.exam_subject.id, records, role);
      setEdits({ paperId, rows: {} });
      setReloadKey((k) => k + 1);
      setNotice({ kind: "success", text: `Saved marks for ${result.saved_count} student(s).` });
      onSaved?.();
    } catch (error) {
      setNotice({ kind: "error", text: errorText(error, "Could not save marks.") });
    } finally {
      setSaving(false);
    }
  }

  if (!paperId) return null;

  return (
    <div className="space-y-6">
      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
            notice.kind === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-green-200 bg-green-50 text-green-700"
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss" className="opacity-70 hover:opacity-100">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Summary of this paper (saved data) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Students" value={String(stats.total)} icon={<Users size={22} />} iconClass="bg-blue-100 text-blue-600" />
        <StatCard title="Pending" value={String(stats.pending)} icon={<Clock size={22} />} iconClass="bg-amber-100 text-amber-600" />
        <StatCard title="Average Percentage" value={stats.average} icon={<Award size={22} />} iconClass="bg-purple-100 text-purple-600" />
        <StatCard title="Pass Rate" value={stats.passRate} icon={<CheckCircle2 size={22} />} iconClass="bg-green-100 text-green-600" />
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-semibold text-gray-900">
              {roster
                ? `${roster.exam_subject.sections.classes.name}-${roster.exam_subject.sections.name} · ${roster.exam_subject.subjects.name}`
                : "Student Marks"}
            </h2>
            {roster && (
              <p className="mt-1 text-sm text-gray-500">
                Max marks {maxMarks} · Pass marks {passMarks} · {roster.exam_subject.exams.name}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student..."
                aria-label="Search student"
                className={`${inputClass} py-2 pl-9 sm:w-56`}
              />
            </div>
            {editable && stats.pending > 0 && (
              <button
                type="button"
                onClick={markPendingPresent}
                className="rounded-lg border border-[#27348b] px-3 py-2 text-xs font-semibold text-[#27348b] hover:bg-[#27348b]/10"
              >
                Mark all pending as Present
              </button>
            )}
            {editable && (
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || dirtyIds.length === 0}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1f2a70] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save size={16} />
                {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : dirtyIds.length ? `Save Marks (${dirtyIds.length})` : "Save Marks"}
              </button>
            )}
          </div>
        </div>

        {roster && !editable && (
          <p className="border-b border-gray-100 bg-gray-50 px-5 py-3 text-sm text-gray-600">
            {examStatus === "scheduled"
              ? "This exam has not started yet. Marks can be entered once the admin starts it."
              : `This exam is ${STATUS_LABELS[examStatus] ?? examStatus}, so marks are read-only.`}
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
              <tbody className="divide-y divide-gray-100">
                {rows.map(({ record, draft }) => {
                  const locked = !editable || Boolean(record.published_at);
                  const changed = dirtyIds.includes(record.student_id);
                  const marksNum = draft.status === "present" && draft.marks !== "" ? Number(draft.marks) : null;
                  const percent = marksNum !== null && maxMarks ? (marksNum / maxMarks) * 100 : null;
                  return (
                    <tr key={record.id} className={changed ? "bg-amber-50/60" : "hover:bg-gray-50"}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-gray-900">{studentName(record)}</p>
                        <p className="text-xs text-gray-500">{record.students.admission_no ?? "—"}</p>
                      </td>
                      <td className="px-5 py-3">
                        <div className="inline-flex rounded-lg border border-gray-300 p-0.5" role="group" aria-label="Attendance">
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
                                    ? "bg-green-600 text-white"
                                    : "bg-red-600 text-white"
                                  : "text-gray-600 hover:bg-gray-100"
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
                          <span className="text-xs text-gray-500">/ {maxMarks}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-gray-700">
                        {percent === null ? "—" : `${percent.toFixed(1)}%`}
                        {marksNum !== null && marksNum < passMarks && (
                          <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-600">Fail</span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        {changed ? (
                          <span className="text-xs text-gray-400" title="Grade is worked out when saved">
                            after save
                          </span>
                        ) : record.grade ? (
                          <span className="rounded-full bg-[#27348b]/10 px-2.5 py-1 text-xs font-bold text-[#27348b]">
                            {record.grade}
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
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
                      <GraduationCap size={32} className="mx-auto mb-3 text-gray-300" />
                      <p className="text-sm text-gray-500">
                        {(roster?.records.length ?? 0) === 0 ? "No students in this paper." : "No student matches your search."}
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
        <p className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          All marks for this paper are entered and saved.
        </p>
      )}
    </div>
  );
}
