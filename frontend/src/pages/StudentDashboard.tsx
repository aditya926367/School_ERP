// src/pages/StudentDashboard.tsx
// Dashboard for the signed-in student. Everything comes from GET /api/student/dashboard
// using the same school session as the other roles (token from login, silent refresh).

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  Clock3,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  Wallet,
  Bell,
  ChevronRight,
  MapPin,
  TrendingUp,
  FileText,
  AlertCircle,
  UserRound,
  RefreshCw,
  Megaphone,
  PartyPopper,
} from "lucide-react";
<<<<<<< HEAD

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DotsLoader from "../components/common/DotsLoader";
import { getStudentDashboard, type StudentDashboardData } from "../../api/studentPortalApi";
import { ApiError } from "../../api/apiClient";
import { SCHOOL_SESSION_CHANGED, getAccessToken } from "../utils/schoolAuth";

const displayPercent = (value: number | null) => value == null ? "—" : `${value}%`;
const money = (value: string | null) => value == null || value.trim() === "" || !Number.isFinite(Number(value)) ? "—" : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(value));
const date = (value: string | null) => value ? new Date(value).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) : "—";
const time = (value: string | null) => value?.slice(0, 5) ?? "—";

import DotsLoader from "../components/common/DotsLoader";
import { getStudentDashboard } from "../../api/studentDashboardApi";
import type { StudentDashboardData } from "../../api/studentDashboardApi";
>>>>>>> main

const quickLinks = [
  { label: "My Attendance", description: "View attendance history", icon: ClipboardCheck, href: "/student/attendance", color: "text-emerald-600 bg-emerald-50" },
  { label: "My Results", description: "Check marks and grades", icon: GraduationCap, href: "/student/results", color: "text-violet-600 bg-violet-50" },
  { label: "My Timetable", description: "View your class schedule", icon: CalendarDays, href: "/student/timetable", color: "text-blue-600 bg-blue-50" },
  { label: "My Homework", description: "Review assignments", icon: BookOpen, href: "/student/homework", color: "text-amber-600 bg-amber-50" },
];

function getGreeting() {
<<<<<<< HEAD
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(new Date()));

=======
  const hour = new Date().getHours();
>>>>>>> main
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function formatTime(value: string | null | undefined) {
  if (!value) return "";
  const [h, m] = value.split(":").map(Number);
  if (Number.isNaN(h)) return value;
  const suffix = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${String(m ?? 0).padStart(2, "0")} ${suffix}`;
}

function formatMoney(value: string | number | null | undefined) {
  const amount = Number(value ?? 0);
  return `₹${(Number.isFinite(amount) ? amount : 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function toPercent(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

export default function StudentDashboard() {
<<<<<<< HEAD
  const [version, setVersion] = useState(0);
  // Remount the data owner on session changes, clearing all old responses.
  useEffect(() => {
    const reset = () => setVersion(v => v + 1);
    const storage = (event: StorageEvent) => {
      if (event.key === null || event.key === "logged_in_user" || event.key === "role" || (event.key === "token" && !event.newValue)) reset();
    };
    window.addEventListener(SCHOOL_SESSION_CHANGED, reset);
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener(SCHOOL_SESSION_CHANGED, reset);
      window.removeEventListener("storage", storage);
    };
  }, []);
  return <DashboardRequest key={version} />;
}

function DashboardRequest() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; data?: StudentDashboardData; error?: string }>();
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const session = localStorage.getItem("logged_in_user");
    const sameSession = () => active && session === localStorage.getItem("logged_in_user") && !!getAccessToken();
    const timer = window.setTimeout(() => {
      if (active) setResult({ attempt, error: "The server is taking too long. Please retry." });
      active = false;
      controller.abort();
    }, 30000);
    getStudentDashboard(controller.signal).then(data => {
      if (sameSession()) setResult({ attempt, data });
      else if (active) setResult({ attempt, error: "Session changed. Please sign in again or retry." });
    }).catch(error => {
      if (!active) return;
      const status = error instanceof ApiError ? error.status : undefined;
      setResult({ attempt, error: status === 401 ? "Please sign in again." : status === 403 ? "Access denied." : status === 404 ? "No authorized active student profile found." : "Could not load your dashboard. Please retry." });
    }).finally(() => window.clearTimeout(timer));
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [attempt]);
  if (!result || result.attempt !== attempt) return <DotsLoader block size="lg" label="Loading your dashboard" />;
  if (!result.data) return <div className="m-6 rounded-xl border border-red-200 bg-white p-6" role="alert"><p>{result.error}</p><button type="button" className="mt-4 rounded-lg bg-indigo-700 px-4 py-2 text-white" onClick={() => setAttempt(v => v + 1)}>Retry</button></div>;
  return <DashboardBody data={result.data} refresh={() => setAttempt(v => v + 1)} />;
}

function DashboardBody({ data, refresh }: { data: StudentDashboardData; refresh: () => void }) {
  const on = (code: string) => data.feature_access[code] === true;
  const student = { name: data.student.full_name, admissionNo: data.student.admission_no ?? "—", className: data.enrollment?.class_name ?? "Not assigned", section: data.enrollment?.section_name ?? "—", rollNo: data.enrollment?.roll_no ?? "—", academicYear: data.academic_year?.name ?? "—" };
  const attendance = { percentage: on("ATTENDANCE") && data.academic_year ? data.attendance.attendance_percentage : null, present: data.attendance.present_days, absent: data.attendance.absent_days, total: data.attendance.recorded_days };
  const results = on("EXAMINATION") ? data.recent_results : [];
  const timetable = on("TIMETABLE") ? data.today_timetable : [];
  const notices = [...(on("ANNOUNCEMENT") ? data.communication.recent_announcements.map(a => ({ ...a, description: a.content, type: a.priority })) : []), ...(on("NOTICE") ? data.communication.recent_notices.map(n => ({ ...n, description: n.notice_type, type: n.priority })) : [])];
=======
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<{ key: number; data: StudentDashboardData | null; error: string }>({
    key: -1,
    data: null,
    error: "",
  });

  useEffect(() => {
    let cancelled = false;
    getStudentDashboard(5)
      .then((data) => {
        if (!cancelled) setLoaded({ key: reloadKey, data, error: "" });
      })
      .catch((err) => {
        if (!cancelled) {
          setLoaded((prev) => ({
            key: reloadKey,
            data: prev.data,
            error: err instanceof Error ? err.message : "Could not load the dashboard",
          }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const loading = loaded.key !== reloadKey;
  const data = loaded.data;
>>>>>>> main

  const today = new Date().toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  if (!data && !loaded.error) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading dashboard" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <AlertCircle className="mx-auto text-red-500" size={36} />
          <h2 className="mt-3 font-bold text-slate-900">Could not load your dashboard</h2>
          <p className="mt-2 text-sm text-slate-500">{loaded.error}</p>
          <button
            onClick={() => setReloadKey((k) => k + 1)}
            disabled={loading}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> Try again
          </button>
        </div>
      </div>
    );
  }

  const { student, enrollment, academic_year: year } = data;
  const firstName = student.full_name.split(" ")[0] || "Student";

  const att = data.attendance;
  const attPercent = toPercent(att?.attendance_percentage);
  const minRequired = att?.minimum_required_percentage ?? 75;
  const recordedDays = att?.recorded_days ?? 0;

  const homework = data.homework?.summary;
  const finance = data.finance?.summary;
  const outstanding = Number(finance?.total_outstanding ?? 0);

  const results = data.recent_results ?? [];
  const latestResult = results[0];
  const latestPercent = toPercent(latestResult?.percentage);

  const exams = data.upcoming_exams ?? [];
  const timetable = data.today_timetable ?? [];
  const holidays = data.upcoming_holidays ?? [];

  const comm = data.communication;
  const updates = [
    ...(comm?.recent_announcements ?? []).map((a) => ({
      id: `a-${a.id}`,
      kind: "announcement" as const,
      title: a.title,
      description: a.content,
      date: a.published_at,
      priority: a.priority,
    })),
    ...(comm?.recent_notices ?? []).map((n) => ({
      id: `n-${n.id}`,
      kind: "notice" as const,
      title: n.title,
      description: n.reference_no ? `Ref. ${n.reference_no}` : n.notice_type ?? "",
      date: n.published_at,
      priority: n.priority,
    })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5);

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div className="flex justify-end"><button type="button" onClick={refresh} className="rounded-lg border bg-white px-4 py-2 text-sm font-medium text-indigo-700">Refresh</button></div>
      {/* Welcome banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-700 via-indigo-600 to-violet-600 p-6 text-white shadow-sm sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-16 h-64 w-64 rounded-full border-[35px] border-white/10" />
        <div className="pointer-events-none absolute -bottom-24 right-40 h-48 w-48 rounded-full bg-white/5" />

        <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-indigo-100">
              {today}
              {data.school?.name ? ` · ${data.school.name}` : ""}
            </p>
            <h1 className="mt-3 text-2xl font-bold sm:text-3xl">
              {getGreeting()}, {firstName}!
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-100 sm:text-base">
              Keep track of your classes, attendance, results and school updates.
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              <Chip>
                {enrollment
                  ? `${enrollment.class_name}${enrollment.section_name ? ` - Section ${enrollment.section_name}` : ""}`
                  : "Class not assigned"}
              </Chip>
              {enrollment?.roll_no && <Chip>Roll No. {enrollment.roll_no}</Chip>}
              {year && <Chip>{year.name}</Chip>}
            </div>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            <button
              onClick={() => setReloadKey((k) => k + 1)}
              disabled={loading}
              title="Refresh"
              className="rounded-xl border border-white/20 bg-white/15 p-2.5 hover:bg-white/25 disabled:opacity-60"
            >
              <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
            </button>
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/15 sm:h-24 sm:w-24">
              <GraduationCap size={48} strokeWidth={1.5} />
            </div>
          </div>
        </div>
      </section>

      {loaded.error && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Showing the last loaded data. {loaded.error}
        </p>
      )}

      {/* Profile strip */}
      <section className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <UserRound size={24} />
          </div>
          <div>
            <h2 className="font-semibold text-slate-900">{student.full_name}</h2>
            <p className="mt-1 text-sm text-slate-500">
              Admission No.: {student.admission_no}
              {enrollment?.class_teacher_name ? ` · Class teacher: ${enrollment.class_teacher_name}` : ""}
            </p>
          </div>
        </div>

<<<<<<< HEAD
        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 size={15} />
          {data.setup_required ? "Enrollment setup required" : "Enrolled"}
        </span>
=======
        {data.setup_required ? (
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
            <AlertCircle size={15} />
            {!year ? "No current academic year" : "Not enrolled in a section yet"}
          </span>
        ) : (
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold capitalize text-emerald-700">
            {enrollment?.status ?? student.status}
          </span>
        )}
>>>>>>> main
      </section>

      {/* Overview cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Attendance"
<<<<<<< HEAD
          value={displayPercent(attendance.percentage)}
          subtitle={on("ATTENDANCE") && data.academic_year ? `${attendance.present} days present` : "Attendance unavailable"}
          icon={<ClipboardCheck size={22} />}
          color="bg-emerald-50 text-emerald-600"
          trend={attendance.percentage == null ? "No attendance percentage available" : "Current academic year"}
=======
          value={attPercent === null ? "—" : `${attPercent}%`}
          subtitle={`${(att?.present_days ?? 0) + (att?.late_days ?? 0)} of ${recordedDays} days present`}
          icon={<ClipboardCheck size={22} />}
          color="bg-emerald-50 text-emerald-600"
          trend={
            attPercent === null
              ? "No attendance recorded yet"
              : attPercent >= minRequired
                ? `Above the ${minRequired}% minimum`
                : `Below the ${minRequired}% minimum`
          }
>>>>>>> main
        />
        <SummaryCard
          title="Latest Result"
<<<<<<< HEAD
          value={displayPercent(results[0]?.percentage ?? null)}
          subtitle={results[0]?.exam_name ?? "No published results available"}
          icon={<TrendingUp size={22} />}
          color="bg-blue-50 text-blue-600"
          trend="Published examinations only"
=======
          value={latestPercent === null ? "—" : `${latestPercent}%`}
          subtitle={latestResult ? latestResult.exam_name : "No results published"}
          icon={<TrendingUp size={22} />}
          color="bg-blue-50 text-blue-600"
          trend={latestResult?.result_status ? `Status: ${latestResult.result_status}` : `${exams.length} upcoming exam paper(s)`}
>>>>>>> main
        />
        <SummaryCard
<<<<<<< HEAD
          title="Homework Pending"
          value={on("HOMEWORK") && !data.setup_required ? String(data.homework.summary.pending_homework) : "—"}
          subtitle={on("HOMEWORK") && !data.setup_required ? `${data.homework.summary.overdue_homework} overdue` : "Homework unavailable"}
=======
          title="Pending Homework"
          value={String(homework?.pending_homework ?? 0)}
          subtitle={`${homework?.total_homework ?? 0} assigned · ${homework?.submitted_homework ?? 0} submitted`}
>>>>>>> main
          icon={<BookOpen size={22} />}
          color="bg-violet-50 text-violet-600"
          trend={homework?.overdue_homework ? `${homework.overdue_homework} overdue` : "Nothing overdue"}
        />
        <SummaryCard
          title="Pending Fees"
<<<<<<< HEAD
          value={on("FEES") && data.academic_year ? money(data.finance.summary.total_outstanding) : "—"}
          subtitle={on("FEES") && data.academic_year ? `${data.finance.summary.pending_invoices} pending invoices` : "Fee data unavailable"}
          icon={<Wallet size={22} />}
          color="bg-amber-50 text-amber-600"
          trend="Current academic year"
=======
          value={formatMoney(outstanding)}
          subtitle={`${finance?.pending_invoices ?? 0} unpaid invoice(s)`}
          icon={<Wallet size={22} />}
          color="bg-amber-50 text-amber-600"
          trend={Number(finance?.overdue_amount ?? 0) > 0 ? `${formatMoney(finance?.overdue_amount)} overdue` : `Paid ${formatMoney(finance?.total_paid)}`}
>>>>>>> main
        />
      </section>

      {/* Main content grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {/* Attendance */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <SectionHeader title="My Attendance" subtitle={year ? `Academic year ${year.name}` : "Your attendance overview"}>
              <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
                <CalendarDays size={22} />
              </div>
            </SectionHeader>

            {!on("ATTENDANCE") || !data.academic_year || attendance.total === 0 ? <p className="mt-6 text-sm text-slate-500">{!on("ATTENDANCE") ? "Attendance is not enabled." : "No attendance records available."}</p> : <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-center">
              <div className="flex shrink-0 flex-col items-center justify-center sm:w-40">
                <div
                  className="relative flex h-36 w-36 items-center justify-center rounded-full"
                  style={{
<<<<<<< HEAD
                    background: `conic-gradient(#10b981 ${attendance.percentage ?? 0}%, #e2e8f0 ${attendance.percentage ?? 0}% 100%)`,
                  }}
                >
                  <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white">
                    <span className="text-3xl font-bold text-slate-900">
                      {displayPercent(attendance.percentage)}
                    </span>
                    <span className="mt-1 text-xs text-slate-500">Attendance</span>
                  </div>
                </div>
                <p className="mt-3 text-sm font-medium text-emerald-600">
                  Current academic year
                </p>
              </div>

              <div className="flex-1 space-y-4">
                <AttendanceRow
                  label="Present"
                  count={attendance.present}
                  total={attendance.total}
                  color="bg-emerald-500"
                />
                <AttendanceRow
                  label="Absent"
                  count={attendance.absent}
                  total={attendance.total}
                  color="bg-red-500"
                />
                <AttendanceRow
                  label="Late / Leave / Other recorded"
                  count={attendance.total - attendance.present - attendance.absent}
                  total={attendance.total}
                  color="bg-slate-400"
                />
                <p className="border-t border-slate-100 pt-3 text-xs leading-5 text-slate-500">
                  Attendance percentage counts present and late days; leave is excluded from the percentage denominator.
                </p>
=======
                    background: `conic-gradient(#10b981 ${attPercent ?? 0}%, #e2e8f0 ${attPercent ?? 0}% 100%)`,
                  }}
                >
                  <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white">
                    <span className="text-3xl font-bold text-slate-900">{attPercent === null ? "—" : `${attPercent}%`}</span>
                    <span className="mt-1 text-xs text-slate-500">Attendance</span>
                  </div>
                </div>
                {attPercent !== null && (
                  <p className={`mt-3 text-sm font-medium ${attPercent >= minRequired ? "text-emerald-600" : "text-red-600"}`}>
                    {attPercent >= minRequired ? "Keep it up!" : `Needs ${minRequired}%`}
                  </p>
                )}
              </div>

              <div className="flex-1 space-y-4">
                <AttendanceRow label="Present" count={att?.present_days ?? 0} total={recordedDays} color="bg-emerald-500" />
                <AttendanceRow label="Late" count={att?.late_days ?? 0} total={recordedDays} color="bg-amber-500" />
                <AttendanceRow label="Absent" count={att?.absent_days ?? 0} total={recordedDays} color="bg-red-500" />
                <AttendanceRow label="Leave" count={att?.leave_days ?? 0} total={recordedDays} color="bg-slate-400" />
>>>>>>> main
              </div>
            </div>}
          </section>

          {/* Results */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
<<<<<<< HEAD
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-slate-900">Academic Performance</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Recent published examination results
                </p>
              </div>
=======
            <SectionHeader title="Academic Performance" subtitle="Your latest published results">
>>>>>>> main
              <TrendingUp size={21} className="text-indigo-600" />
            </SectionHeader>

            <div className="mt-5 space-y-5">
<<<<<<< HEAD
              {!results.length && <p className="text-sm text-slate-500">{on("EXAMINATION") ? "No published results yet." : "Examination is not enabled."}</p>}
              {results.map(result => (
                <div key={`${result.exam_id}:${result.section_id}`} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
                  <span className="text-sm font-medium text-slate-700">{result.exam_name}</span>
                  <span className="text-sm font-semibold text-slate-900">{displayPercent(result.percentage)} · {result.result_status}</span>
                </div>
              ))}
            </div>

            {on("EXAMINATION") && <Link
              to="/student/results"
              className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              View My Results <ChevronRight size={17} />
            </Link>}
=======
              {results.length === 0 && <Empty text="No results have been published yet." />}
              {results.map((result) => {
                const pct = toPercent(result.percentage) ?? 0;
                return (
                  <div key={result.exam_id}>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-700">
                        {result.exam_name}
                        <span className="ml-2 text-xs text-slate-400">{result.subject_count} subjects</span>
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-slate-900">{pct}%</span>
                        {result.result_status && (
                          <span className="rounded-md bg-indigo-50 px-2 py-1 text-xs font-bold capitalize text-indigo-700">
                            {result.result_status}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${Math.min(pct, 100)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <Link
              to="/student/results"
              className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              View My Results <ChevronRight size={17} />
            </Link>
          </section>

          {/* Upcoming exams */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <SectionHeader title="Upcoming Exams" subtitle="Scheduled papers for your section">
              <FileText size={21} className="text-indigo-600" />
            </SectionHeader>
            <div className="mt-4 divide-y divide-slate-100">
              {exams.length === 0 && <Empty text="No upcoming exams." />}
              {exams.map((exam) => (
                <div key={exam.exam_subject_id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{exam.subject_name}</p>
                    <p className="text-xs text-slate-500">{exam.exam_name}</p>
                  </div>
                  <div className="text-right text-xs text-slate-500">
                    <p className="font-medium text-slate-700">{formatDate(exam.exam_date)}</p>
                    <p>
                      {formatTime(exam.start_time)}
                      {exam.room_no ? ` · Room ${exam.room_no}` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <Link to="/student/exams" className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              All Exams <ChevronRight size={16} />
            </Link>
>>>>>>> main
          </section>
        </div>

        {/* Right side */}
        <div className="space-y-6">
          {/* Timetable */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <SectionHeader title="Today's Timetable" subtitle="Your class schedule">
              <Clock3 size={21} className="text-indigo-600" />
            </SectionHeader>

            <div className="mt-5 space-y-4">
<<<<<<< HEAD
              {!timetable.length && <p className="text-sm text-slate-500">{on("TIMETABLE") ? "No periods scheduled today." : "Timetable is not enabled."}</p>}
              {timetable.map((item, index) => (
                <div key={item.id} className="flex gap-3">
                  <div className="flex w-[76px] shrink-0 flex-col items-center">
                    <span className="text-xs font-semibold text-slate-700">
                      {time(item.start_time)}{item.end_time ? `–${time(item.end_time)}` : ""}
                    </span>
=======
              {timetable.length === 0 && <Empty text="No classes scheduled for today." />}
              {timetable.map((item, index) => (
                <div key={item.id} className="flex gap-3">
                  <div className="flex w-[76px] shrink-0 flex-col items-center">
                    <span className="text-xs font-semibold text-slate-700">{formatTime(item.start_time) || `P${item.period_no}`}</span>
>>>>>>> main
                    <div className="mt-2 flex flex-1 flex-col items-center">
                      <span className={`h-2.5 w-2.5 rounded-full ${index === 0 ? "bg-indigo-600" : "bg-slate-300"}`} />
                      {index !== timetable.length - 1 && <span className="mt-1 w-px flex-1 bg-slate-200" />}
                    </div>
                  </div>

                  <div className="mb-1 flex-1 rounded-xl bg-slate-50 p-3">
                    <p className="text-sm font-semibold text-slate-800">
<<<<<<< HEAD
                      {item.subject_name ?? item.title ?? item.period_type ?? "Period"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{item.teacher_name ?? "—"}</p>
                    <p className="mt-2 flex items-center gap-1 text-xs text-slate-400">
                      <MapPin size={12} />
                      {item.room_no ?? "—"}
=======
                      {item.subject_name ?? item.title ?? item.period_type}
>>>>>>> main
                    </p>
                    {item.teacher_name && <p className="mt-1 text-xs text-slate-500">{item.teacher_name}</p>}
                    {item.room_no && (
                      <p className="mt-2 flex items-center gap-1 text-xs text-slate-400">
                        <MapPin size={12} />
                        Room {item.room_no}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>

<<<<<<< HEAD
            {on("TIMETABLE") && <Link
=======
            <Link
>>>>>>> main
              to="/student/timetable"
              className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Full Timetable <ChevronRight size={16} />
<<<<<<< HEAD
            </Link>}
=======
            </Link>
>>>>>>> main
          </section>

          {/* Notices and announcements */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <SectionHeader title="School Updates" subtitle="Announcements and notices">
              <div className="relative rounded-xl bg-amber-50 p-2.5 text-amber-600">
                <Bell size={20} />
                {(comm?.summary.unread_notifications ?? 0) > 0 && (
                  <span className="absolute -right-1 -top-1 rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
                    {comm?.summary.unread_notifications}
                  </span>
                )}
              </div>
            </SectionHeader>

            <div className="mt-4 space-y-4">
<<<<<<< HEAD
              {!notices.length && <p className="text-sm text-slate-500">{on("ANNOUNCEMENT") || on("NOTICE") ? "No announcements or notices available." : "Announcements and notices are not enabled."}</p>}
              {notices.map((notice) => (
                <div
                  key={notice.id}
                  className="border-b border-slate-100 pb-4 last:border-0 last:pb-0"
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`mt-0.5 rounded-lg p-2 ${
                        notice.type === "important"
                          ? "bg-red-50 text-red-600"
                          : notice.type === "assignment"
                            ? "bg-amber-50 text-amber-600"
                            : "bg-blue-50 text-blue-600"
                      }`}
                    >
                      {notice.type === "important" ? (
                        <AlertCircle size={17} />
                      ) : notice.type === "assignment" ? (
                        <BookOpen size={17} />
                      ) : (
                        <FileText size={17} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-slate-800">
                        {notice.title}
                      </h3>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        {notice.description}
                      </p>
                      <p className="mt-2 text-xs font-medium text-slate-400">
                        {date(notice.published_at)}
                      </p>
=======
              {updates.length === 0 && <Empty text="No announcements or notices." />}
              {updates.map((u) => {
                const urgent = u.priority === "high" || u.priority === "urgent";
                return (
                  <div key={u.id} className="border-b border-slate-100 pb-4 last:border-0 last:pb-0">
                    <div className="flex items-start gap-2.5">
                      <div className={`mt-0.5 rounded-lg p-2 ${urgent ? "bg-red-50 text-red-600" : u.kind === "announcement" ? "bg-blue-50 text-blue-600" : "bg-amber-50 text-amber-600"}`}>
                        {urgent ? <AlertCircle size={17} /> : u.kind === "announcement" ? <Megaphone size={17} /> : <FileText size={17} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold text-slate-800">{u.title}</h3>
                        {u.description && <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{u.description}</p>}
                        <p className="mt-2 text-xs font-medium text-slate-400">{formatDate(u.date)}</p>
                      </div>
>>>>>>> main
                    </div>
                  </div>
                );
              })}
            </div>
            <Link
              to="/student/announcements"
              className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              All Announcements <ChevronRight size={16} />
            </Link>
          </section>

          {/* Holidays */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <SectionHeader title="Upcoming Holidays" subtitle="School calendar">
              <PartyPopper size={21} className="text-indigo-600" />
            </SectionHeader>
            <div className="mt-4 space-y-3">
              {holidays.length === 0 && <Empty text="No upcoming holidays." />}
              {holidays.map((h) => (
                <div key={h.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium text-slate-700">{h.title}</span>
                  <span className="text-xs text-slate-500">
                    {formatDate(h.holiday_date)}
                    {h.end_date && h.end_date !== h.holiday_date ? ` – ${formatDate(h.end_date)}` : ""}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Quick access */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-900">Quick Access</h2>
          <p className="mt-1 text-sm text-slate-500">Open your personal student services.</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {quickLinks.filter(link => on(({ "/student/attendance": "ATTENDANCE", "/student/results": "EXAMINATION", "/student/timetable": "TIMETABLE", "/student/homework": "HOMEWORK" } as Record<string, string>)[link.href])).map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.label}
                to={link.href}
                className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
              >
                <div className={`rounded-xl p-3 ${link.color}`}>
                  <Icon size={22} />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-slate-800">{link.label}</h3>
                  <p className="mt-1 text-xs text-slate-500">{link.description}</p>
                </div>
<<<<<<< HEAD
                <ChevronRight
                  size={18}
                  className="shrink-0 text-slate-400 transition group-hover:translate-x-1 group-hover:text-indigo-600"
                />
=======
                <ChevronRight size={18} className="shrink-0 text-slate-400 transition group-hover:translate-x-1 group-hover:text-indigo-600" />
>>>>>>> main
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return <span className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium ring-1 ring-white/20">{children}</span>;
}

function SectionHeader({ title, subtitle, children }: { title: string; subtitle: string; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <h2 className="font-bold text-slate-900">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">{text}</p>;
}

type SummaryCardProps = {
  title: string;
  value: string;
  subtitle: string;
  icon: ReactNode;
  color: string;
  trend: string;
};

function SummaryCard({ title, value, subtitle, icon, color, trend }: SummaryCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
        </div>
        <div className={`rounded-xl p-3 ${color}`}>{icon}</div>
      </div>
      <p className="mt-3 text-xs text-slate-500">{subtitle}</p>
      <div className="mt-4 border-t border-slate-100 pt-3 text-xs font-medium text-slate-600">{trend}</div>
    </div>
  );
}

function AttendanceRow({ label, count, total, color }: { label: string; count: number; total: number; color: string }) {
  const percentage = total > 0 ? (count / total) * 100 : 0;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3 text-sm">
        <span className="text-slate-600">{label}</span>
        <span className="font-semibold text-slate-800">
          {count} <span className="font-normal text-slate-400">/ {total}</span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}
