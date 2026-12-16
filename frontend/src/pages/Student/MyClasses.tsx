// Student > My Classes
// - Class, section, roll number and class teacher: GET /api/student/dashboard
// - Subjects, their teachers and weekly periods: GET /api/student/timetable
// Read only. Subjects come from the class timetable, so a subject with no
// period in the timetable yet is not listed.
import { useMemo, useState } from "react";
import { BookOpen, GraduationCap, Search, UserRound } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import { getMyStudentTimetable } from "../../../api/timetableApi";
import { EmptyState, ErrorBox, InfoBox, PageTitle, StatCard } from "../../components/parent/ParentPortalUi";
import { errorMessage } from "../../utils/parentFormat";
import { useStudentContext, useStudentData } from "../../utils/useStudentData";

type SubjectRow = { id: string; name: string; code: string | null; teachers: string[]; periods: number };

const teacherName = (t: { first_name: string; last_name: string | null }) => [t.first_name, t.last_name].filter(Boolean).join(" ");

export default function MyClasses() {
  const context = useStudentContext();
  const [search, setSearch] = useState("");
  const ctx = context.data;
  const enrolled = Boolean(ctx?.enrollment);
  const timetable = useStudentData(enrolled ? () => getMyStudentTimetable() : null, [enrolled]);

  // One row per subject: its teachers and how many periods a week
  const subjects = useMemo(() => {
    const map = new Map<string, SubjectRow>();
    for (const entry of timetable.data ?? []) {
      if (!entry.subjects) continue;
      const row = map.get(entry.subjects.id) ?? { id: entry.subjects.id, name: entry.subjects.name, code: entry.subjects.code, teachers: [], periods: 0 };
      row.periods += 1;
      if (entry.teacher) {
        const name = teacherName(entry.teacher);
        if (!row.teachers.includes(name)) row.teachers.push(name);
      }
      map.set(entry.subjects.id, row);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [timetable.data]);

  const teacherCount = new Set(subjects.flatMap((s) => s.teachers)).size;
  const query = search.trim().toLowerCase();
  const shown = subjects.filter((s) => !query || `${s.name} ${s.code ?? ""} ${s.teachers.join(" ")}`.toLowerCase().includes(query));
  const e = ctx?.enrollment;

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageTitle title="My Classes" subtitle="Your class, class teacher, and the subjects you study." />

      {context.loading ? (
        <DotsLoader block label="Loading your class" />
      ) : !ctx ? (
        <ErrorBox message={errorMessage(context.error, "Could not load your class details.")} onRetry={context.retry} pending={context.pending} />
      ) : !e ? (
        <InfoBox>You are not enrolled in a class for the current academic year yet.</InfoBox>
      ) : (
        <>
          <section className="grid gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-gray-500">Class</p>
              <p className="mt-1 flex items-center gap-2 font-semibold text-gray-900">
                <GraduationCap size={17} className="text-[#27348b]" /> {e.class_name}{e.section_name ? ` – ${e.section_name}` : ""}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Roll number</p>
              <p className="mt-1 font-semibold text-gray-900">{e.roll_no ?? "Not assigned"}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Class teacher</p>
              <p className="mt-1 flex items-center gap-2 font-semibold text-gray-900">
                <UserRound size={17} className="text-[#27348b]" /> {e.class_teacher_name ?? "Not assigned"}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Academic year</p>
              <p className="mt-1 font-semibold text-gray-900">{ctx.academic_year?.name ?? "—"}</p>
            </div>
          </section>

          {timetable.loading ? (
            <DotsLoader block label="Loading subjects" />
          ) : !timetable.data ? (
            <ErrorBox message={errorMessage(timetable.error, "Could not load your subjects.")} onRetry={timetable.retry} pending={timetable.pending} />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-5 xl:grid-cols-3">
                <StatCard label="Subjects" value={subjects.length} icon={<BookOpen size={21} className="text-[#27348b]" />} />
                <StatCard label="Teachers" value={teacherCount} />
                <StatCard label="Weekly periods" value={subjects.reduce((n, s) => n + s.periods, 0)} />
              </div>

              <div className="relative sm:max-w-xs">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input value={search} onChange={(ev) => setSearch(ev.target.value)} placeholder="Search subjects or teachers" aria-label="Search subjects"
                  className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#27348b]" />
              </div>

              {shown.length === 0 ? (
                <EmptyState text={subjects.length === 0 ? "Your class timetable has no subjects yet." : "Nothing matches your search."} />
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {shown.map((s) => (
                    <div key={s.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                      <h2 className="font-semibold text-gray-900">{s.name}</h2>
                      {s.code && <p className="text-xs text-gray-400">{s.code}</p>}
                      <p className="mt-3 text-sm text-gray-600">Teacher: {s.teachers.length ? s.teachers.join(", ") : "Not assigned"}</p>
                      <p className="mt-1 text-sm text-gray-600">{s.periods} period{s.periods === 1 ? "" : "s"} a week</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
