import StudentAcademicRequest from "../../components/student/StudentAcademicRequest";
import { getMyClasses, type ClassesData } from "../../../api/student/studentAcademicsApi";
import { useState } from "react";
import {
  BookOpen,
  Clock,
  MapPin,
  UserRound,
  X,
  Search,
} from "lucide-react";

type Subject = {
  id: string;
  name: string;
  code: string;
  teacher: string;
  room: string;
  periodsPerWeek: number | null;
  teacherId: string | null;
  description: string;
  color: string;
};


export default function MyClasses() {
  return <StudentAcademicRequest load={getMyClasses} label="Loading classes">{data => <ClassesBody data={data} />}</StudentAcademicRequest>;
}
function ClassesBody({ data }: { data: ClassesData }) {
  const subjects: Subject[] = data.subjects.map(s => ({ id: s.id, name: s.name, code: s.code, teacher: s.teacher ?? "Not assigned", teacherId: s.teacher_id, room: s.rooms.join(", ") || "Room not available", periodsPerWeek: s.periods_per_week, description: s.description ?? "No subject description available.", color: "bg-blue-50 text-blue-600" }));
  const [search, setSearch] = useState("");
  const [selectedSubject, setSelectedSubject] =
    useState<Subject | null>(null);

  const filteredSubjects = subjects.filter((subject) =>
    `${subject.name} ${subject.code} ${subject.teacher}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Page heading */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            My Classes
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {data.class_name ? `Class ${data.class_name}${data.section_name ? ` – ${data.section_name}` : ""} · ${data.academic_year ?? ""}` : "No active enrollment in the current academic year."}
          </p>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <SummaryCard
            icon={<BookOpen size={22} />}
            label="Enrolled Subjects"
            value={String(subjects.length)}
          />
          <SummaryCard
            icon={<UserRound size={22} />}
            label="Teachers"
            value={String(new Set(subjects.flatMap(s => s.teacherId ? [s.teacherId] : [])).size)}
          />
          <SummaryCard
            icon={<Clock size={22} />}
            label="Weekly Periods"
            value={data.timetable_enabled && data.section_name ? String(subjects.reduce((total, subject) => total + (subject.periodsPerWeek ?? 0), 0)) : "—"}
          />
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search subjects or teachers..."
            className="w-full rounded-lg border border-gray-200 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        {/* Subject cards */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredSubjects.map((subject) => (
            <div
              key={subject.id}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className={`rounded-lg p-3 ${subject.color}`}>
                  <BookOpen size={24} />
                </div>
                <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">
                  {subject.code}
                </span>
              </div>

              <h2 className="mt-4 text-lg font-semibold text-gray-900">
                {subject.name}
              </h2>

              <div className="mt-4 space-y-3 text-sm text-gray-600">
                <InfoRow
                  icon={<UserRound size={16} />}
                  text={subject.teacher}
                />
                <InfoRow
                  icon={<MapPin size={16} />}
                  text={subject.room}
                />
                <InfoRow
                  icon={<Clock size={16} />}
                  text={subject.periodsPerWeek == null ? "Weekly periods unavailable" : `${subject.periodsPerWeek} periods per week`}
                />
              </div>

              <button
                type="button"
                onClick={() => setSelectedSubject(subject)}
                className="mt-5 w-full rounded-lg border border-blue-200 px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-50"
              >
                View Subject Details
              </button>
            </div>
          ))}
        </div>

        {filteredSubjects.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
            <BookOpen className="mx-auto text-gray-400" size={32} />
            <p className="mt-3 font-medium text-gray-800">
              No subjects found
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Try searching with a different subject or teacher name.
            </p>
          </div>
        )}
      </div>

      {/* Subject details modal */}
      {selectedSubject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setSelectedSubject(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="subject-modal-title"
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-blue-600">
                  {selectedSubject.code}
                </p>
                <h2
                  id="subject-modal-title"
                  className="mt-1 text-xl font-bold text-gray-900"
                >
                  {selectedSubject.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSubject(null)}
                aria-label="Close subject details"
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <p className="mt-4 text-sm leading-6 text-gray-600">
              {selectedSubject.description}
            </p>

            <div className="mt-5 space-y-4 rounded-xl bg-gray-50 p-4">
              <InfoRow
                icon={<UserRound size={18} />}
                text={`Teacher: ${selectedSubject.teacher}`}
              />
              <InfoRow
                icon={<MapPin size={18} />}
                text={`Classroom: ${selectedSubject.room}`}
              />
              <InfoRow
                icon={<Clock size={18} />}
                text={selectedSubject.periodsPerWeek == null ? "Weekly periods unavailable" : `${selectedSubject.periodsPerWeek} periods per week`}
              />
            </div>

            <button
              type="button"
              onClick={() => setSelectedSubject(null)}
              className="mt-5 w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
        {icon}
      </div>
      <div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="mt-1 text-2xl font-bold text-gray-900">{value}</p>
      </div>
    </div>
  );
}

function InfoRow({
  icon,
  text,
}: {
  icon: React.ReactNode;
  text: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="shrink-0 text-gray-400">{icon}</span>
      <span>{text}</span>
    </div>
  );
}