// src/pages/StudentDashboard.tsx
// Dashboard for the signed-in student. Everything comes from GET /api/student/dashboard
// using the same school session as the other roles (token from login, silent refresh).
// The server works out which student it is from the session; modules the school has
// switched off (feature_access) are hidden.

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
import DotsLoader from "../components/common/DotsLoader";
import { getStudentDashboard } from "../../api/studentDashboardApi";
import type { StudentDashboardData } from "../../api/studentDashboardApi";
import { ApiError } from "../../api/apiClient";
import { SCHOOL_SESSION_CHANGED, getAccessToken } from "../utils/schoolAuth";

const TIME_ZONE = "Asia/Kolkata";

const quickLinks = [
  { label: "My Attendance", description: "View attendance history", icon: ClipboardCheck, href: "/student/attendance", color: "text-emerald-600 bg-emerald-50", feature: "ATTENDANCE" },
  { label: "My Results", description: "Check marks and grades", icon: GraduationCap, href: "/student/results", color: "text-violet-600 bg-violet-50", feature: "EXAMINATION" },
  { label: "My Timetable", description: "View your class schedule", icon: CalendarDays, href: "/student/timetable", color: "text-blue-600 bg-blue-50", feature: "TIMETABLE" },
  { label: "My Homework", description: "Review assignments", icon: BookOpen, href: "/student/homework", color: "text-amber-600 bg-amber-50", feature: "HOMEWORK" },
];

function getGreeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: TIME_ZONE }).format(new Date())
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: TIME_ZONE });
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

function errorText(error: unknown) {
  const status = error instanceof ApiError ? error.status : undefined;
  if (status === 401) return "Please sign in again.";
  if (status === 403) return "Access denied.";
  if (status === 404) return "No active student profile is linked to this login. Contact the school office.";
  return error instanceof Error && error.message ? error.message : "Could not load your dashboard. Please retry.";
}

export default function StudentDashboard() {
  const [version, setVersion] = useState(0);

  // Remount on session changes (logout / another login in another tab) so old data is never shown
  useEffect(() => {
    const reset = () => setVersion((v) => v + 1);
    const storage = (event: StorageEvent) => {
      if (
        event.key === null ||
        event.key === "logged_in_user" ||
        event.key === "role" ||
        (event.key === "token" && !event.newValue)
      ) {
        reset();
      }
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
  const [result, setResult] = useState<{ attempt: number; data: StudentDashboardData | null; error: string }>({
    attempt: -1,
    data: null,
    error: "",
  });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const session = localStorage.getItem("logged_in_user");
    const sameSession = () => session === localStorage.getItem("logged_in_user") && !!getAccessToken();

    const timer = window.setTimeout(() => {
      if (!active) return;
      active = false;
      controller.abort();
      setResult((prev) => ({ attempt, data: prev.data, error: "The server is taking too long. Please retry." }));
    }, 30000);

    getStudentDashboard({ recentLimit: 5, signal: controller.signal })
      .then((data) => {
        if (!active) return;
        if (sameSession()) setResult({ attempt, data, error: "" });
        else setResult({ attempt, data: null, error: "Your session changed. Please sign in again or retry." });
      })
      .catch((error) => {
        if (active) setResult((prev) => ({ attempt, data: prev.data, error: errorText(error) }));
      })
      .finally(() => window.clearTimeout(timer));

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);

  const loading = result.attempt !== attempt;
  const retry = () => setAttempt((v) => v + 1);

  if (!result.data && loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading your dashboard" />
      </div>
    );
  }

  if (!result.data) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <div role="alert" className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <AlertCircle className="mx-auto text-red-500" size={36} />
          <h2 className="mt-3 font-bold text-slate-900">Could not load your dashboard</h2>
          <p className="mt-2 text-sm text-slate-500">{result.error}</p>
          <button
            type="button"
            onClick={retry}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <RefreshCw size={15} /> Try again
          </button>
        </div>
      </div>
    );
  }

  return <DashboardBody data={result.data} error={result.error} loading={loading} refresh={retry} />;
}

function DashboardBody({
  data,
  error,
  loading,
  refresh,
}: {
  data: StudentDashboardData;
  error: string;
  loading: boolean;
  refresh: () => void;
}) {
  const on = (code: string) => data.feature_access?.[code] === true;

  const today = new Date().toLocaleDateString("en-IN", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const { student, enrollment, academic_year: year } = data;
  const firstName = student.full_name.split(" ")[0] || "Student";

  const attendanceOn = on("ATTENDANCE") && !!year;
  const att = data.attendance;
  const attPercent = attendanceOn ? toPercent(att?.attendance_percentage) : null;
  const minRequired = att?.minimum_required_percentage ?? 75;
  const recordedDays = att?.recorded_days ?? 0;

  const homeworkOn = on("HOMEWORK") && !data.setup_required;
  const homework = data.homework?.summary;

  const feesOn = on("FEES") && !!year;
  const finance = data.finance?.summary;
  const outstanding = Number(finance?.total_outstanding ?? 0);

  const examsOn = on("EXAMINATION");
  const results = examsOn ? data.recent_results ?? [] : [];
  const latestResult = results[0];
  const latestPercent = toPercent(latestResult?.percentage);
  const exams = examsOn ? data.upcoming_exams ?? [] : [];

  const timetableOn = on("TIMETABLE");
  const timetable = timetableOn ? data.today_timetable ?? [] : [];

  const holidaysOn = on("HOLIDAY");
  const holidays = holidaysOn ? data.upcoming_holidays ?? [] : [];

  const updatesOn = on("ANNOUNCEMENT") || on("NOTICE");
  const comm = data.communication;
  const updates = [
    ...(on("ANNOUNCEMENT") ? comm?.recent_announcements ?? [] : []).map((a) => ({
      id: `a-${a.id}`,
      kind: "announcement" as const,
      title: a.title,
      description: a.content,
      date: a.published_at,
      priority: a.priority,
    })),
    ...(on("NOTICE") ? comm?.recent_notices ?? [] : []).map((n) => ({
      id: `n-${n.id}`,
      kind: "notice" as const,
      title: n.title,
      description: n.reference_no ? `Ref. ${n.reference_no}` : n.notice_type ?? "",
      date: n.published_at,
      priority: n.priority,
    })),
  ]
    .sort((a, b) => new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime())
    .slice(0, 5);

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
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
              type="button"
              onClick={refresh}
              disabled={loading}
              title="Refresh"
              aria-label="Refresh dashboard"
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

      {error && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Showing the last loaded data. {error}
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
              Admission No.: {student.admission_no ?? "—"}
              {enrollment?.class_teacher_name ? ` · Class teacher: ${enrollment.class_teacher_name}` : ""}
            </p>
          </div>
        </div>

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
      </section>

      {/* Overview cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Attendance"
          value={attPercent === null ? "—" : `${attPercent}%`}
          subtitle={
            attendanceOn
              ? `${(att?.present_days ?? 0) + (att?.late_days ?? 0)} of ${recordedDays} days present`
              : "Attendance unavailable"
          }
          icon={<ClipboardCheck size={22} />}
          color="bg-emerald-50 text-emerald-600"
          trend={
            attPercent === null
              ? "No attendance recorded yet"
              : attPercent >= minRequired
                ? `Above the ${minRequired}% minimum`
                : `Below the ${minRequired}% minimum`
          }
        />
        <SummaryCard
          title="Latest Result"
          value={latestPercent === null ? "—" : `${latestPercent}%`}
          subtitle={!examsOn ? "Examination unavailable" : latestResult ? latestResult.exam_name : "No results published"}
          icon={<TrendingUp size={22} />}
          color="bg-blue-50 text-blue-600"
          trend={latestResult?.result_status ? `Status: ${latestResult.result_status}` : `${exams.length} upcoming exam paper(s)`}
        />
        <SummaryCard
          title="Pending Homework"
          value={homeworkOn ? String(homework?.pending_homework ?? 0) : "—"}
          subtitle={
            homeworkOn
              ? `${homework?.total_homework ?? 0} assigned · ${homework?.submitted_homework ?? 0} submitted`
              : "Homework unavailable"
          }
          icon={<BookOpen size={22} />}
          color="bg-violet-50 text-violet-600"
          trend={homeworkOn && homework?.overdue_homework ? `${homework.overdue_homework} overdue` : "Nothing overdue"}
        />
        <SummaryCard
          title="Pending Fees"
          value={feesOn ? formatMoney(outstanding) : "—"}
          subtitle={feesOn ? `${finance?.pending_invoices ?? 0} unpaid invoice(s)` : "Fee data unavailable"}
          icon={<Wallet size={22} />}
          color="bg-amber-50 text-amber-600"
          trend={
            !feesOn
              ? "Current academic year"
              : Number(finance?.overdue_amount ?? 0) > 0
                ? `${formatMoney(finance?.overdue_amount)} overdue`
                : `Paid ${formatMoney(finance?.total_paid)}`
          }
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

            {!attendanceOn || recordedDays === 0 ? (
              <div className="mt-6">
                <Empty
                  text={
                    !on("ATTENDANCE")
                      ? "Attendance is not enabled."
                      : !year
                        ? "No current academic year."
                        : "No attendance records available."
                  }
                />
              </div>
            ) : (
              <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-center">
                <div className="flex shrink-0 flex-col items-center justify-center sm:w-40">
                  <div
                    className="relative flex h-36 w-36 items-center justify-center rounded-full"
                    style={{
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
                  <p className="border-t border-slate-100 pt-3 text-xs leading-5 text-slate-500">
                    Attendance percentage counts present and late days; leave is not counted against you.
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* Results */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <SectionHeader title="Academic Performance" subtitle="Your latest published results">
              <TrendingUp size={21} className="text-indigo-600" />
            </SectionHeader>

            <div className="mt-5 space-y-5">
              {results.length === 0 && (
                <Empty text={examsOn ? "No results have been published yet." : "Examination is not enabled."} />
              )}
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

            {examsOn && (
              <Link
                to="/student/results"
                className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                View My Results <ChevronRight size={17} />
              </Link>
            )}
          </section>

          {/* Upcoming exams */}
          {examsOn && (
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
              <Link
                to="/student/exams"
                className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                All Exams <ChevronRight size={16} />
              </Link>
            </section>
          )}
        </div>

        {/* Right side */}
        <div className="space-y-6">
          {/* Timetable */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <SectionHeader title="Today's Timetable" subtitle="Your class schedule">
              <Clock3 size={21} className="text-indigo-600" />
            </SectionHeader>

            <div className="mt-5 space-y-4">
              {timetable.length === 0 && (
                <Empty text={timetableOn ? "No classes scheduled for today." : "Timetable is not enabled."} />
              )}
              {timetable.map((item, index) => (
                <div key={item.id} className="flex gap-3">
                  <div className="flex w-[76px] shrink-0 flex-col items-center">
                    <span className="text-xs font-semibold text-slate-700">
                      {formatTime(item.start_time) || `P${item.period_no}`}
                    </span>
                    <div className="mt-2 flex flex-1 flex-col items-center">
                      <span className={`h-2.5 w-2.5 rounded-full ${index === 0 ? "bg-indigo-600" : "bg-slate-300"}`} />
                      {index !== timetable.length - 1 && <span className="mt-1 w-px flex-1 bg-slate-200" />}
                    </div>
                  </div>

                  <div className="mb-1 flex-1 rounded-xl bg-slate-50 p-3">
                    <p className="text-sm font-semibold text-slate-800">
                      {item.subject_name ?? item.title ?? item.period_type ?? "Period"}
                    </p>
                    {item.end_time && (
                      <p className="mt-1 text-xs text-slate-400">Until {formatTime(item.end_time)}</p>
                    )}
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

            {timetableOn && (
              <Link
                to="/student/timetable"
                className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Full Timetable <ChevronRight size={16} />
              </Link>
            )}
          </section>

          {/* Notices and announcements */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <SectionHeader title="School Updates" subtitle="Announcements and notices">
              <div className="relative rounded-xl bg-amber-50 p-2.5 text-amber-600">
                <Bell size={20} />
                {(comm?.summary?.unread_notifications ?? 0) > 0 && (
                  <span className="absolute -right-1 -top-1 rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
                    {comm?.summary?.unread_notifications}
                  </span>
                )}
              </div>
            </SectionHeader>

            <div className="mt-4 space-y-4">
              {updates.length === 0 && (
                <Empty text={updatesOn ? "No announcements or notices." : "Announcements and notices are not enabled."} />
              )}
              {updates.map((u) => {
                const urgent = u.priority === "high" || u.priority === "urgent";
                return (
                  <div key={u.id} className="border-b border-slate-100 pb-4 last:border-0 last:pb-0">
                    <div className="flex items-start gap-2.5">
                      <div
                        className={`mt-0.5 rounded-lg p-2 ${
                          urgent
                            ? "bg-red-50 text-red-600"
                            : u.kind === "announcement"
                              ? "bg-blue-50 text-blue-600"
                              : "bg-amber-50 text-amber-600"
                        }`}
                      >
                        {urgent ? <AlertCircle size={17} /> : u.kind === "announcement" ? <Megaphone size={17} /> : <FileText size={17} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold text-slate-800">{u.title}</h3>
                        {u.description && <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{u.description}</p>}
                        <p className="mt-2 text-xs font-medium text-slate-400">{formatDate(u.date)}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {on("ANNOUNCEMENT") && (
              <Link
                to="/student/announcements"
                className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                All Announcements <ChevronRight size={16} />
              </Link>
            )}
          </section>

          {/* Holidays */}
          {holidaysOn && (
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
          )}
        </div>
      </div>

      {/* Quick access */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-900">Quick Access</h2>
          <p className="mt-1 text-sm text-slate-500">Open your personal student services.</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {quickLinks
            .filter((link) => on(link.feature))
            .map((link) => {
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
                  <ChevronRight
                    size={18}
                    className="shrink-0 text-slate-400 transition group-hover:translate-x-1 group-hover:text-indigo-600"
                  />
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
