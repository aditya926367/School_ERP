import { useEffect, useMemo, useState } from "react";
import {
  Award,
  Search,
  Download,
  Users,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Filter,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import { getMyResults, type MyResult, type MyResultsData } from "../../../api/teacher/teacherPortalApi";

// "1" + "B" -> "Class 1-B"
function classLabel(item: { class_name: string; section_name: string }) {
  const name = /^class\b/i.test(item.class_name) ? item.class_name : `Class ${item.class_name}`;
  return `${name}-${item.section_name}`;
}

// Colour by percentage (the grade letters come from the school's own scale)
function gradeStyle(result: MyResult) {
  if (result.result === "absent") return "bg-slate-100 text-slate-600";
  const p = result.percentage ?? 0;
  if (p >= 80) return "bg-emerald-50 text-emerald-700";
  if (p >= 60) return "bg-blue-50 text-blue-700";
  if (result.result === "pass") return "bg-amber-50 text-amber-700";
  return "bg-red-50 text-red-700";
}

const RESULT_STYLES: Record<string, string> = {
  pass: "bg-emerald-50 text-emerald-700",
  fail: "bg-red-50 text-red-700",
  absent: "bg-slate-100 text-slate-600",
};

const RESULT_LABELS: Record<string, string> = { pass: "Pass", fail: "Fail", absent: "Absent" };

function formatNumber(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "");
}

type Loaded = { key: number; data: MyResultsData | null; error: string | null };

export default function TeacherResults() {
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [selectedClass, setSelectedClass] = useState("all");
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [selectedExam, setSelectedExam] = useState("all");
  const [performanceFilter, setPerformanceFilter] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    let cancelled = false;
    getMyResults()
      .then((data) => !cancelled && setLoaded({ key: reloadKey, data, error: null }))
      .catch(
        (err: unknown) =>
          !cancelled &&
          setLoaded({
            key: reloadKey,
            data: null,
            error: err instanceof Error ? err.message : "Could not load results",
          })
      );
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const loading = loaded?.key !== reloadKey;
  const results = useMemo(() => loaded?.data?.results ?? [], [loaded]);

  // Filter options come from the data itself
  const options = useMemo(() => {
    const classes = new Map<string, string>();
    const subjects = new Map<string, string>();
    const exams = new Map<string, string>();
    results.forEach((r) => {
      classes.set(r.section_id, classLabel(r));
      subjects.set(r.subject_id, r.subject_name);
      exams.set(r.exam_id, r.exam_name);
    });
    const sorted = (map: Map<string, string>) => [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
    return { classes: sorted(classes), subjects: sorted(subjects), exams: sorted(exams) };
  }, [results]);

  const filteredResults = useMemo(() => {
    const query = search.trim().toLowerCase();

    return results.filter((result) => {
      const p = result.percentage;
      const matchesPerformance =
        performanceFilter === "all" ||
        (performanceFilter === "pass" && result.result === "pass") ||
        (performanceFilter === "fail" && result.result === "fail") ||
        (performanceFilter === "absent" && result.result === "absent") ||
        (performanceFilter === "above75" && p !== null && p >= 75) ||
        (performanceFilter === "below50" && p !== null && p < 50);

      return (
        (selectedClass === "all" || result.section_id === selectedClass) &&
        (selectedSubject === "all" || result.subject_id === selectedSubject) &&
        (selectedExam === "all" || result.exam_id === selectedExam) &&
        matchesPerformance &&
        (!query ||
          `${result.student_name} ${result.admission_no} ${result.roll_no ?? ""} ${classLabel(result)}`
            .toLowerCase()
            .includes(query))
      );
    });
  }, [results, selectedClass, selectedSubject, selectedExam, performanceFilter, search]);

  const stats = useMemo(() => {
    const total = filteredResults.length;
    const passed = filteredResults.filter((r) => r.result === "pass").length;
    const failed = filteredResults.filter((r) => r.result === "fail").length;
    const absent = total - passed - failed;
    const appeared = passed + failed;
    const average = appeared
      ? filteredResults.reduce((sum, r) => sum + (r.percentage ?? 0), 0) / appeared
      : null;

    return {
      total,
      passed,
      failed,
      absent,
      average: average === null ? null : Math.round(average * 10) / 10,
      passRate: appeared ? Math.round((passed / appeared) * 1000) / 10 : null,
    };
  }, [filteredResults]);

  const resetFilters = () => {
    setSelectedClass("all");
    setSelectedSubject("all");
    setSelectedExam("all");
    setPerformanceFilter("all");
    setSearch("");
  };

  const exportCSV = () => {
    const header = [
      "Roll No",
      "Admission No",
      "Student Name",
      "Class",
      "Subject",
      "Exam",
      "Marks Obtained",
      "Maximum Marks",
      "Percentage",
      "Grade",
      "Result",
    ];

    const rows = filteredResults.map((r) => [
      r.roll_no ?? "",
      r.admission_no,
      r.student_name,
      classLabel(r),
      r.subject_name,
      r.exam_name,
      r.result === "absent" ? "Absent" : r.marks_obtained ?? "",
      r.max_marks,
      r.percentage === null ? "" : `${r.percentage}%`,
      r.grade ?? "",
      RESULT_LABELS[r.result],
    ]);

    const csv = [header, ...rows]
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "teacher-exam-results.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  // Full-page loader (same as the dashboard) until the API answers
  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading results" />
      </div>
    );
  }

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-600">
              <Award size={18} />
              Teacher Portal
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Exam Results</h1>
            <p className="mt-1 text-sm text-slate-500">
              Review marks, grades, and student performance in your subjects
              {loaded?.data?.academic_year ? ` (${loaded.data.academic_year.name})` : ""}.
            </p>
          </div>

          <button
            onClick={exportCSV}
            disabled={filteredResults.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#27348b] px-4 py-3 text-sm font-semibold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={18} />
            Export Results
          </button>
        </div>

        {loaded?.error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-10 text-center">
            <AlertCircle className="mx-auto mb-3 text-red-400" size={30} />
            <h3 className="font-semibold text-red-800">Could not load results</h3>
            <p className="mt-1 text-sm text-red-600">{loaded.error}</p>
            <button
              onClick={() => setReloadKey((k) => k + 1)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              <RefreshCw size={16} />
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard title="Results in Report" value={stats.total} icon={<Users size={20} />} tone="indigo" />
              <StatCard title="Passed" value={stats.passed} icon={<CheckCircle2 size={20} />} tone="green" />
              <StatCard title="Failed" value={stats.failed} icon={<XCircle size={20} />} tone="red" />
              <StatCard
                title="Average Percentage"
                value={stats.average === null ? "--" : `${stats.average}%`}
                icon={<TrendingUp size={20} />}
                tone="blue"
              />
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center gap-2">
                <Filter size={19} className="text-indigo-600" />
                <h2 className="text-lg font-bold text-slate-900">Filter Results</h2>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <FilterField label="Class">
                  <select value={selectedClass} onChange={(event) => setSelectedClass(event.target.value)} className={inputClass}>
                    <option value="all">All Classes</option>
                    {options.classes.map(([id, text]) => (
                      <option key={id} value={id}>{text}</option>
                    ))}
                  </select>
                </FilterField>

                <FilterField label="Subject">
                  <select value={selectedSubject} onChange={(event) => setSelectedSubject(event.target.value)} className={`${inputClass} capitalize`}>
                    <option value="all">All Subjects</option>
                    {options.subjects.map(([id, text]) => (
                      <option key={id} value={id}>{text}</option>
                    ))}
                  </select>
                </FilterField>

                <FilterField label="Examination">
                  <select value={selectedExam} onChange={(event) => setSelectedExam(event.target.value)} className={`${inputClass} capitalize`}>
                    <option value="all">All Exams</option>
                    {options.exams.map(([id, text]) => (
                      <option key={id} value={id}>{text}</option>
                    ))}
                  </select>
                </FilterField>

                <FilterField label="Performance">
                  <select value={performanceFilter} onChange={(event) => setPerformanceFilter(event.target.value)} className={inputClass}>
                    <option value="all">All Students</option>
                    <option value="pass">Passed</option>
                    <option value="fail">Failed</option>
                    <option value="absent">Absent</option>
                    <option value="above75">Above 75%</option>
                    <option value="below50">Below 50%</option>
                  </select>
                </FilterField>

                <FilterField label="Search Student">
                  <div className="relative">
                    <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Name, roll or admission no."
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                </FilterField>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-500">
                  Showing <span className="font-semibold text-slate-800">{filteredResults.length}</span> result(s)
                </p>
                <button onClick={resetFilters} className="rounded-lg bg-[#27348b] px-3 py-2 text-sm font-semibold text-white">
                  Reset Filters
                </button>
              </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 p-4 sm:p-6">
                <h2 className="text-lg font-bold text-slate-900">Student Performance</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Grades come from the exam's grading scale. Pass means marks at or above the paper's pass marks.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-4 font-semibold">Roll No.</th>
                      <th className="px-5 py-4 font-semibold">Student</th>
                      <th className="px-5 py-4 font-semibold">Class</th>
                      <th className="px-5 py-4 font-semibold">Subject</th>
                      <th className="px-5 py-4 font-semibold">Exam</th>
                      <th className="px-5 py-4 font-semibold">Marks</th>
                      <th className="px-5 py-4 font-semibold">Percentage</th>
                      <th className="px-5 py-4 font-semibold">Grade</th>
                      <th className="px-5 py-4 font-semibold">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredResults.map((result) => (
                      <tr key={result.id} className="transition hover:bg-slate-50/70">
                        <td className="px-5 py-4 font-semibold text-slate-700">{result.roll_no ?? "--"}</td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold uppercase text-indigo-700">
                              {result.student_name
                                .split(" ")
                                .map((part) => part[0])
                                .slice(0, 2)
                                .join("")}
                            </div>
                            <div>
                              <p className="font-semibold capitalize text-slate-900">{result.student_name}</p>
                              <p className="text-xs text-slate-500">{result.admission_no}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-slate-600">{classLabel(result)}</td>
                        <td className="px-5 py-4 capitalize text-slate-600">{result.subject_name}</td>
                        <td className="px-5 py-4 text-slate-600">
                          <p className="capitalize">{result.exam_name}</p>
                          <p className="text-xs text-slate-400">
                            {result.published ? "Published" : `Exam ${result.exam_status}`}
                          </p>
                        </td>
                        <td className="px-5 py-4 font-semibold text-slate-800">
                          {result.result === "absent"
                            ? "--"
                            : `${formatNumber(result.marks_obtained ?? 0)}/${formatNumber(result.max_marks)}`}
                        </td>
                        <td className="px-5 py-4">
                          {result.percentage === null ? (
                            <span className="text-slate-400">--</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="w-12 font-medium text-slate-700">{result.percentage}%</span>
                              <div className="h-2 w-16 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={`h-full rounded-full ${result.result === "pass" ? "bg-emerald-500" : "bg-red-500"}`}
                                  style={{ width: `${Math.min(100, result.percentage)}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${gradeStyle(result)}`}>
                            {result.grade ?? "--"}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${RESULT_STYLES[result.result]}`}>
                            {RESULT_LABELS[result.result]}
                          </span>
                        </td>
                      </tr>
                    ))}

                    {filteredResults.length === 0 && (
                      <tr>
                        <td colSpan={9} className="px-6 py-14 text-center">
                          <Search size={32} className="mx-auto mb-3 text-slate-300" />
                          <p className="font-semibold text-slate-700">No results found</p>
                          <p className="mt-1 text-sm text-slate-500">
                            {results.length === 0
                              ? "Results appear here after you save marks on Enter Marks."
                              : "Try changing the filters or search term."}
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-slate-100 bg-slate-50 p-4 sm:grid-cols-3 sm:p-6">
                <SummaryItem label="Pass Rate" value={stats.passRate === null ? "--" : `${stats.passRate}%`} />
                <SummaryItem label="Students Passed" value={`${stats.passed} / ${stats.passed + stats.failed}`} />
                <SummaryItem label="Failed / Absent" value={`${stats.failed} / ${stats.absent}`} />
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function FilterField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-700">
        {label}
      </label>
      {children}
    </div>
  );
}

function StatCard({
  title,
  value,
  icon,
  tone,
}: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  tone: "indigo" | "green" | "red" | "blue";
}) {
  const tones = {
    indigo: "bg-indigo-50 text-indigo-600",
    green: "bg-emerald-50 text-emerald-600",
    red: "bg-red-50 text-red-600",
    blue: "bg-blue-50 text-blue-600",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
        </div>
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${tones[tone]}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-bold text-slate-900">{value}</p>
    </div>
  );
}
