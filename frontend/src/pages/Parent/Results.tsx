// Parent > Exams and Results
// - Exam schedule: GET /api/parent/exams/children/:id
// - Published results: GET /api/parent/results/children/:id?academic_year_id
// - Report card: GET /api/parent/results/children/:id/exams/:examId
// The server returns results of published exams only and refuses an exam
// that is not published or a child that is not this parent's. Marks, grades
// and totals are shown exactly as the server sends them: a missing mark
// stays missing and nothing is recalculated here.
import { useMemo, useState } from "react";
import { CalendarDays, FileText, Printer, X } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import {
  getChildExamSchedule,
  getChildReportCard,
  getChildResults,
  type ReportCard,
} from "../../../api/parent/parentPortalApi";
import { PARENT_POLICIES, useParentChildren, useParentResource } from "../../utils/parentChildSelection";
import { ChildPicker, EmptyState, ErrorBox, InfoBox, PageTitle, StatusPill } from "../../components/parent/ParentPortalUi";
import { childGate, errorMessage, formatDate, titleCase } from "../../utils/parentFormat";

const marks = (value: string | null | undefined) => (value == null ? "—" : String(Number(value)));

// Exam times are wall-clock values, including Prisma's ISO serialization.
// Preserve the stored clock without applying a browser timezone offset.
function formatExamClock(value: string | null | undefined): string | null {
  const match = /^(?:\d{4}-\d{2}-\d{2}T)?([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?Z?$/.exec(value?.trim() ?? "");
  if (!match) return null;
  const hour = Number(match[1]);
  return `${String(hour % 12 || 12).padStart(2, "0")}:${match[2]} ${hour < 12 ? "AM" : "PM"}`;
}
function formatExamTimeRange(start: string | null, end: string | null): string {
  const from = formatExamClock(start);
  const to = formatExamClock(end);
  if (from && to) return `${from} – ${to}`;
  if (from) return `Starts ${from}`;
  if (to) return `Ends ${to}`;
  return "Time TBD";
}

export default function ParentResults() {
  const selection = useParentChildren();
  const [tab, setTab] = useState<"results" | "schedule">("results");
  const [examId, setExamId] = useState("");

  const child = selection.selected;
  const yearId = child?.enrollment?.academic_year_id ?? null;
  const childId = child?.id ?? "";
  const results = useParentResource(
    "results",
    PARENT_POLICIES.academic,
    [childId, yearId],
    childId && yearId ? (signal) => getChildResults(childId, yearId, signal) : null,
    [childId]
  );
  const schedule = useParentResource(
    "exam-schedule",
    PARENT_POLICIES.academic,
    [childId],
    childId && tab === "schedule" ? (signal) => getChildExamSchedule(childId, signal) : null,
    [childId]
  );
  const card = useParentResource<ReportCard>(
    "report-card",
    PARENT_POLICIES.academic,
    [childId, examId],
    childId && examId ? (signal) => getChildReportCard(childId, examId, signal) : null,
    [childId]
  );

  // Group schedule rows by exam
  const scheduleRows = schedule.data;
  const exams = useMemo(() => {
    const map = new Map<string, { name: string; status: string; rows: NonNullable<typeof scheduleRows> }>();
    for (const row of scheduleRows ?? []) {
      const key = row.exams?.id ?? "unknown";
      if (!map.has(key)) map.set(key, { name: row.exams?.name ?? "Exam", status: row.exams?.status ?? "", rows: [] });
      map.get(key)!.rows.push(row);
    }
    return [...map.values()];
  }, [scheduleRows]);

  const gate = childGate(selection, "results");

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageTitle title="Exams and Results" subtitle="Exam timetable and published report cards.">
        <ChildPicker selection={selection} />
      </PageTitle>

      {gate ??
        (!yearId ? (
          <InfoBox>{child?.name ?? "This child"} is not enrolled in a class for the current academic year, so there are no exams or results to show.</InfoBox>
        ) : (
          <>
            <div className="flex gap-2" role="tablist">
              {(["results", "schedule"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`rounded-lg px-4 py-2 text-sm font-medium ${tab === t ? "bg-[#27348b] text-white" : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"}`}
                >
                  {t === "results" ? "Published Results" : "Exam Schedule"}
                </button>
              ))}
            </div>

            {tab === "results" ? (
              results.loading ? (
                <DotsLoader block label="Loading results" />
              ) : !results.data ? (
                <ErrorBox message={errorMessage(results.error, "Could not load results.")} onRetry={results.retry} pending={results.pending} />
              ) : results.data.length === 0 ? (
                <EmptyState text="No results have been published yet." />
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {results.data.map((exam) => (
                    <div key={exam.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                      <h2 className="text-lg font-semibold text-gray-900">{exam.name}</h2>
                      <p className="mt-1 text-sm text-gray-500">Published {formatDate(exam.published_at)}</p>
                      <button
                        type="button"
                        onClick={() => setExamId(exam.id)}
                        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#27348b] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#1f2a73]"
                      >
                        <FileText size={15} /> View report card
                      </button>
                    </div>
                  ))}
                </div>
              )
            ) : schedule.loading ? (
              <DotsLoader block label="Loading exam schedule" />
            ) : !schedule.data ? (
              <ErrorBox message={errorMessage(schedule.error, "Could not load the exam schedule.")} onRetry={schedule.retry} pending={schedule.pending} />
            ) : exams.length === 0 ? (
              <EmptyState text="No exams have been scheduled for this class yet." />
            ) : (
              exams.map((exam) => (
                <section key={exam.name + exam.status} className="rounded-xl border border-gray-200 bg-white shadow-sm">
                  <div className="flex items-center justify-between border-b px-5 py-4">
                    <h2 className="flex items-center gap-2 font-semibold text-gray-900">
                      <CalendarDays size={18} className="text-[#27348b]" /> {exam.name}
                    </h2>
                    <StatusPill status={exam.status} />
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                        <tr>
                          <th className="px-5 py-3">Subject</th>
                          <th className="px-5 py-3">Date</th>
                          <th className="px-5 py-3">Time</th>
                          <th className="px-5 py-3">Room</th>
                          <th className="px-5 py-3">Max marks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {exam.rows.map((row) => (
                          <tr key={row.id}>
                            <td className="px-5 py-3 font-medium text-gray-800">{row.subjects?.name ?? "—"}</td>
                            <td className="px-5 py-3">{row.exam_date ? formatDate(row.exam_date) : "To be announced"}</td>
                            <td className="px-5 py-3">{formatExamTimeRange(row.start_time, row.end_time)}</td>
                            <td className="px-5 py-3">{row.room_no ?? "—"}</td>
                            <td className="px-5 py-3">{marks(row.max_marks)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))
            )}
          </>
        ))}

      {examId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 print:static print:bg-white" role="dialog" aria-modal="true" aria-labelledby="rc-title">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl print:max-h-none print:shadow-none">
            <div className="flex items-start justify-between gap-4">
              <h2 id="rc-title" className="text-lg font-bold text-gray-900">Report Card</h2>
              <div className="flex gap-2 print:hidden">
                <button type="button" onClick={() => window.print()} disabled={!card.data} className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-40" aria-label="Print">
                  <Printer size={18} />
                </button>
                <button type="button" onClick={() => setExamId("")} className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Close">
                  <X size={20} />
                </button>
              </div>
            </div>
            {card.loading ? (
              <DotsLoader block label="Loading report card" />
            ) : !card.data ? (
              <div className="mt-4"><ErrorBox message={errorMessage(card.error, "Could not load the report card.")} onRetry={card.retry} pending={card.pending} /></div>
            ) : (
              <ReportCardView data={card.data} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ReportCardView({ data }: { data: ReportCard }) {
  const rc = data.report_card;
  return (
    <div className="mt-4 space-y-4 text-sm">
      <div>
        <p className="font-semibold text-gray-900">
          {[rc.student.first_name, rc.student.last_name].filter(Boolean).join(" ")}
          {rc.student.admission_no ? ` · Adm. ${rc.student.admission_no}` : ""}
        </p>
        <p className="text-gray-500">
          {data.exam.name}
          {rc.section ? ` · Class ${rc.section.classes?.name ?? ""} – ${rc.section.name}` : ""}
        </p>
      </div>
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-left">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-2">Subject</th>
              <th className="px-4 py-2">Marks</th>
              <th className="px-4 py-2">Max</th>
              <th className="px-4 py-2">Grade</th>
              <th className="px-4 py-2">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rc.subjects.map((s) => (
              <tr key={s.exam_subject_id}>
                <td className="px-4 py-2 font-medium">{s.subject?.name ?? "—"}</td>
                <td className="px-4 py-2">
                  {s.attendance_status && s.attendance_status !== "present" ? titleCase(s.attendance_status) : marks(s.marks_obtained)}
                </td>
                <td className="px-4 py-2">{marks(s.max_marks)}</td>
                <td className="px-4 py-2">{s.grade ?? "—"}</td>
                <td className="px-4 py-2">{s.result_status ? <StatusPill status={s.result_status} /> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div><dt className="text-xs text-gray-500">Total</dt><dd className="font-semibold">{marks(rc.total_obtained_marks)} / {marks(rc.total_maximum_marks)}</dd></div>
        <div><dt className="text-xs text-gray-500">Percentage</dt><dd className="font-semibold">{rc.percentage != null ? `${rc.percentage}%` : "—"}</dd></div>
        <div><dt className="text-xs text-gray-500">Overall grade</dt><dd className="font-semibold">{rc.overall_grade ?? "—"}</dd></div>
        <div><dt className="text-xs text-gray-500">Overall result</dt><dd>{rc.overall_status ? <StatusPill status={rc.overall_status} /> : "—"}</dd></div>
      </dl>
      <p className="text-xs text-gray-500">Marks and grades as published by the school.</p>
    </div>
  );
}
