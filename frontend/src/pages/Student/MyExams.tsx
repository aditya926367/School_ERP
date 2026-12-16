// Student > Exams
// GET /api/student/exams?academic_year_id=<current year>
// The server returns the scheduled / ongoing / completed / published exam
// subjects the student sits (draft and cancelled exams are never sent).
import { useMemo, useState } from "react";
import { CalendarDays, Search } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import { getMyExamSchedule, type StudentExamSubject } from "../../../api/studentPortalApi";
import { EmptyState, ErrorBox, InfoBox, PageTitle, StatCard, StatusPill } from "../../components/parent/ParentPortalUi";
import { dateOnly, errorMessage, formatDate } from "../../utils/parentFormat";
import { useStudentContext, useStudentData } from "../../utils/useStudentData";

const marks = (value: string | null | undefined) => (value == null ? "—" : String(Number(value)));
const time = (row: StudentExamSubject) =>
  row.start_time ? `${row.start_time.slice(0, 5)}${row.end_time ? `–${row.end_time.slice(0, 5)}` : ""}` : "—";

export default function MyExams() {
  const context = useStudentContext();
  const [search, setSearch] = useState("");

  const ctx = context.data;
  const yearId = ctx?.academic_year?.id ?? null;
  const today = ctx?.school_today ?? "";
  const schedule = useStudentData(ctx ? (signal) => getMyExamSchedule(yearId ?? undefined, signal) : null, [Boolean(ctx), yearId]);

  // Group subjects by exam, keeping the server's date order
  const exams = useMemo(() => {
    const map = new Map<string, { id: string; name: string; status: string; rows: StudentExamSubject[] }>();
    for (const row of schedule.data ?? []) {
      const key = row.exams?.id ?? "unknown";
      if (!map.has(key)) map.set(key, { id: key, name: row.exams?.name ?? "Exam", status: row.exams?.status ?? "", rows: [] });
      map.get(key)!.rows.push(row);
    }
    return [...map.values()];
  }, [schedule.data]);

  const query = search.trim().toLowerCase();
  const shown = exams
    .map((e) => ({ ...e, rows: e.rows.filter((r) => !query || `${e.name} ${r.subjects?.name ?? ""}`.toLowerCase().includes(query)) }))
    .filter((e) => e.rows.length > 0);

  const papers = schedule.data ?? [];
  const upcoming = papers.filter((r) => r.exam_date && dateOnly(r.exam_date) >= today).length;
  const done = papers.filter((r) => r.exam_date && dateOnly(r.exam_date) < today).length;

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageTitle title="My Exams" subtitle="Your exam timetable for the current academic year. Results are under My Results." />

      {context.loading ? (
        <DotsLoader block label="Loading exams" />
      ) : !ctx ? (
        <ErrorBox message={errorMessage(context.error, "Could not load your class details.")} onRetry={context.retry} pending={context.pending} />
      ) : !ctx.academic_year ? (
        <InfoBox>The school has not set a current academic year yet.</InfoBox>
      ) : schedule.loading ? (
        <DotsLoader block label="Loading exams" />
      ) : !schedule.data ? (
        <ErrorBox message={errorMessage(schedule.error, "Could not load the exam schedule.")} onRetry={schedule.retry} pending={schedule.pending} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-5 xl:grid-cols-4">
            <StatCard label="Exams" value={exams.length} icon={<CalendarDays size={21} className="text-[#27348b]" />} />
            <StatCard label="Papers" value={papers.length} />
            <StatCard label="Upcoming papers" value={upcoming} tone="amber" />
            <StatCard label="Papers done" value={done} tone="green" />
          </div>

          <div className="relative sm:max-w-xs">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search exams or subjects" aria-label="Search exams"
              className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#27348b]" />
          </div>

          {shown.length === 0 ? (
            <EmptyState text={exams.length === 0 ? "No exams have been scheduled for your class yet." : "Nothing matches your search."} />
          ) : (
            shown.map((exam) => (
              <section key={exam.id} className="rounded-xl border border-gray-200 bg-white shadow-sm">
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
                          <td className="px-5 py-3">{time(row)}</td>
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
      )}
    </div>
  );
}
