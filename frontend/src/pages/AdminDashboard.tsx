// Admin Dashboard: every number on this page comes from GET /api/admin/dashboard.

import DotsLoader from "../components/common/DotsLoader";
import { useEffect, useState } from "react";
import {
  Users,
  GraduationCap,
  ClipboardCheck,
  IndianRupee,
  UserPlus,
  BookOpen,
  CalendarDays,
  FileText,
  RefreshCw,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import { getAdminDashboard } from "../../api/dashboardApi";
import type { AdminDashboardData } from "../../api/dashboardApi";

// The API also returns which modules are enabled for this school.
// A missing value is treated as enabled (older API responses).
type DashboardWithFeatures = AdminDashboardData & {
  feature_access?: Record<string, boolean>;
};

function formatRupees(value: string | number) {
  const amount = Number(value) || 0;
  return `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

type AttendanceGroup = {
  title: "Students" | "Teachers";
  total: number; // active students enrolled this year / active teachers
  marked: number; // attendance saved today
  present: number; // includes late
  late: number;
  absent: number;
  leave: number;
  to: string;
};

// One row of the attendance card: "Students" or "Teachers" with Present / Absent / On Leave
function AttendanceBlock({ group, onOpen }: { group: AttendanceGroup; onOpen: () => void }) {
  const singular = group.title === "Students" ? "student" : "teacher";
  const notMarked = Math.max(0, group.total - group.marked);
  const counted = group.present + group.absent; // leave is not counted against attendance
  const percent = counted > 0 ? Math.round((group.present / counted) * 1000) / 10 : null;

  const tiles = [
    {
      label: `${group.title} Present`,
      value: group.present,
      note: group.late ? `incl. ${group.late} late` : "",
      tone: "bg-green-50 text-green-700",
    },
    { label: `${group.title} Absent`, value: group.absent, note: "", tone: "bg-red-50 text-red-700" },
    { label: `${group.title} on Leave`, value: group.leave, note: "", tone: "bg-amber-50 text-amber-700" },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-900">
          {group.title}
          <span className="ml-2 font-normal text-gray-500">
            {group.total === 0
              ? `No active ${singular}s`
              : group.marked === 0
                ? `Not marked yet · ${group.total} ${singular}s`
                : `${group.marked} of ${group.total} marked${notMarked ? ` · ${notMarked} not marked` : ""}`}
          </span>
        </h3>
        <button type="button" onClick={onOpen} className="text-xs font-medium text-blue-600 hover:underline">
          {group.marked === 0 && group.total > 0 ? "Mark attendance" : "View"}
        </button>
      </div>

      <div className="mt-2 flex items-center gap-3">
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-gray-100">
          <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${percent ?? 0}%` }} />
        </div>
        <span className="w-14 text-right text-sm font-semibold text-gray-900">
          {percent === null ? "—" : `${percent}%`}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {tiles.map((t) => (
          <div key={t.label} className={`rounded-lg p-3 ${t.tone}`}>
            <p className="text-xs font-medium">{t.label}</p>
            <p className="mt-1 text-lg font-semibold">{t.value}</p>
            {t.note && <p className="text-[11px] opacity-80">{t.note}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const navigate = useNavigate();

  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<{ key: number; data: AdminDashboardData | null; error: string }>({
    key: -1,
    data: null,
    error: "",
  });

  useEffect(() => {
    let cancelled = false;
    getAdminDashboard()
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
  const data = loaded.data as DashboardWithFeatures | null;
  const isEnabled = (code: string) => data?.feature_access?.[code] !== false;
  const attendanceOn = isEnabled("ATTENDANCE");
  const feesOn = isEnabled("FEES");
  const holidaysOn = isEnabled("HOLIDAY");
  const year = data?.academic_year?.name;

  const attendance = data?.student_attendance;
  const recorded = attendance?.recorded_students ?? 0;
  const percent = attendance?.attendance_percentage ?? null;

  const stats: {
    title: string;
    value: string;
    icon: typeof Users;
    description: string;
    to: string;
    disabled?: boolean;
  }[] = [
    {
      title: "Total Students",
      value: String(data?.summary.total_students ?? 0),
      icon: Users,
      description: data
        ? year
          ? `Active students · ${data.summary.active_enrollments} enrolled in ${year}`
          : "Active students"
        : "Active students",
      to: "/admin/students",
    },
    {
      title: "Total Teachers",
      value: String(data?.summary.total_teachers ?? 0),
      icon: GraduationCap,
      description: data
        ? `Teaching staff · ${data.summary.total_classes} classes, ${data.summary.total_sections} sections`
        : "Teaching staff",
      to: "/addTeachers",
    },
    {
      title: "Student Attendance Today",
      value: recorded === 0 || percent === null ? "—" : `${percent}%`,
      icon: ClipboardCheck,
      description: data && recorded === 0 ? "Not marked yet today" : `${recorded} students marked`,
      to: "/admin/student-attendance",
    },
    {
      title: "Fee Collection",
      value: formatRupees(data?.finance.year_collection ?? 0),
      icon: IndianRupee,
      description: year ? `Academic year ${year}` : "This academic year",
      to: "/feeCollection",
    },
    attendanceOn
      ? {
          title: "Today's Attendance",
          value: recorded === 0 || percent === null ? "—" : `${percent}%`,
          icon: ClipboardCheck,
          description: data && recorded === 0 ? "Not marked yet today" : "Student attendance",
          to: "/admin/student-attendance",
        }
      : {
          title: "Today's Attendance",
          value: "—",
          icon: ClipboardCheck,
          description: "Attendance module is not enabled",
          to: "",
          disabled: true,
        },
    feesOn
      ? {
          title: "Fee Collection",
          value: formatRupees(data?.finance.year_collection ?? 0),
          icon: IndianRupee,
          description: year ? `Academic year ${year}` : "This academic year",
          to: "/feeCollection",
        }
      : {
          title: "Fee Collection",
          value: "—",
          icon: IndianRupee,
          description: "Fees module is not enabled",
          to: "",
          disabled: true,
        },
  ];

  // Students: present includes late; "not marked" = enrolled this year minus marked today
  const studentGroup: AttendanceGroup = {
    title: "Students",
    total: data?.summary.active_enrollments ?? 0,
    marked: recorded,
    present: (attendance?.present ?? 0) + (attendance?.late ?? 0),
    late: attendance?.late ?? 0,
    absent: attendance?.absent ?? 0,
    leave: attendance?.leave ?? 0,
    to: "/admin/student-attendance",
  };

  const teachers = data?.teacher_attendance;
  const teacherGroup: AttendanceGroup = {
    title: "Teachers",
    total: teachers?.total_teachers ?? 0,
    marked: teachers?.recorded_teachers ?? 0,
    present: (teachers?.present ?? 0) + (teachers?.late ?? 0),
    late: teachers?.late ?? 0,
    absent: teachers?.absent ?? 0,
    leave: teachers?.leave ?? 0,
    to: "/admin/staff-attendance",
  };

  const todayLabel = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  // One loader for the whole page until the first data arrives
  if (!data && !loaded.error) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading dashboard" />
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">
            {data
              ? `${data.school.name} (${data.school.school_code})${year ? ` · Academic year ${year}` : ""}`
              : "Overview of your school's activities and performance."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {loaded.error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          Could not load the dashboard: {loaded.error}
        </div>
      )}

      {data?.setup_required && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          No current academic year is set. Add one from the Add Student form or Academic Years to see
          attendance, enrollments and fees.
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <button
              type="button"
              key={stat.title}
              disabled={stat.disabled}
              onClick={() => stat.to && navigate(stat.to)}
              className="rounded-xl border border-gray-200 bg-white p-5 text-left shadow-sm transition hover:border-blue-200 hover:shadow disabled:cursor-default disabled:bg-gray-50 disabled:opacity-70 disabled:hover:border-gray-200 disabled:hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500">{stat.title}</p>
                  <p className="mt-2 text-2xl font-bold text-gray-900">{stat.value}</p>
                  <p className="mt-1 text-xs text-gray-500">{stat.description}</p>
                </div>

                <div className="rounded-lg bg-blue-50 p-3">
                  <Icon className="h-6 w-6 text-blue-600" />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Attendance Overview */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Today's Attendance</h2>
              <p className="mt-1 text-sm text-gray-500">{todayLabel}</p>
              <h2 className="text-lg font-semibold text-gray-900">Attendance Overview</h2>
              <p className="mt-1 text-sm text-gray-500">
                {!attendanceOn
                  ? "Attendance module is not enabled for this school"
                  : data && recorded === 0
                  ? "Today's attendance has not been marked yet"
                  : `Today's student attendance · ${recorded} marked`}
              </p>
            </div>

            <ClipboardCheck className="h-6 w-6 text-blue-600" />
          </div>

          <div className="mt-6">
            <div className="space-y-6">
              <AttendanceBlock group={studentGroup} onOpen={() => navigate(studentGroup.to)} />
              <AttendanceBlock group={teacherGroup} onOpen={() => navigate(teacherGroup.to)} />
            {attendanceOn && (
            <>
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">Present</span>
              <span className="font-semibold text-gray-900">{percent === null ? "—" : `${percent}%`}</span>
            </div>

            <div className="mt-2 h-3 overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-blue-600 transition-all"
                style={{ width: `${Math.min(100, percent ?? 0)}%` }}
              />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-4">
              <div className="rounded-lg bg-gray-50 p-4">
                <p className="text-xs text-gray-500">Present{attendance?.late ? ` (incl. ${attendance.late} late)` : ""}</p>
                <p className="mt-1 text-lg font-semibold text-gray-900">{presentCount}</p>
              </div>

              <div className="rounded-lg bg-gray-50 p-4">
                <p className="text-xs text-gray-500">Absent</p>
                <p className="mt-1 text-lg font-semibold text-gray-900">{attendance?.absent ?? 0}</p>
              </div>

              <div className="rounded-lg bg-gray-50 p-4">
                <p className="text-xs text-gray-500">Leave</p>
                <p className="mt-1 text-lg font-semibold text-gray-900">{attendance?.leave ?? 0}</p>
              </div>
            </div>
            </>
            )}

            <div className="mt-6 border-t border-gray-100 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-700">Upcoming holidays & events</h3>
                {holidaysOn && (
                  <button
                    type="button"
                    onClick={() => navigate("/admin/holidays-calendar")}
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    View calendar
                  </button>
                )}
              </div>
              {!holidaysOn ? (
                <p className="text-sm text-gray-500">Holiday calendar is not enabled for this school.</p>
              ) : data && data.upcoming_holidays.length === 0 ? (
                <p className="text-sm text-gray-500">Nothing scheduled.</p>
              ) : (
                <ul className="space-y-1.5">
                  {data?.upcoming_holidays.map((h) => (
                    <li key={h.id} className="flex items-center justify-between text-sm">
                      <span className="text-gray-800">{h.title}</span>
                      <span className="text-gray-500">
                        {formatDate(h.holiday_date)}
                        {h.end_date && h.end_date.slice(0, 10) !== h.holiday_date.slice(0, 10)
                          ? ` - ${formatDate(h.end_date)}`
                          : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Quick Actions</h2>

          <div className="mt-5 space-y-3">
            <button
              onClick={() => navigate("/admin/students")}
              className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50"
            >
              <UserPlus className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-medium text-gray-700">Add Student</span>
            </button>

            <button
              onClick={() => navigate("/addTeachers")}
              className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50"
            >
              <GraduationCap className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-medium text-gray-700">Add Teacher</span>
            </button>

            <button
              onClick={() => navigate("/admin/classes-sections")}
              className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50"
            >
              <BookOpen className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-medium text-gray-700">Manage Classes</span>
            </button>

            <button
              onClick={() => navigate("/admin/holidays-calendar")}
              className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50"
            >
              <CalendarDays className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-medium text-gray-700">Academic Calendar</span>
            </button>

            <button
              onClick={() => navigate("/admin/staff-attendance")}
              className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50"
            >
              <ClipboardCheck className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-medium text-gray-700">Staff Attendance</span>
            </button>
            {holidaysOn && (
              <button
                onClick={() => navigate("/admin/holidays-calendar")}
                className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50"
              >
                <CalendarDays className="h-5 w-5 text-blue-600" />
                <span className="text-sm font-medium text-gray-700">Academic Calendar</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Recent Admissions (students recently added in Admin > Students) */}
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Recent Admissions</h2>
            <p className="mt-1 text-sm text-gray-500">Recently admitted students</p>
          </div>

          <FileText className="h-6 w-6 text-blue-600" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-xs font-semibold uppercase text-gray-500">Student</th>
                <th className="px-6 py-3 text-xs font-semibold uppercase text-gray-500">Admission No</th>
                <th className="px-6 py-3 text-xs font-semibold uppercase text-gray-500">Class</th>
                <th className="px-6 py-3 text-xs font-semibold uppercase text-gray-500">Section</th>
                <th className="px-6 py-3 text-xs font-semibold uppercase text-gray-500">Admission Date</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-200">
              {!data && (
                <tr>
                  <td colSpan={5} className="px-6 py-6 text-center text-sm text-gray-500">
                    Could not load students.
                  </td>
                </tr>
              )}

              {data && data.recent_students.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-6 text-center text-sm text-gray-500">
                    No students added yet.
                  </td>
                </tr>
              )}

              {data?.recent_students.map((student) => (
                <tr
                  key={student.id}
                  onClick={() => navigate("/admin/students")}
                  className="cursor-pointer hover:bg-gray-50"
                >
                  <td className="px-6 py-4 text-sm font-medium capitalize text-gray-900">{student.name}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{student.admission_no}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{student.class_name ?? "—"}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{student.section_name ?? "—"}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{formatDate(student.admission_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
