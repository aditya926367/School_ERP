// Admin > Results: per-exam results from the backend (/api/admin/results).
// Marks come from Marks & Grades; grades from the exam's grading scale.
// Publishing is per exam and makes results visible to students and parents.

import { Fragment, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import Pagination from "../../components/common/Pagination";
import DotsLoader from "../../components/common/DotsLoader";
import {
  Search,
  GraduationCap,
  Users,
  Award,
  CheckCircle2,
  XCircle,
  Clock,
  Download,
  FileText,
  Send,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { getAcademicYears } from "../../../api/admin/academicYearApi";
import { getExams, type Exam } from "../../../api/admin/examApi";
import {
  getExamResults,
  publishExamResults,
  type ExamResults,
  type StudentExamResult,
} from "../../../api/admin/resultApi";
import SummaryCard from "../../components/common/SummaryCard";

type StatusFilter = "All" | "pass" | "fail" | "pending";

function errorText(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

function studentName(r: StudentExamResult) {
  return `${r.student.first_name} ${r.student.last_name ?? ""}`.trim();
}

// "2" + "A" -> "Class 2-A"
function classLabel(r: StudentExamResult) {
  const name = r.section.classes.name;
  return `${/^class\b/i.test(name) ? name : `Class ${name}`}-${r.section.name}`;
}

// "45.00" -> "45", "45.50" -> "45.5"
function num(value: string | null) {
  if (value === null) return "--";
  return String(Number(value));
}

function formatDate(value: string | null) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const STATUS_LABEL: Record<string, string> = {
  pass: "Pass",
  fail: "Fail",
  pending: "Pending",
  absent: "Absent",
};

const STATUS_STYLE: Record<string, string> = {
  pass: "bg-emerald-100 text-emerald-700",
  fail: "bg-red-100 text-red-700",
  pending: "bg-amber-100 text-amber-700",
  absent: "bg-slate-100 text-slate-600",
};

const EXAM_STATUS_STYLE: Record<string, string> = {
  scheduled: "bg-indigo-100 text-indigo-700",
  ongoing: "bg-amber-100 text-amber-700",
  completed: "bg-indigo-100 text-indigo-700",
  published: "bg-emerald-100 text-emerald-700",
};

// Same card as the rest of the admin pages (colourful on admin pages)
function StatCard({
  title,
  value,
  icon,
  color,
}: {
  title: string;
  value: string | number;
  icon: ReactNode;
  color: string;
}) {
  return <SummaryCard label={title} value={value} icon={icon} iconClassName={color} iconBackgroundClassName="" />;
}

function Badge({ children, color }: { children: ReactNode; color: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold capitalize ${color}`}
    >
      {children}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  return (
    <Badge color={STATUS_STYLE[status] ?? "bg-slate-100 text-slate-600"}>
      {status === "pass" && <CheckCircle2 size={14} className="mr-1" />}
      {status === "fail" && <XCircle size={14} className="mr-1" />}
      {status === "pending" && <Clock size={14} className="mr-1" />}
      {STATUS_LABEL[status] ?? status}
    </Badge>
  );
}

export default function AdminResults() {
  // Exams of the current academic year (scheduled or later have a student list)
  const [exams, setExams] = useState<Exam[]>([]);
  const [yearName, setYearName] = useState("");
  const [examsLoading, setExamsLoading] = useState(true);
  const [examsError, setExamsError] = useState("");
  const [examId, setExamId] = useState("");

  // Results of the selected exam; "loading" = the last answer is for another request
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<{
    key: string;
    data: ExamResults | null;
    error: string;
  } | null>(null);

  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const years = await getAcademicYears();
        const current = years.find((y) => y.is_current);
        if (!current) {
          if (!cancelled) setExamsError("No current academic year is set.");
          return;
        }
        const all = await getExams(current.id);
        if (cancelled) return;
        const withRoster = all.filter((e) => e.status !== "planned");
        setYearName(current.name);
        setExams(withRoster);
        // Start on the exam most likely to need attention
        const first =
          withRoster.find((e) => e.status === "completed") ??
          withRoster.find((e) => e.status === "published") ??
          withRoster[0];
        if (first) setExamId(first.id);
      } catch (error) {
        if (!cancelled) setExamsError(errorText(error, "Could not load exams."));
      } finally {
        if (!cancelled) setExamsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const requestKey = `${examId}:${reloadKey}`;

  useEffect(() => {
    if (!examId) return;
    let cancelled = false;
    getExamResults(examId)
      .then((res) => {
        if (!cancelled) setLoaded({ key: requestKey, data: res, error: "" });
      })
      .catch((error: unknown) => {
        if (!cancelled)
          setLoaded({
            key: requestKey,
            data: null,
            error: errorText(error, "Could not load results."),
          });
      });
    return () => {
      cancelled = true;
    };
  }, [examId, requestKey]);

  const resultsLoading = Boolean(examId) && loaded?.key !== requestKey;
  const data = resultsLoading ? null : loaded?.data ?? null;
  const resultsError = resultsLoading ? "" : loaded?.error ?? "";

  // New exam: clear filters and messages
  function changeExam(id: string) {
    setExamId(id);
    setSearch("");
    setClassFilter("All");
    setStatusFilter("All");
    setExpanded(null);
    setNotice(null);
    setPage(1);
  }

  const results = useMemo(() => data?.results ?? [], [data]);
  const selectedExam = exams.find((e) => e.id === examId) ?? null;
  const examStatus = data?.exam.status ?? selectedExam?.status ?? "";

  const classes = useMemo(
    () => [...new Set(results.map(classLabel))].sort(),
    [results]
  );

  const filteredResults = useMemo(() => {
    const query = search.trim().toLowerCase();
    return results.filter(
      (r) =>
        (!query ||
          `${studentName(r)} ${r.student.admission_no}`.toLowerCase().includes(query)) &&
        (classFilter === "All" || classLabel(r) === classFilter) &&
        (statusFilter === "All" || r.overall_status === statusFilter)
    );
  }, [results, search, classFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredResults.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedResults = filteredResults.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const graded = results.filter((r) => r.percentage !== null);
  const averagePercentage =
    graded.length > 0
      ? graded.reduce((sum, r) => sum + (r.percentage ?? 0), 0) / graded.length
      : null;
  const decided = (data?.passed ?? 0) + (data?.failed ?? 0);
  const passRate = decided > 0 ? ((data?.passed ?? 0) / decided) * 100 : null;

  const canPublish =
    examStatus === "completed" && results.length > 0 && (data?.pending ?? 0) === 0;
  const publishHint =
    examStatus === "published"
      ? `Published${data?.exam.published_at ? ` on ${formatDate(data.exam.published_at)}` : ""}`
      : examStatus !== "completed"
        ? "Mark the exam Completed on the Exams page to publish."
        : results.length === 0
          ? "No marks entered yet."
          : (data?.pending ?? 0) > 0
            ? `${data?.pending} student(s) still have pending marks.`
            : "Students and parents will see results after publishing.";

  async function handlePublish() {
    if (!data || !canPublish) return;
    if (
      !window.confirm(
        `Publish results of "${data.exam.name}" for ${results.length} student(s)? Students and parents will be able to see them. This cannot be undone.`
      )
    )
      return;
    setPublishing(true);
    setNotice(null);
    try {
      const res = await publishExamResults(data.exam.id);
      setNotice({ type: "success", text: `Results published (${res.published_records} marks records).` });
      setExams((list) => list.map((e) => (e.id === data.exam.id ? { ...e, status: "published" } : e)));
      setReloadKey((k) => k + 1);
    } catch (error) {
      setNotice({ type: "error", text: errorText(error, "Could not publish results.") });
    } finally {
      setPublishing(false);
    }
  }

  function exportCSV() {
    const headers = [
      "Admission No",
      "Student Name",
      "Class",
      "Examination",
      "Subjects",
      "Marks Obtained",
      "Total Marks",
      "Percentage",
      "Grade",
      "Result",
      "Publication Status",
    ];

    const rows = filteredResults.map((r) => [
      r.student.admission_no,
      studentName(r),
      classLabel(r),
      data?.exam.name ?? "",
      r.subjects.length,
      num(r.total_obtained_marks),
      num(r.total_maximum_marks),
      r.percentage === null ? "" : `${r.percentage.toFixed(2)}%`,
      r.overall_grade ?? "",
      STATUS_LABEL[r.overall_status] ?? r.overall_status,
      examStatus === "published" ? "Published" : "Not published",
    ]);

    const escapeCSV = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
    const csv = [headers, ...rows].map((row) => row.map(escapeCSV).join(",")).join("\r\n");
    const blob = new Blob(["﻿", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `results-${(data?.exam.name ?? "exam").replace(/\s+/g, "-").toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  if (examsLoading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading exams" />
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      {/* Heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">Examination Results</h1>
          <p className="mt-1 text-sm text-slate-500">
            Review student performance and publish results
            {yearName ? ` for ${yearName}` : ""}.
          </p>
        </div>

        <button
          type="button"
          onClick={exportCSV}
          disabled={filteredResults.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download size={18} />
          Export CSV
        </button>
      </div>

      {examsError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center text-sm text-red-700">
          <AlertCircle className="mx-auto mb-2 text-red-400" size={26} />
          {examsError}
        </div>
      ) : exams.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-12 text-center">
          <FileText size={32} className="mx-auto mb-3 text-slate-300" />
          <p className="font-medium text-slate-700">No exams with students yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Create an exam and move it to Scheduled on the Exams page, then enter marks.
          </p>
        </div>
      ) : (
        <>
          {/* Exam picker + publish */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label htmlFor="exam" className="text-sm font-medium text-slate-700">
                  Examination
                </label>
                <select
                  id="exam"
                  value={examId}
                  onChange={(event) => changeExam(event.target.value)}
                  className="min-w-[240px] rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                >
                  {exams.map((exam) => (
                    <option key={exam.id} value={exam.id}>
                      {exam.name} ({exam.status})
                    </option>
                  ))}
                </select>
                {examStatus && (
                  <Badge color={EXAM_STATUS_STYLE[examStatus] ?? "bg-slate-100 text-slate-600"}>
                    {examStatus}
                  </Badge>
                )}
              </div>

              <div className="flex flex-col items-start gap-1 lg:items-end">
                {examStatus !== "published" && (
                  <button
                    type="button"
                    onClick={handlePublish}
                    disabled={!canPublish || publishing || resultsLoading}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    <Send size={16} />
                    {publishing ? "Publishing..." : "Publish Results"}
                  </button>
                )}
                <p
                  className={`text-xs ${
                    examStatus === "published" ? "font-semibold text-emerald-700" : "text-slate-500"
                  }`}
                >
                  {examStatus === "published" && <CheckCircle2 size={13} className="mr-1 inline" />}
                  {publishHint}
                </p>
              </div>
            </div>

            {notice && (
              <div
                className={`mt-3 rounded-lg px-3 py-2 text-sm ${
                  notice.type === "success" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                }`}
              >
                {notice.text}
              </div>
            )}
          </div>

          {/* Statistics */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Students"
              value={data?.total_students ?? 0}
              icon={<Users size={22} />}
              color="bg-indigo-100 text-indigo-600"
            />
            <StatCard
              title="Pass Rate"
              value={passRate === null ? "--" : `${passRate.toFixed(1)}%`}
              icon={<GraduationCap size={22} />}
              color="bg-emerald-100 text-emerald-600"
            />
            <StatCard
              title="Average Percentage"
              value={averagePercentage === null ? "--" : `${averagePercentage.toFixed(1)}%`}
              icon={<Award size={22} />}
              color="bg-amber-100 text-amber-600"
            />
            <StatCard
              title="Pending Marks"
              value={data?.pending ?? 0}
              icon={<Clock size={22} />}
              color="bg-violet-100 text-violet-600"
            />
          </div>

          {/* Filters */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="relative">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Search name or admission no..."
                  aria-label="Search results"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <select
                value={classFilter}
                onChange={(event) => {
                  setClassFilter(event.target.value);
                  setPage(1);
                }}
                aria-label="Filter by class"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
              >
                <option value="All">All classes</option>
                {classes.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value as StatusFilter);
                  setPage(1);
                }}
                aria-label="Filter by result"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
              >
                <option value="All">All results</option>
                <option value="pass">Pass</option>
                <option value="fail">Fail</option>
                <option value="pending">Pending</option>
              </select>
            </div>
          </div>

          {/* Results table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="font-semibold text-slate-900">Student Results</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {filteredResults.length} record(s) found · click a student to see subject marks
                </p>
              </div>
              <GraduationCap size={22} className="text-slate-400" />
            </div>

            {resultsLoading ? (
              <div className="py-16">
                <DotsLoader block label="Loading results" />
              </div>
            ) : resultsError ? (
              <div className="px-5 py-12 text-center">
                <AlertCircle className="mx-auto mb-2 text-red-400" size={28} />
                <p className="font-medium text-red-700">Could not load results</p>
                <p className="mt-1 text-sm text-red-600">{resultsError}</p>
                <button
                  onClick={() => setReloadKey((k) => k + 1)}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                >
                  <RefreshCw size={15} />
                  Try again
                </button>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                      <tr>
                        <th className="px-5 py-4 font-semibold">Student</th>
                        <th className="px-5 py-4 font-semibold">Class</th>
                        <th className="px-5 py-4 font-semibold">Subjects</th>
                        <th className="px-5 py-4 font-semibold">Marks</th>
                        <th className="px-5 py-4 font-semibold">Percentage</th>
                        <th className="px-5 py-4 font-semibold">Grade</th>
                        <th className="px-5 py-4 font-semibold">Result</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {paginatedResults.map((r) => {
                        const open = expanded === r.student.id;
                        return (
                          <Fragment key={r.student.id}>
                            <tr
                              onClick={() => setExpanded(open ? null : r.student.id)}
                              className="cursor-pointer hover:bg-slate-50"
                            >
                              <td className="px-5 py-4">
                                <div className="flex items-start gap-2">
                                  {open ? (
                                    <ChevronDown size={16} className="mt-0.5 text-slate-400" />
                                  ) : (
                                    <ChevronRight size={16} className="mt-0.5 text-slate-400" />
                                  )}
                                  <div>
                                    <p className="font-semibold text-slate-900">{studentName(r)}</p>
                                    <p className="mt-1 text-xs text-slate-500">
                                      {r.student.admission_no}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-5 py-4 text-slate-600">{classLabel(r)}</td>
                              <td className="px-5 py-4 text-slate-600">{r.subjects.length}</td>
                              <td className="px-5 py-4 font-medium text-slate-800">
                                {num(r.total_obtained_marks)} / {num(r.total_maximum_marks)}
                              </td>
                              <td className="px-5 py-4 text-slate-700">
                                {r.percentage === null ? "--" : `${r.percentage.toFixed(1)}%`}
                              </td>
                              <td className="px-5 py-4">
                                {r.overall_grade ? (
                                  <Badge color="bg-indigo-100 text-indigo-700">{r.overall_grade}</Badge>
                                ) : (
                                  <span className="text-slate-400">--</span>
                                )}
                              </td>
                              <td className="px-5 py-4">
                                <StatusBadge status={r.overall_status} />
                              </td>
                            </tr>

                            {open && (
                              <tr className="bg-slate-50">
                                <td colSpan={7} className="px-5 py-3">
                                  <table className="w-full text-xs">
                                    <thead className="text-left text-gray-500">
                                      <tr>
                                        <th className="py-1.5 pr-4 font-semibold">Subject</th>
                                        <th className="py-1.5 pr-4 font-semibold">Marks</th>
                                        <th className="py-1.5 pr-4 font-semibold">Pass Marks</th>
                                        <th className="py-1.5 pr-4 font-semibold">Grade</th>
                                        <th className="py-1.5 pr-4 font-semibold">Result</th>
                                        <th className="py-1.5 font-semibold">Remarks</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                      {r.subjects.map((s) => (
                                        <tr key={s.exam_subject_id}>
                                          <td className="py-1.5 pr-4 font-medium capitalize text-slate-800">
                                            {s.subject.name}
                                          </td>
                                          <td className="py-1.5 pr-4 text-slate-700">
                                            {s.attendance_status === "absent"
                                              ? "Absent"
                                              : `${num(s.marks_obtained)} / ${num(s.max_marks)}`}
                                          </td>
                                          <td className="py-1.5 pr-4 text-slate-500">{num(s.pass_marks)}</td>
                                          <td className="py-1.5 pr-4 text-slate-700">{s.grade ?? "--"}</td>
                                          <td className="py-1.5 pr-4">
                                            <span
                                              className={`rounded-full px-2 py-0.5 font-semibold ${
                                                STATUS_STYLE[s.result_status] ?? "bg-slate-100 text-slate-600"
                                              }`}
                                            >
                                              {STATUS_LABEL[s.result_status] ?? s.result_status}
                                            </span>
                                          </td>
                                          <td className="py-1.5 text-slate-500">{s.remarks ?? ""}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}

                      {filteredResults.length === 0 && (
                        <tr>
                          <td colSpan={7} className="px-5 py-12 text-center">
                            <FileText size={32} className="mx-auto mb-3 text-slate-300" />
                            <p className="font-medium text-slate-700">No results found</p>
                            <p className="mt-1 text-sm text-slate-500">
                              {results.length === 0
                                ? "No marks have been entered for this exam yet."
                                : "Try changing your search or filters."}
                            </p>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  currentPage={safePage}
                  totalPages={totalPages}
                  totalItems={filteredResults.length}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                  pageSizes={[5, 10, 20, 50]}
                  itemLabel="results"
                />
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
