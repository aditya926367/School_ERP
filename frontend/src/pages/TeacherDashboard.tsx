// Teacher Dashboard: every number comes from GET /api/teacher/dashboard,
// for the logged-in teacher only.

import { useEffect, useState } from "react";
import type { ElementType } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  FileText,
  Megaphone,
  RefreshCw,
  Users,
} from "lucide-react";

import DotsLoader from "../components/common/DotsLoader";
import { getTeacherDashboard, type TeacherDashboardData } from "../../api/teacherDashboardApi";

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

// "09:30:00" -> "09:30"
const shortTime = (t: string | null) => (t ? t.slice(0, 5) : "");

const classLabel = (c: { class_name: string; section_name: string }) =>
  `Class ${c.class_name} - ${c.section_name}`;

function TeacherDashboard() {
  const navigate = useNavigate();

  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<{ key: number; data: TeacherDashboardData | null; error: string }>({
    key: -1,
    data: null,
    error: "",
  });

  useEffect(() => {
    let cancelled = false;
    getTeacherDashboard(5)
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

  if (!data && !loaded.error) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading dashboard" />
      </div>
    );
  }

  const summary = data?.summary;

  // Today's attendance across the sections they are class teacher of
  const attendance = (data?.class_attendance ?? []).reduce(
    (sum, a) => ({
      total: sum.total + a.total_students,
      recorded: sum.recorded + a.recorded_students,
      present: sum.present + a.present + a.late,
      absent: sum.absent + a.absent,
    }),
    { total: 0, recorded: 0, present: 0, absent: 0 }
  );
  const counted = attendance.present + attendance.absent;
  const attendancePct = counted > 0 ? Math.round((attendance.present / counted) * 100) : null;
  const isClassTeacher = (data?.class_attendance.length ?? 0) > 0;

  const pendingHomework = summary?.pending_homework_evaluation ?? 0;

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Teacher Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">
            {data ? (
              <>
                Welcome, <span className="font-medium capitalize text-gray-700">{data.teacher.full_name}</span>
                {data.teacher.designation ? <span className="capitalize"> · {data.teacher.designation}</span> : null}
                {data.academic_year ? ` · Academic year ${data.academic_year.name}` : ""}
              </>
            ) : (
              "Here's your teaching overview for today."
            )}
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
          No current academic year is set yet. Ask the school admin to set one to see your classes.
        </div>
      )}

      {/* Teacher Statistics */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="My Classes"
          value={String(summary?.assigned_sections ?? 0)}
          subtitle={
            summary?.assigned_sections
              ? `${summary.assigned_subjects} subject(s) assigned`
              : "No classes assigned yet"
          }
          icon={BookOpen}
          onClick={() => navigate("/teacher/classes")}
        />

        <StatCard
          title="My Students"
          value={String(summary?.assigned_students ?? 0)}
          subtitle="Across all your classes"
          icon={Users}
          onClick={() => navigate("/teacher/students")}
        />

        <StatCard
          title="Today's Attendance"
          value={!isClassTeacher || attendancePct === null ? "—" : `${attendancePct}%`}
          subtitle={
            !isClassTeacher
              ? "You are not a class teacher"
              : attendance.recorded === 0
                ? "Not marked yet today"
                : `${attendance.recorded} of ${attendance.total} students marked`
          }
          icon={ClipboardCheck}
          onClick={() => navigate("/teacher/mark-attendance")}
        />

        <StatCard
          title="Pending Homework"
          value={String(pendingHomework)}
          subtitle={
            pendingHomework > 0
              ? "Submissions to evaluate"
              : `${summary?.published_homework ?? 0} homework published`
          }
          icon={FileText}
          onClick={() => navigate("/teacher/homework")}
        />
      </div>

      {/* Today's Timetable + Quick Actions */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between border-b px-6 py-4">
            <div>
              <h2 className="font-semibold text-gray-800">Today's Timetable</h2>
              <p className="mt-1 text-xs text-gray-500">
                {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "2-digit", month: "short" })} ·{" "}
                {summary?.today_periods ?? 0} period(s)
              </p>
            </div>
            <CalendarDays size={20} className="text-[#27348b]" />
          </div>

          {data && data.today_timetable.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-gray-500">No classes scheduled for you today.</p>
          ) : (
            <div className="divide-y">
              {data?.today_timetable.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-11 w-24 flex-col items-center justify-center rounded-lg bg-gray-50 text-xs font-semibold text-gray-700">
                      <span>{shortTime(item.start_time) || `Period ${item.period_no ?? ""}`}</span>
                      {item.end_time && <span className="font-normal text-gray-500">{shortTime(item.end_time)}</span>}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-800">
                        {item.subject_name ?? item.title ?? item.period_type ?? "Period"}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {classLabel(item)}
                        {item.room_no ? ` • Room ${item.room_no}` : ""}
                      </p>
                    </div>
                  </div>
                  {item.period_no != null && (
                    <span className="w-fit rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                      Period {item.period_no}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-gray-800">Quick Actions</h2>
          <p className="mt-1 text-xs text-gray-500">Frequently used teaching tools</p>

          <div className="mt-5 space-y-3">
            <QuickAction
              icon={ClipboardCheck}
              title="Mark Attendance"
              subtitle="Record today's attendance"
              onClick={() => navigate("/teacher/mark-attendance")}
            />
            <QuickAction
              icon={FileText}
              title="Add Homework"
              subtitle="Create new assignment"
              onClick={() => navigate("/teacher/homework")}
            />
            <QuickAction
              icon={BookOpen}
              title="Enter Marks"
              subtitle="Update student marks"
              onClick={() => navigate("/teacher/enter-marks")}
            />
            <QuickAction
              icon={Users}
              title="View Students"
              subtitle="See your students"
              onClick={() => navigate("/teacher/students")}
            />
          </div>
        </div>
      </div>

      {/* My Classes */}
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b px-6 py-4">
          <h2 className="font-semibold text-gray-800">My Classes</h2>
          <p className="mt-1 text-xs text-gray-500">
            Sections where you are class teacher or teach a period this year
          </p>
        </div>

        {data && data.assigned_classes.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-gray-500">
            No classes are assigned to you yet. The school admin assigns class teachers and timetable periods.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 p-6 md:grid-cols-3">
            {data?.assigned_classes.map((item) => {
              const today = data.class_attendance.find((a) => a.section_id === item.section_id);
              const todayCounted = today ? today.present + today.late + today.absent : 0;
              return (
                <div key={item.section_id} className="rounded-xl border border-gray-200 p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-base font-semibold text-gray-800">{classLabel(item)}</p>
                      <p className="mt-1 text-sm text-gray-500">
                        {item.is_class_teacher ? "Class teacher" : "Subject teacher"}
                      </p>
                    </div>
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#27348b]/10 text-[#27348b]">
                      <BookOpen size={18} />
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-gray-50 p-3">
                      <p className="text-xs text-gray-500">Students</p>
                      <p className="mt-1 font-semibold text-gray-800">{item.total_students}</p>
                    </div>
                    <div className="rounded-lg bg-gray-50 p-3">
                      <p className="text-xs text-gray-500">Today's attendance</p>
                      <p className="mt-1 font-semibold text-gray-800">
                        {!today
                          ? "—"
                          : today.recorded_students === 0
                            ? "Not marked"
                            : todayCounted > 0
                              ? `${Math.round(((today.present + today.late) / todayCounted) * 100)}%`
                              : "On leave"}
                      </p>
                      {today && today.unrecorded_students > 0 && today.recorded_students > 0 && (
                        <p className="text-[11px] text-amber-600">{today.unrecorded_students} not marked</p>
                      )}
                    </div>
                  </div>

                  {item.is_class_teacher && (
                    <button
                      type="button"
                      onClick={() => navigate("/teacher/mark-attendance")}
                      className="mt-4 text-xs font-medium text-[#27348b] hover:underline"
                    >
                      {today && today.recorded_students > 0 ? "View / edit attendance" : "Mark today's attendance"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Homework + Announcements */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b px-6 py-4">
            <div>
              <h2 className="font-semibold text-gray-800">Recent Homework</h2>
              <p className="mt-1 text-xs text-gray-500">Homework you have given</p>
            </div>
            <FileText size={19} className="text-[#27348b]" />
          </div>

          {data && data.recent_homework.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-gray-500">No homework given yet.</p>
          ) : (
            <div className="divide-y">
              {data?.recent_homework.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => navigate("/teacher/homework")}
                  className="flex w-full items-center justify-between gap-3 px-6 py-4 text-left hover:bg-gray-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-800">{h.title}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      {h.subject_name} • {classLabel(h)} • Due {formatDate(h.due_date)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                      h.pending_evaluation > 0 ? "bg-amber-50 text-amber-700" : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {h.pending_evaluation > 0 ? `${h.pending_evaluation} to check` : h.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b px-6 py-4">
            <div>
              <h2 className="font-semibold text-gray-800">School Announcements</h2>
              <p className="mt-1 text-xs text-gray-500">Recent announcements and notices for teachers</p>
            </div>
            <Megaphone size={19} className="text-[#27348b]" />
          <div className="divide-y">
            <p className="p-4 text-sm text-gray-500">No homework data available.</p>
          </div>

          {data && data.recent_announcements.length === 0 && data.recent_notices.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-gray-500">No announcements right now.</p>
          ) : (
            <div className="space-y-3 p-6">
              {data?.recent_announcements.map((a) => (
                <div key={`a-${a.id}`} className="rounded-lg bg-gray-50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-gray-800">{a.title}</p>
                    <span className="shrink-0 text-[11px] text-gray-500">{formatDate(a.published_at)}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-gray-500">{a.content}</p>
                </div>
              ))}
              {data?.recent_notices.map((n) => (
                <div key={`n-${n.id}`} className="rounded-lg bg-gray-50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-gray-800">{n.title}</p>
                    <span className="shrink-0 text-[11px] text-gray-500">{formatDate(n.published_at)}</span>
                  </div>
                  <p className="mt-1 text-xs capitalize text-gray-500">Notice · {n.notice_type}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {data && data.upcoming_exams.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b px-6 py-4">
            <h2 className="font-semibold text-gray-800">Upcoming Exams</h2>
            <p className="mt-1 text-xs text-gray-500">Exams for the subjects you teach</p>
          </div>
          <div className="divide-y">
            {data.upcoming_exams.map((e) => (
              <div key={e.exam_subject_id} className="flex items-center justify-between px-6 py-4 text-sm">
                <div>
                  <p className="font-medium text-gray-800">
                    {e.exam_name} · {e.subject_name}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">{classLabel(e)}</p>
                </div>
                <span className="text-xs text-gray-600">
                  {formatDate(e.exam_date)}
                  {e.start_time ? ` · ${shortTime(e.start_time)}` : ""}
                </span>
              </div>
            ))}

          <div className="space-y-3 p-6">
            <p className="text-sm text-gray-500">No announcements available.</p>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  onClick,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: ElementType;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-xl border border-gray-200 bg-white p-5 text-left shadow-sm transition hover:border-[#27348b]/30 hover:shadow"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <h3 className="mt-2 text-2xl font-bold text-gray-800">{value}</h3>
          <p className="mt-1 text-xs text-gray-500">{subtitle}</p>
        </div>
        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#27348b]/10 text-[#27348b]">
          <Icon size={21} />
        </div>
      </div>
    </button>
  );
}

function QuickAction({
  icon: Icon,
  title,
  subtitle,
  onClick,
}: {
  icon: ElementType;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left transition hover:border-[#27348b]/30 hover:bg-gray-50"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#27348b]/10 text-[#27348b]">
        <Icon size={18} />
      </div>
      <div>
        <p className="text-sm font-medium text-gray-800">{title}</p>
        <p className="mt-0.5 text-[11px] text-gray-500">{subtitle}</p>
      </div>
    </button>
  );
}

export default TeacherDashboard;




export default TeacherDashboard;
