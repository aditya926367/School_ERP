// Admin > Academic Reports: read from /api/admin/academic-reports.
// Exam reports only include published marks.

import { useEffect, useState, type ReactNode } from "react";
import { BookOpen, Download, GraduationCap, Trophy, Users, FileBarChart, ClipboardList, AlertTriangle } from "lucide-react";
import DotsLoader from "../../components/common/DotsLoader";
import Pagination from "../../components/common/Pagination";
import { downloadCsv } from "../../utils/csvExport";
import { getStudentFormOptions } from "../../../api/admin/studentApi";
import type { StudentFormOptions } from "../../../api/admin/studentApi";
import { getAcademicOverview, getClassPerformance, getSubjectPerformance, getRankReport } from "../../../api/admin/academicReportApi";
import type { AcademicOverview, ClassPerformance, ExamFilter, RankReport, SubjectPerformance } from "../../../api/admin/academicReportApi";
import { statCardClass, statChip } from "../../components/admin/statCardStyles";
import { StatGlow } from "../../components/admin/StatGlow";

type Tab = "classes" | "subjects" | "ranks";

const TABS: { id: Tab; label: string }[] = [
  { id: "classes", label: "Class-wise" },
  { id: "subjects", label: "Subject-wise" },
  { id: "ranks", label: "Ranks" },
];

const inputClass = "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-500";

function pct(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  return Number.isFinite(n) ? `${Math.round(n * 100) / 100}%` : "—";
}

function errorText(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

function useReport<T>(load: (() => Promise<T>) | null, key: string) {
  const [state, setState] = useState<{ key: string; data: T | null; error: string }>({ key: "", data: null, error: "" });
  useEffect(() => {
    if (!load) return;
    let cancelled = false;
    load()
      .then((data) => !cancelled && setState({ key, data, error: "" }))
      .catch((err) => !cancelled && setState({ key, data: null, error: errorText(err, "Could not load the report") }));
    return () => {
      cancelled = true;
    };
    // `key` describes every input of `load`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { data: state.key === key ? state.data : null, error: state.key === key ? state.error : "", loading: Boolean(load) && state.key !== key };
}

export default function AcademicReports() {
  const [options, setOptions] = useState<StudentFormOptions | null>(null);
  const [optionsError, setOptionsError] = useState("");
  const [examId, setExamId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [tab, setTab] = useState<Tab>("classes");
  const [rankPage, setRankPage] = useState(1);
  const pageSize = 25;

  useEffect(() => {
    getStudentFormOptions()
      .then(setOptions)
      .catch((err) => setOptionsError(errorText(err, "Could not load classes")));
  }, []);

  const year = options?.current_academic_year ?? null;
  const sections = options?.classes.find((c) => c.id === classId)?.sections ?? [];

  const overview = useReport<AcademicOverview>(year ? () => getAcademicOverview(year.id) : null, `ov${year?.id}`);
  const exams = overview.data?.examinations ?? [];

  // Until the admin picks one, show the latest published exam (or the latest exam)
  const defaultExamId = (exams.find((e) => e.status === "published") ?? exams[0])?.id ?? "";
  const activeExamId = exams.some((e) => e.id === examId) ? examId : defaultExamId;

  const filter: ExamFilter | null =
    year && activeExamId
      ? { academic_year_id: year.id, exam_id: activeExamId, class_id: classId || undefined, section_id: classId && sectionId ? sectionId : undefined }
      : null;
  const filterKey = JSON.stringify(filter);

  const classes = useReport<ClassPerformance>(filter && tab === "classes" ? () => getClassPerformance(filter) : null, `c${filterKey}${tab}`);
  const subjects = useReport<SubjectPerformance>(filter && tab === "subjects" ? () => getSubjectPerformance(filter) : null, `s${filterKey}${tab}`);
  const ranks = useReport<RankReport>(
    filter && tab === "ranks" ? () => getRankReport({ ...filter, page: rankPage, limit: pageSize }) : null,
    `r${filterKey}${rankPage}${tab}`
  );

  const summary = overview.data?.summary;
  const selectedExam = exams.find((e) => e.id === activeExamId);
  const activeError = { classes: classes.error, subjects: subjects.error, ranks: ranks.error }[tab];
  const activeLoading = { classes: classes.loading, subjects: subjects.loading, ranks: ranks.loading }[tab];

  function exportCurrent() {
    const name = (selectedExam?.name ?? "exam").replace(/\s+/g, "-").toLowerCase();
    if (tab === "classes" && classes.data) {
      downloadCsv(`${name}-class-wise.csv`, ["Class", "Results", "Passed", "Failed", "Incomplete", "Average %", "Highest %", "Pass %"],
        classes.data.records.map((r) => [r.class_name, r.total_results, r.passed_students, r.failed_students, r.incomplete_results, pct(r.average_percentage), pct(r.highest_percentage), pct(r.pass_percentage)]));
    } else if (tab === "subjects" && subjects.data) {
      downloadCsv(`${name}-subject-wise.csv`, ["Class", "Subject", "Students", "Appeared", "Absent", "Passed", "Failed", "Average %", "Highest %", "Pass %"],
        subjects.data.records.map((r) => [r.class_name, r.subject_name, r.total_students, r.appeared_students, r.absent_students, r.passed_students, r.failed_students, pct(r.average_percentage), pct(r.highest_percentage), pct(r.pass_percentage)]));
    } else if (tab === "ranks" && ranks.data) {
      downloadCsv(`${name}-ranks.csv`, ["Class", "Section", "Rank", "Student", "Admission No", "Marks", "Percentage"],
        ranks.data.records.map((r) => [r.class_name, r.section_name, r.rank, r.student_name, r.admission_no, `${r.obtained_marks ?? ""}/${r.maximum_marks ?? ""}`, pct(r.percentage)]));
    }
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <p className="mb-1 flex items-center gap-2 text-sm font-medium text-slate-500">
            <FileBarChart size={16} /> Reports / Academic
          </p>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">Academic Reports</h1>
          <p className="mt-1 text-sm text-slate-500">{year ? `Academic year ${year.name} · published results only` : "Exam performance by class, subject and student"}</p>
        </div>
        <button
          type="button"
          onClick={exportCurrent}
          disabled={activeLoading || Boolean(activeError) || !filter}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          <Download size={16} /> Export CSV
        </button>
      </div>

      {optionsError && <Alert>{optionsError}</Alert>}
      {options && !year && <Alert>No current academic year is set. Set one in Academic Years to see academic reports.</Alert>}
      {overview.error && <Alert>{overview.error}</Alert>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label="Students enrolled" value={summary?.active_enrollments ?? 0} note={`${summary?.total_enrolled_students ?? 0} enrolled this year`} icon={<Users size={20} />} tone="bg-indigo-50 text-indigo-700" loading={overview.loading} />
        <Tile label="Classes" value={summary?.enrolled_classes ?? 0} note={`${summary?.enrolled_sections ?? 0} sections`} icon={<GraduationCap size={20} />} tone="bg-violet-50 text-violet-700" loading={overview.loading} />
        <Tile label="Subjects assigned" value={summary?.assigned_subjects ?? 0} note="Across all classes" icon={<BookOpen size={20} />} tone="bg-amber-50 text-amber-700" loading={overview.loading} />
        <Tile label="Exams" value={summary?.total_exams ?? 0} note={`${summary?.published_exams ?? 0} published`} icon={<ClipboardList size={20} />} tone="bg-emerald-50 text-emerald-700" loading={overview.loading} />
      </div>

      <section className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3">
        <label className="text-sm font-medium text-slate-700">
          Exam
          <select value={activeExamId} onChange={(e) => { setExamId(e.target.value); setRankPage(1); }} className={`${inputClass} mt-1`}>
            {exams.length === 0 && <option value="">No exams this year</option>}
            {exams.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
                {e.status !== "published" ? ` (${e.status})` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Class
          <select value={classId} onChange={(e) => { setClassId(e.target.value); setSectionId(""); setRankPage(1); }} className={`${inputClass} mt-1`}>
            <option value="">All classes</option>
            {(options?.classes ?? []).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Section
          <select disabled={!classId} value={sectionId} onChange={(e) => { setSectionId(e.target.value); setRankPage(1); }} className={`${inputClass} mt-1`}>
            <option value="">All sections</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
        {selectedExam && selectedExam.status !== "published" && (
          <p className="text-sm text-amber-700 sm:col-span-3">This exam's results are not published yet, so the report may be empty.</p>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="flex flex-wrap gap-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${tab === t.id ? "bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 text-white" : "text-slate-600 hover:bg-slate-100"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {activeLoading && <DotsLoader size="sm" />}
        </div>

        {activeError && <div className="p-4"><Alert>{activeError}</Alert></div>}
        {!filter && !overview.loading && <p className="p-6 text-center text-sm text-slate-500">Choose an exam to see results.</p>}

        {tab === "classes" && classes.data && (
          <Table
            headers={["Class", "Results", "Passed", "Failed", "Incomplete", "Average", "Highest", "Pass rate"]}
            rows={classes.data.records.map((r) => [r.class_name, r.total_results, r.passed_students, r.failed_students, r.incomplete_results, pct(r.average_percentage), pct(r.highest_percentage), <strong>{pct(r.pass_percentage)}</strong>])}
            empty="No published results for this exam."
          />
        )}

        {tab === "subjects" && subjects.data && (
          <Table
            headers={["Class", "Subject", "Students", "Appeared", "Absent", "Passed", "Failed", "Average", "Highest", "Pass rate"]}
            rows={subjects.data.records.map((r) => [r.class_name, r.subject_name, r.total_students, r.appeared_students, r.absent_students, r.passed_students, r.failed_students, pct(r.average_percentage), pct(r.highest_percentage), <strong>{pct(r.pass_percentage)}</strong>])}
            empty="No published marks for this exam."
          />
        )}

        {tab === "ranks" && ranks.data && (
          <>
            <p className="border-b border-slate-100 px-4 py-2 text-xs text-slate-500">Ranked within each section; only students who passed every subject are ranked.</p>
            <Table
              headers={["Rank", "Student", "Admission No", "Class", "Section", "Marks", "Percentage"]}
              rows={ranks.data.records.map((r) => [
                <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${r.rank <= 3 ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"}`}>
                  {r.rank <= 3 ? <Trophy size={13} /> : r.rank}
                </span>,
                <span className="font-medium capitalize text-slate-900">{r.student_name}</span>,
                r.admission_no,
                r.class_name,
                r.section_name,
                `${r.obtained_marks ?? "—"} / ${r.maximum_marks ?? "—"}`,
                <strong>{pct(r.percentage)}</strong>,
              ])}
              empty="No ranked students for this exam."
            />
            <Pagination currentPage={rankPage} totalPages={Math.max(1, ranks.data.pagination.totalPages)} totalItems={ranks.data.pagination.total} pageSize={pageSize} onPageChange={setRankPage} itemLabel="students" />
          </>
        )}
      </section>
    </div>
  );
}

function Table({ headers, rows, empty }: { headers: string[]; rows: ReactNode[][]; empty: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-gray-50 text-xs uppercase text-gray-500">
          <tr>
            {headers.map((h) => (
              <th key={h} className="px-4 py-3 font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, i) => (
            <tr key={i} className="hover:bg-slate-50">
              {row.map((cell, j) => (
                <td key={j} className="px-4 py-3 text-slate-700">{cell}</td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={headers.length} className="px-4 py-12 text-center text-sm text-slate-500">{empty}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function Tile({ label, value, note, icon, tone, loading }: { label: string; value: ReactNode; note: string; icon: ReactNode; tone: string; loading: boolean }) {
  return (
    <div className={statCardClass}>
      <StatGlow tone={tone} />
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`${statChip(tone)} p-2.5`}>{icon}</span>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-900">{loading ? "…" : value}</p>
      <p className="mt-1 text-xs text-slate-500">{note}</p>
    </div>
  );
}

function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      <AlertTriangle size={16} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
