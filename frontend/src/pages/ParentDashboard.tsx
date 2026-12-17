// Parent > Dashboard
// One call: GET /api/parent/dashboard?student_id=<selected child>. The backend
// checks the child belongs to this parent and returns family totals (all
// linked children) separately from the selected child's details.
// Missing data is shown as missing, never as 0.
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Award, BookOpen, CalendarDays, ClipboardCheck, IndianRupee, Megaphone, MessageSquare, Users } from "lucide-react";

import { getParentDashboard, type ParentDashboard as Dashboard } from "../../api/parent/parentPortalApi";
import { PARENT_POLICIES, useParentChildren, useParentResource } from "../utils/parentChildSelection";
import { ChildPicker, EmptyState, ErrorBox, InfoBox, PageLoader, PageTitle, ResourceStatus, StatCard } from "../components/parent/ParentPortalUi";
import { childGate, errorMessage, formatDate, formatMoney, plural, titleCase } from "../utils/parentFormat";

function Card({ title, subtitle, icon, children, action }: { title: string; subtitle?: string; icon?: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b px-5 py-4">
        <div className="flex items-center gap-3">
          {icon}
          <div>
            <h2 className="font-semibold text-gray-800">{title}</h2>
            {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

const time = (value: string | null) => (value ? value.slice(0, 5) : "");

export default function ParentDashboard() {
  const selection = useParentChildren();
  const childId = selection.selectedId;
  const dash = useParentResource<Dashboard>(
    "dashboard",
    PARENT_POLICIES.dashboard,
    [childId],
    childId ? (signal) => getParentDashboard(childId, signal) : null,
    [childId]
  );

  const gate = childGate(selection, "dashboard");
  // A parent with no linked children still gets a page, not an error
  const noChildren = selection.children !== null && selection.children.length === 0;

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageTitle title="Parent Dashboard" subtitle="Your children's attendance, homework, results, fees and school news.">
        <ChildPicker selection={selection} />
      </PageTitle>

      {gate && !noChildren ? (
        gate
      ) : noChildren ? (
        <InfoBox>No children are linked to your account yet. Please contact the school office.</InfoBox>
      ) : dash.loading ? (
        <PageLoader label="Loading dashboard" />
      ) : !dash.data ? (
        <ErrorBox message={errorMessage(dash.error, "Could not load the dashboard.")} onRetry={dash.retry} pending={dash.pending} />
      ) : (
        <>
          <ResourceStatus r={dash} />
          <DashboardBody data={dash.data} />
        </>
      )}
    </div>
  );
}

function DashboardBody({ data }: { data: Dashboard }) {
  const child = data.child_dashboard;
  const features = data.feature_access ?? {};
  const on = (code: string) => features[code] !== false;
  const att = child?.attendance ?? null;
  const hw = child?.homework?.summary ?? null;
  const fin = child?.finance?.summary ?? null;

  return (
    <>
      {/* Family (all linked children) */}
      <section aria-labelledby="family-heading" className="space-y-3">
        <h2 id="family-heading" className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          Family overview
        </h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Linked children"
            value={data.summary.total_children}
            hint={`${data.summary.children_with_enrollment} enrolled in ${data.academic_year?.name ?? "the current year"}`}
            icon={<Users size={21} className="text-[#27348b]" />}
          />
          <StatCard
            label="Family fees outstanding"
            value={on("FEES") && data.family_finance ? formatMoney(data.family_finance.total_outstanding) : "—"}
            hint={
              !on("FEES")
                ? "Fees are not enabled"
                : data.family_finance
                  ? plural(data.family_finance.pending_invoices, "pending invoice", "pending invoices")
                  : "No fee data"
            }
            tone={data.family_finance && Number(data.family_finance.total_outstanding) > 0 ? "red" : "gray"}
            icon={<IndianRupee size={21} className="text-[#27348b]" />}
          />
          <StatCard
            label="Unread messages"
            value={on("MESSAGING") ? data.summary.unread_messages : "—"}
            hint={on("MESSAGING") ? "In your inbox" : "Messaging is not enabled"}
            icon={<MessageSquare size={21} className="text-[#27348b]" />}
          />
          <StatCard
            label="Unread notifications"
            value={on("NOTIFICATION") ? data.summary.unread_notifications : "—"}
            icon={<Megaphone size={21} className="text-[#27348b]" />}
          />
        </div>
      </section>

      {!data.academic_year && (
        <InfoBox>The school has not set a current academic year yet, so class details are not available.</InfoBox>
      )}

      {child && (
        <section aria-labelledby="child-heading" className="space-y-5">
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#27348b] text-lg font-bold text-white">
                  {child.student.full_name.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <h2 id="child-heading" className="text-lg font-semibold text-gray-800">
                    {child.student.full_name}
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    {child.enrollment
                      ? `Class ${child.enrollment.class_name ?? "—"}${child.enrollment.section_name ? ` – ${child.enrollment.section_name}` : ""}${child.enrollment.roll_no ? ` · Roll ${child.enrollment.roll_no}` : ""}`
                      : "Not enrolled in a class for the current academic year"}
                    {child.student.admission_no ? ` · Adm. ${child.student.admission_no}` : ""}
                  </p>
                  {child.enrollment?.class_teacher_name && (
                    <p className="mt-1 text-xs text-gray-500">Class teacher: {child.enrollment.class_teacher_name}</p>
                  )}
                </div>
              </div>
              <div className="rounded-lg bg-gray-50 px-5 py-3">
                <p className="text-xs text-gray-500">Academic Year</p>
                <p className="mt-1 text-sm font-semibold text-gray-800">{child.academic_year?.name ?? "—"}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Attendance (this year)"
              value={!on("ATTENDANCE") ? "—" : att?.attendance_percentage != null ? `${att.attendance_percentage}%` : "No records"}
              hint={
                !on("ATTENDANCE")
                  ? "Attendance is not enabled"
                  : att && att.recorded_days > 0
                    ? `${plural(att.recorded_days, "day", "days")} marked · leave days not counted`
                    : "No attendance marked yet"
              }
              tone={
                att?.attendance_percentage != null && att.minimum_required_percentage != null && att.attendance_percentage < att.minimum_required_percentage
                  ? "red"
                  : "gray"
              }
              icon={<ClipboardCheck size={21} className="text-[#27348b]" />}
            />
            <StatCard
              label="Latest result"
              value={
                !on("EXAMINATION") ? "—" : child.recent_results?.[0]?.percentage != null ? `${child.recent_results[0].percentage}%` : "No results"
              }
              hint={on("EXAMINATION") ? child.recent_results?.[0]?.exam_name ?? "No published results yet" : "Exams are not enabled"}
              icon={<BookOpen size={21} className="text-[#27348b]" />}
            />
            <StatCard
              label="Child's fees outstanding"
              value={on("FEES") && fin ? formatMoney(fin.total_outstanding) : "—"}
              hint={
                !on("FEES")
                  ? "Fees are not enabled"
                  : fin
                    ? Number(fin.overdue_amount) > 0
                      ? `${formatMoney(fin.overdue_amount)} overdue`
                      : plural(fin.pending_invoices, "pending invoice", "pending invoices")
                    : "No fee data"
              }
              tone={fin && Number(fin.overdue_amount) > 0 ? "red" : "gray"}
              icon={<IndianRupee size={21} className="text-[#27348b]" />}
            />
            <StatCard
              label="Homework pending"
              value={on("HOMEWORK") && hw ? hw.pending_homework : "—"}
              hint={
                !on("HOMEWORK")
                  ? "Homework is not enabled"
                  : hw
                    ? hw.overdue_homework > 0
                      ? `${hw.overdue_homework} overdue`
                      : "None overdue"
                    : child.enrollment
                      ? "No homework data"
                      : "Not enrolled"
              }
              tone={hw && hw.overdue_homework > 0 ? "amber" : "gray"}
              icon={<BookOpen size={21} className="text-[#27348b]" />}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Card
              title="Today's Timetable"
              subtitle="Scheduled periods for today"
              icon={<CalendarDays size={20} className="text-[#27348b]" />}
              action={<Link to="/parent/timetable" className="text-xs font-medium text-[#27348b] hover:underline">Full week</Link>}
            >
              {!on("TIMETABLE") ? (
                <EmptyState text="Timetable is not enabled for your school." />
              ) : !child.today_timetable || child.today_timetable.length === 0 ? (
                <EmptyState text="No periods scheduled today." />
              ) : (
                <ul className="divide-y">
                  {child.today_timetable.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                      <div>
                        <p className="text-sm font-semibold text-gray-800">
                          {p.subject_name ?? p.title ?? titleCase(p.period_type)}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          Period {p.period_no}
                          {p.teacher_name ? ` · ${p.teacher_name}` : ""}
                          {p.room_no ? ` · Room ${p.room_no}` : ""}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-[#27348b]">
                        {time(p.start_time)}
                        {p.end_time ? `–${time(p.end_time)}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card
              title="Recent Results"
              subtitle="Published exams only"
              icon={<BookOpen size={20} className="text-[#27348b]" />}
              action={<Link to="/parent/results" className="text-xs font-medium text-[#27348b] hover:underline">All results</Link>}
            >
              {!on("EXAMINATION") ? (
                <EmptyState text="Exams are not enabled for your school." />
              ) : !child.recent_results || child.recent_results.length === 0 ? (
                <EmptyState text="No published results yet." />
              ) : (
                <ul className="space-y-3">
                  {child.recent_results.map((r) => (
                    <li key={r.exam_id} className="flex items-center justify-between rounded-lg bg-gray-50 p-4">
                      <span className="text-sm font-medium text-gray-700">{r.exam_name}</span>
                      <span className="text-sm font-bold text-[#27348b]">
                        {r.percentage != null ? `${r.percentage}%` : "—"}
                        {r.result_status ? ` · ${titleCase(r.result_status)}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title="Upcoming Exams" icon={<CalendarDays size={20} className="text-[#27348b]" />}>
              {!on("EXAMINATION") ? (
                <EmptyState text="Exams are not enabled for your school." />
              ) : !child.upcoming_exams || child.upcoming_exams.length === 0 ? (
                <EmptyState text="No upcoming exams scheduled." />
              ) : (
                <ul className="divide-y">
                  {child.upcoming_exams.map((e, index) => (
                    <li key={`${e.exam_id}-${index}`} className="flex justify-between py-3 text-sm">
                      <span className="font-medium text-gray-800">
                        {e.exam_name}
                        {e.subject_name ? ` · ${e.subject_name}` : ""}
                      </span>
                      <span className="text-gray-500">{formatDate(e.exam_date)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title="Awards and Certificates" icon={<Award size={20} className="text-[#27348b]" />}>
              {(!child.recent_awards || child.recent_awards.length === 0) &&
              (!child.recent_certificates || child.recent_certificates.length === 0) ? (
                <EmptyState text="No awards or certificates issued yet." />
              ) : (
                <ul className="divide-y">
                  {(child.recent_awards ?? []).map((a) => (
                    <li key={a.id} className="flex justify-between py-3 text-sm">
                      <span className="font-medium text-gray-800">🏅 {a.title}</span>
                      <span className="text-gray-500">{formatDate(a.award_date)}</span>
                    </li>
                  ))}
                  {(child.recent_certificates ?? []).map((c) => (
                    <li key={c.id} className="flex justify-between py-3 text-sm">
                      <span className="font-medium text-gray-800">
                        {c.certificate_title} <span className="text-gray-400">({c.certificate_no})</span>
                      </span>
                      <span className="text-gray-500">{formatDate(c.issue_date)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </section>
      )}

      <Card
        title="School Announcements"
        icon={<Megaphone size={20} className="text-[#27348b]" />}
        action={<Link to="/parent/announcements" className="text-xs font-medium text-[#27348b] hover:underline">View all</Link>}
      >
        {!data.communication ? (
          <EmptyState text="No announcements available." />
        ) : data.communication.recent_announcements.length === 0 && data.communication.recent_notices.length === 0 ? (
          <EmptyState text="No announcements or notices right now." />
        ) : (
          <ul className="space-y-3">
            {data.communication.recent_announcements.map((a) => (
              <li key={a.id} className="rounded-lg bg-gray-50 p-4">
                <p className="text-sm font-semibold text-gray-800">{a.title}</p>
                <p className="mt-1 line-clamp-2 text-xs text-gray-500">{a.content}</p>
              </li>
            ))}
            {data.communication.recent_notices.map((n) => (
              <li key={n.id} className="rounded-lg bg-gray-50 p-4">
                <p className="text-sm font-semibold text-gray-800">
                  {n.title} {n.reference_no && <span className="text-xs font-normal text-gray-400">({n.reference_no})</span>}
                </p>
                <p className="mt-1 text-xs text-gray-500">{titleCase(n.notice_type)} · {formatDate(n.published_at)}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
