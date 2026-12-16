// Student > My Results
// - Published exams: GET /api/student/results?academic_year_id=<current year>
// - Report card:     GET /api/student/results/exams/:examId
// The server returns results of published exams only. Marks, grades and
// totals are shown exactly as the server sends them; nothing is recalculated.
import { useState } from "react";
import { FileText, Printer, X } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import { getMyReportCard, getMyResults, type ReportCard } from "../../../api/studentPortalApi";
import { EmptyState, ErrorBox, InfoBox, PageTitle, StatusPill } from "../../components/parent/ParentPortalUi";
import { errorMessage, formatDate, titleCase } from "../../utils/parentFormat";
import { useStudentContext, useStudentData } from "../../utils/useStudentData";

const marks = (value: string | null | undefined) => (value == null ? "—" : String(Number(value)));

export default function MyResults() {
  const context = useStudentContext();
  const [examId, setExamId] = useState("");

  const ctx = context.data;
  const yearId = ctx?.enrollment ? ctx.academic_year?.id ?? null : null;
  const results = useStudentData(yearId ? (signal) => getMyResults(yearId, signal) : null, [yearId]);
  const card = useStudentData<ReportCard>(examId ? (signal) => getMyReportCard(examId, signal) : null, [examId]);

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageTitle title="My Results" subtitle="Report cards of exams the school has published." />

      {context.loading ? (
        <DotsLoader block label="Loading results" />
      ) : !ctx ? (
        <ErrorBox message={errorMessage(context.error, "Could not load your class details.")} onRetry={context.retry} pending={context.pending} />
      ) : !yearId ? (
        <InfoBox>You are not enrolled in a class for the current academic year, so there are no results to show.</InfoBox>
      ) : results.loading ? (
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
      )}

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
