// Parent Dashboard: every figure comes from GET /api/parent/dashboard.
// The parent sees only the children the admin linked in Admin > Parents.
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  IndianRupee,
  Megaphone,
  RefreshCw,
  UserRound,
  Users,
} from "lucide-react";

import DotsLoader from "../components/common/DotsLoader";
import { getParentDashboard } from "../../api/parentPortalApi";
import type { ParentDashboardData } from "../../api/parentPortalApi";

type Loaded = { key: string; data?: ParentDashboardData; error?: string };

const card = "rounded-xl border border-gray-200 bg-white shadow-sm";

const money = (value: string | number | null | undefined) =>
  `₹${(Number(value) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const shortDate = (value: string | null | undefined) =>
  value
    ? new Date(value.length === 10 ? `${value}T00:00:00` : value).toLocaleDateString("en-IN", { day: "numeric", month: "short" })
    : "—";

const time = (value: string | null) => (value ? value.slice(0, 5) : "");

function Stat({ label, value, note, icon, tone = "text-gray-500", onClick }: {
  label: string;
  value: string;
  note: string;
  icon: ReactNode;
  tone?: string;
  onClick?: () => void;
}) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      className={`${card} flex justify-between p-5 text-left transition hover:shadow-md disabled:cursor-default disabled:hover:shadow-sm`}>
      <div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="mt-2 text-2xl font-bold text-gray-800">{value}</p>
        <p className={`mt-1 text-xs ${tone}`}>{note}</p>
      </div>
      <span className="text-[#27348b]">{icon}</span>
    </button>
  );
}

function Panel({ title, sub, icon, children }: { title: string; sub?: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className={card}>
      <div className="flex items-center gap-3 border-b px-6 py-4">
        {icon && <span className="text-[#27348b]">{icon}</span>}
        <div>
          <h2 className="font-semibold text-gray-800">{title}</h2>
          {sub && <p className="text-xs text-gray-500">{sub}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

const Empty = ({ text }: { text: string }) => <p className="p-5 text-sm text-gray-500">{text}</p>;

export default function ParentDashboard() {
  const navigate = useNavigate();
  const [childId, setChildId] = useState<string>();
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState<Loaded>();

  const key = `${childId ?? ""}|${reloadKey}`;
  const loading = result?.key !== key;

  useEffect(() => {
    let active = true;
    getParentDashboard(childId).then(
      (data) => { if (active) setResult({ key, data }); },
      (error) => {
        // Keep the last loaded data on screen; show the error above it
        const message = error instanceof Error ? error.message : "Could not load the dashboard.";
        if (active) setResult((prev) => ({ key, data: prev?.data, error: message }));
      },
    );
    return () => { active = false; };
    // key covers childId and reloadKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // While another child loads, the previous data stays on screen
  const data = result?.data;

  if (!data) {
    if (result?.error) {
      return (
        <div className="flex min-h-[60vh] items-center justify-center p-6">
          <div className={`${card} max-w-md p-6 text-center`}>
            <p className="font-semibold text-gray-900">Could not load your dashboard</p>
            <p className="mt-2 text-sm text-gray-500">{result.error}</p>
            <button type="button" onClick={() => setReloadKey((k) => k + 1)}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#27348b] px-4 py-2 text-sm font-semibold text-white">
              <RefreshCw size={16} /> Try again
            </button>
          </div>
        </div>
      );
    }
    return <DotsLoader block size="lg" label="Loading your dashboard" />;
  }

  const child = data.child_dashboard;
  const selected = data.children.find((c) => c.id === data.selected_child_id);
  const on = (code: string) => data.feature_access[code] === true;
  const attendance = child?.attendance.attendance_percentage;
  const lowAttendance = attendance != null && attendance < (child?.attendance.minimum_required_percentage ?? 75);
  const latestResult = child?.recent_results.find((r) => r.percentage != null);

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Welcome, {data.parent.full_name}</h1>
          <p className="mt-1 text-sm text-gray-500">
            Your child's academics, attendance, fees and school activities{data.school ? ` at ${data.school.name}` : ""}.
          </p>
        </div>
        {data.children.length > 1 && (
          <label className="text-sm text-gray-600">
            Child{" "}
            <select
              className="ml-1 h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none focus:border-[#27348b]"
              value={data.selected_child_id ?? ""}
              onChange={(event) => setChildId(event.target.value)}
              disabled={loading}
            >
              {data.children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name}{c.class_name ? ` · Class ${c.class_name}${c.section_name ? `-${c.section_name}` : ""}` : ""}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {result?.error && (
        <p role="alert" className="text-sm text-red-700">{result.error}</p>
      )}

      {data.children.length === 0 ? (
        <div className={`${card} p-8 text-center`}>
          <Users className="mx-auto text-gray-300" size={36} />
          <p className="mt-3 font-semibold text-gray-800">No child linked to your account yet</p>
          <p className="mt-1 text-sm text-gray-500">Please contact the school office to link your child.</p>
        </div>
      ) : (
        <div className={`relative space-y-6 ${loading ? "opacity-60" : ""}`}>
          {/* Child profile */}
          <div className={`${card} p-6`}>
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#27348b] text-lg font-bold text-white">
                  {(selected?.full_name ?? "?").charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-800">{selected?.full_name}</h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Admission no. {selected?.admission_no}
                    {child?.enrollment
                      ? ` · Class ${child.enrollment.class_name}${child.enrollment.section_name ? `-${child.enrollment.section_name}` : ""}${child.enrollment.roll_no ? ` · Roll ${child.enrollment.roll_no}` : ""}`
                      : " · Not enrolled this year"}
                  </p>
                  {child?.enrollment?.class_teacher_name && (
                    <p className="text-xs text-gray-500">Class teacher: {child.enrollment.class_teacher_name}</p>
                  )}
                </div>
              </div>
              <div className="rounded-lg bg-gray-50 px-5 py-3">
                <p className="text-xs text-gray-500">Academic Year</p>
                <p className="mt-1 text-sm font-semibold text-gray-800">{data.academic_year?.name ?? "—"}</p>
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              label="Attendance"
              value={attendance != null ? `${attendance}%` : "—"}
              note={child?.attendance.recorded_days
                ? `${child.attendance.present_days} of ${child.attendance.recorded_days} days present`
                : "No attendance recorded yet"}
              tone={lowAttendance ? "text-red-500" : "text-gray-500"}
              icon={<ClipboardCheck size={21} />}
              onClick={on("ATTENDANCE") ? () => navigate("/parent/attendance") : undefined}
            />
            <Stat
              label="Latest Result"
              value={latestResult?.percentage != null ? `${latestResult.percentage}%` : "—"}
              note={latestResult ? latestResult.exam_name : "No published results"}
              icon={<BookOpen size={21} />}
              onClick={on("EXAMINATION") ? () => navigate("/parent/results") : undefined}
            />
            <Stat
              label="Fee Due"
              value={money(child?.finance.summary.total_outstanding)}
              note={Number(child?.finance.summary.overdue_amount) > 0
                ? `${money(child?.finance.summary.overdue_amount)} overdue`
                : `${child?.finance.summary.pending_invoices ?? 0} pending bill(s)`}
              tone={Number(child?.finance.summary.overdue_amount) > 0 ? "text-red-500" : "text-gray-500"}
              icon={<IndianRupee size={21} />}
              onClick={on("FEES") ? () => navigate("/parent/fee-details") : undefined}
            />
            <Stat
              label="Homework"
              value={String(child?.homework.summary.pending_homework ?? 0)}
              note={child?.homework.summary.overdue_homework
                ? `Pending · ${child.homework.summary.overdue_homework} overdue`
                : "Pending"}
              tone={child?.homework.summary.overdue_homework ? "text-red-500" : "text-gray-500"}
              icon={<BookOpen size={21} />}
              onClick={on("HOMEWORK") ? () => navigate("/parent/homework") : undefined}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Panel title="Today's Timetable" sub="Child's scheduled classes" icon={<CalendarDays size={20} />}>
              {child?.today_timetable.length ? (
                <ul className="divide-y">
                  {child.today_timetable.map((p) => (
                    <li key={p.id} className="flex items-center justify-between px-6 py-4">
                      <div>
                        <p className="text-sm font-semibold text-gray-800">{p.subject_name ?? p.title ?? p.period_type ?? "Period"}</p>
                        <p className="mt-1 text-xs text-gray-500">
                          {[p.teacher_name, p.room_no ? `Room ${p.room_no}` : null].filter(Boolean).join(" · ") || "—"}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-[#27348b]">
                        {time(p.start_time)}{p.end_time ? ` – ${time(p.end_time)}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <Empty text="No classes scheduled for today." />}
            </Panel>

            <Panel title="Recent Results" icon={<BookOpen size={20} />}>
              {child?.recent_results.length ? (
                <ul className="space-y-3 p-5">
                  {child.recent_results.map((r) => (
                    <li key={r.exam_id} className="flex items-center justify-between rounded-lg bg-gray-50 p-4">
                      <span className="text-sm font-medium text-gray-700">{r.exam_name}</span>
                      <span className="text-sm font-bold text-[#27348b]">
                        {r.percentage != null ? `${r.percentage}%` : "In progress"}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <Empty text="No results published yet." />}
            </Panel>

            <Panel title="Pending Fees" icon={<IndianRupee size={20} />}>
              {child?.finance.pending_fees.length ? (
                <ul className="divide-y">
                  {child.finance.pending_fees.map((f) => (
                    <li key={f.id} className="flex items-center justify-between px-6 py-4">
                      <div>
                        <p className="text-sm font-semibold text-gray-800">{f.invoice_no}</p>
                        <p className="mt-1 text-xs text-gray-500">Due {shortDate(f.due_date)}</p>
                      </div>
                      <span className="text-sm font-bold text-red-600">{money(f.outstanding_amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : <Empty text="No pending fees." />}
            </Panel>

            <Panel title="Upcoming Exams & Holidays" icon={<CalendarDays size={20} />}>
              {child && (child.upcoming_exams.length || child.upcoming_holidays.length) ? (
                <ul className="divide-y">
                  {child.upcoming_exams.map((e) => (
                    <li key={e.exam_subject_id} className="flex items-center justify-between px-6 py-4">
                      <div>
                        <p className="text-sm font-semibold text-gray-800">{e.subject_name}</p>
                        <p className="mt-1 text-xs text-gray-500">{e.exam_name}</p>
                      </div>
                      <span className="text-xs font-medium text-[#27348b]">
                        {shortDate(e.exam_date)} {time(e.start_time)}
                      </span>
                    </li>
                  ))}
                  {child.upcoming_holidays.map((h) => (
                    <li key={h.id} className="flex items-center justify-between px-6 py-4">
                      <p className="text-sm font-semibold capitalize text-gray-800">{h.title}</p>
                      <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">
                        Holiday · {shortDate(h.holiday_date)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <Empty text="Nothing coming up." />}
            </Panel>
          </div>

          {/* Children */}
          {data.children.length > 1 && (
            <Panel title="My Children" sub="Children linked to your account" icon={<Users size={20} />}>
              <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
                {data.children.map((c) => (
                  <button key={c.id} type="button" onClick={() => setChildId(c.id)}
                    className={`flex items-center gap-4 rounded-lg border p-4 text-left hover:bg-gray-50 ${c.id === data.selected_child_id ? "border-[#27348b]" : ""}`}>
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#27348b]/10 text-[#27348b]">
                      <UserRound size={19} />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-gray-800">{c.full_name}</span>
                      <span className="mt-1 block text-xs text-gray-500">
                        {c.class_name ? `Class ${c.class_name}${c.section_name ? `-${c.section_name}` : ""}` : "No class assigned"}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </Panel>
          )}

          {data.children.length > 1 && Number(data.family_finance.total_outstanding) > 0 && (
            <p className="text-sm text-gray-600">
              Total fees due for all children: <b>{money(data.family_finance.total_outstanding)}</b>
            </p>
          )}
        </div>
      )}

      {/* Announcements */}
      <Panel title="School Announcements" icon={<Megaphone size={20} />}>
        {data.communication.recent_announcements.length ? (
          <ul className="space-y-3 p-5">
            {data.communication.recent_announcements.map((a) => (
              <li key={a.id} className="rounded-lg bg-gray-50 p-4">
                <p className="text-sm font-semibold text-gray-800">{a.title}</p>
                <p className="mt-1 line-clamp-2 text-xs text-gray-600">{a.content}</p>
                <p className="mt-1 text-[11px] text-gray-400">{shortDate(a.published_at)}</p>
              </li>
            ))}
          </ul>
        ) : <Empty text="No announcements right now." />}
      </Panel>
    </div>
  );
}
