import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Users,
  Search,
  GraduationCap,
  CalendarDays,
  Clock,
  MapPin,
  Eye,
  X,
  ClipboardCheck,
  TrendingUp,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import {
  getMyClasses,
  type MyClass,
  type MyClassesData,
  type MyClassPeriod,
} from "../../../api/teacherPortalApi";
import { WEEK_DAYS, formatTime } from "../../utils/timetable";

// "1" + "B" -> "Class 1-B"; "Class 1" + "B" -> "Class 1-B"
function classLabel(item: MyClass) {
  const name = /^class\b/i.test(item.class_name)
    ? item.class_name
    : `Class ${item.class_name}`;
  return `${name}-${item.section_name}`;
}

function subjectLabel(item: MyClass) {
  return item.subject_name ?? "Class Teacher";
}

function dayShort(day: number) {
  return WEEK_DAYS.find((d) => d.value === day)?.short ?? `Day ${day}`;
}

// "Mon P2, Wed P1" (short line for the card)
function scheduleSummary(schedule: MyClassPeriod[]) {
  if (schedule.length === 0) return "Not in the timetable yet";
  return schedule.map((p) => `${dayShort(p.day_of_week)} P${p.period_no}`).join(", ");
}

function roomLabel(item: MyClass) {
  return item.rooms.length > 0 ? `Room ${item.rooms.join(", ")}` : "Room not set";
}

function attendanceLabel(item: MyClass) {
  return item.attendance_rate === null ? "--" : `${item.attendance_rate}%`;
}

function description(item: MyClass) {
  if (!item.subject_name) {
    return `You are the class teacher of ${classLabel(item)}.`;
  }
  return item.is_class_teacher
    ? `You teach ${item.subject_name} and are the class teacher of ${classLabel(item)}.`
    : `You teach ${item.subject_name} to ${classLabel(item)}.`;
}

type Loaded = {
  key: number;
  data: MyClassesData | null;
  error: string | null;
};

export default function MyClasses() {
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [selectedClass, setSelectedClass] = useState<MyClass | null>(null);

  useEffect(() => {
    let cancelled = false;

    getMyClasses()
      .then((data) => {
        if (!cancelled) setLoaded({ key: reloadKey, data, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoaded({
            key: reloadKey,
            data: null,
            error: err instanceof Error ? err.message : "Could not load your classes",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const loading = loaded?.key !== reloadKey;
  const data = loaded?.data ?? null;
  const classes = useMemo(() => data?.classes ?? [], [data]);

  const filteredClasses = useMemo(() => {
    const query = search.trim().toLowerCase();

    return classes.filter((item) => {
      const matchesSearch =
        classLabel(item).toLowerCase().includes(query) ||
        subjectLabel(item).toLowerCase().includes(query) ||
        roomLabel(item).toLowerCase().includes(query);

      const matchesSubject =
        subjectFilter === "All" || subjectLabel(item) === subjectFilter;

      return matchesSearch && matchesSubject;
    });
  }, [classes, search, subjectFilter]);

  // A section can appear on several cards (one per subject): count it once
  const sections = useMemo(() => {
    const bySection = new Map<string, MyClass>();
    classes.forEach((item) => bySection.set(item.section_id, item));
    return [...bySection.values()];
  }, [classes]);

  const totalStudents = sections.reduce((total, item) => total + item.total_students, 0);

  const rated = sections.filter((item) => item.attendance_rate !== null);
  const averageAttendance =
    rated.length > 0
      ? rated.reduce((total, item) => total + (item.attendance_rate ?? 0), 0) / rated.length
      : null;

  const subjects = Array.from(
    new Set(classes.filter((c) => c.subject_name).map((c) => c.subject_name as string))
  ).sort();
  const filterOptions = classes.some((c) => !c.subject_name)
    ? [...subjects, "Class Teacher"]
    : subjects;

  const windowDays = data?.attendance_window_days ?? 30;

  // Full-page loader (same as the dashboard) until the API answers
  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading your classes" />
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      {/* Header */}
      <div>
        <div className="mb-2 flex items-center gap-2 text-sm text-gray-500">
          <GraduationCap size={17} />
          <span>Teacher Portal</span>
          <span>/</span>
          <span>My Classes</span>
        </div>

        <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">My Classes</h1>

        <p className="mt-1 text-sm text-gray-500">
          View your assigned classes, subjects, student strength, and schedules
          {data?.academic_year ? ` for ${data.academic_year.name}` : ""}.
        </p>
      </div>

      {loaded?.error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-10 text-center">
          <AlertCircle className="mx-auto mb-3 text-red-400" size={30} />
          <h3 className="font-semibold text-red-800">Could not load your classes</h3>
          <p className="mt-1 text-sm text-red-600">{loaded.error}</p>
          <button
            onClick={() => setReloadKey((k) => k + 1)}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            <RefreshCw size={16} />
            Try again
          </button>
        </div>
      ) : (
        <>
          {/* Statistics */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              title="Assigned Classes"
              value={classes.length}
              subtitle={`${sections.length} section${sections.length === 1 ? "" : "s"} assigned to you`}
              icon={<BookOpen size={22} />}
              color="bg-indigo-100 text-indigo-600"
            />

            <SummaryCard
              title="Total Students"
              value={totalStudents}
              subtitle="Across assigned sections"
              icon={<Users size={22} />}
              color="bg-blue-100 text-blue-600"
            />

            <SummaryCard
              title="Subjects"
              value={subjects.length}
              subtitle="Different subjects taught"
              icon={<GraduationCap size={22} />}
              color="bg-purple-100 text-purple-600"
            />

            <SummaryCard
              title="Avg. Attendance"
              value={averageAttendance === null ? "--" : `${averageAttendance.toFixed(1)}%`}
              subtitle={
                averageAttendance === null
                  ? `No attendance marked in the last ${windowDays} days`
                  : `Last ${windowDays} days, present + late`
              }
              icon={<TrendingUp size={22} />}
              color="bg-emerald-100 text-emerald-600"
            />
          </div>

          {/* Search and filters */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="font-semibold text-gray-900">Assigned Classes</h2>
                <p className="mt-1 text-sm text-gray-500">
                  Search and view your teaching assignments.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search classes..."
                    className="w-full rounded-xl border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 sm:w-60"
                  />
                </div>

                <select
                  value={subjectFilter}
                  onChange={(event) => setSubjectFilter(event.target.value)}
                  className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="All">All Subjects</option>
                  {filterOptions.map((subject) => (
                    <option key={subject} value={subject}>
                      {subject}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Class cards */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {classes.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-gray-200 bg-white px-5 py-12 text-center">
                <BookOpen className="mx-auto mb-3 text-gray-300" size={30} />
                <h3 className="font-semibold text-gray-900">No classes assigned yet</h3>
                <p className="mx-auto mt-1 max-w-md text-sm text-gray-500">
                  {data?.academic_year
                    ? "Ask the admin to assign you a subject on Class-Subject-Teacher, or make you class teacher on Classes & Sections."
                    : "No current academic year is set. Ask the admin to set one."}
                </p>
              </div>
            ) : filteredClasses.length > 0 ? (
              filteredClasses.map((item) => (
                <div
                  key={item.key}
                  className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="border-b border-gray-100 bg-gradient-to-r from-indigo-50 to-white p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                        <BookOpen size={23} />
                      </div>

                      {item.is_class_teacher && (
                        <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                          Class Teacher
                        </span>
                      )}
                    </div>

                    <h3 className="mt-4 text-lg font-bold text-gray-900">{classLabel(item)}</h3>

                    <p className="mt-1 text-sm font-medium capitalize text-indigo-600">
                      {subjectLabel(item)}
                    </p>
                  </div>

                  <div className="space-y-4 p-5">
                    <p className="line-clamp-2 min-h-10 text-sm leading-5 text-gray-500">
                      {description(item)}
                    </p>

                    <div className="grid grid-cols-2 gap-3">
                      <InfoBox
                        icon={<Users size={16} />}
                        label="Students"
                        value={String(item.total_students)}
                      />

                      <InfoBox
                        icon={<ClipboardCheck size={16} />}
                        label={`Attendance (${windowDays}d)`}
                        value={attendanceLabel(item)}
                      />
                    </div>

                    <div className="space-y-3 border-t border-gray-100 pt-4">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <MapPin size={16} className="shrink-0 text-gray-400" />
                        {roomLabel(item)}
                      </div>

                      <div className="flex items-start gap-2 text-sm text-gray-600">
                        <CalendarDays size={16} className="mt-0.5 shrink-0 text-gray-400" />
                        <span>{scheduleSummary(item.schedule)}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => setSelectedClass(item)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50"
                    >
                      <Eye size={17} />
                      View Class Details
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-full rounded-2xl border border-gray-200 bg-white px-5 py-12 text-center">
                <Search className="mx-auto mb-3 text-gray-300" size={30} />
                <h3 className="font-semibold text-gray-900">No classes found</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Try a different search term or subject filter.
                </p>
                <button
                  onClick={() => {
                    setSearch("");
                    setSubjectFilter("All");
                  }}
                  className="mt-4 text-sm font-semibold text-indigo-600 hover:underline"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {/* Class details modal */}
      {selectedClass && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setSelectedClass(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="class-details-title"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-gray-100 p-5">
              <div>
                <p className="text-sm font-medium capitalize text-indigo-600">
                  {subjectLabel(selectedClass)}
                </p>
                <h2 id="class-details-title" className="mt-1 text-xl font-bold text-gray-900">
                  {classLabel(selectedClass)}
                </h2>
              </div>

              <button
                onClick={() => setSelectedClass(null)}
                aria-label="Close class details"
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <p className="text-sm leading-6 text-gray-600">{description(selectedClass)}</p>

              <div className="grid grid-cols-2 gap-3">
                <InfoBox
                  icon={<Users size={17} />}
                  label="Total Students"
                  value={String(selectedClass.total_students)}
                />
                <InfoBox
                  icon={<ClipboardCheck size={17} />}
                  label={`Attendance (${windowDays}d)`}
                  value={
                    selectedClass.attendance_rate === null
                      ? "Not marked"
                      : `${selectedClass.attendance_rate}% · ${selectedClass.attendance_days} day${
                          selectedClass.attendance_days === 1 ? "" : "s"
                        }`
                  }
                />
              </div>

              <DetailRow
                icon={<MapPin size={17} />}
                label="Classroom"
                value={roomLabel(selectedClass)}
              />

              <DetailRow
                icon={<Clock size={17} />}
                label="Assignment"
                value={
                  selectedClass.subject_name
                    ? selectedClass.is_class_teacher
                      ? "Subject Teacher + Class Teacher"
                      : "Subject Teacher"
                    : "Class Teacher"
                }
              />

              {/* Weekly periods from the timetable */}
              <div>
                <div className="mb-2 flex items-center gap-2 text-xs text-gray-500">
                  <CalendarDays size={15} />
                  Weekly Schedule
                </div>
                {selectedClass.schedule.length === 0 ? (
                  <p className="rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-500">
                    No periods in the timetable yet.
                  </p>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-gray-100">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 text-left text-xs text-gray-500">
                        <tr>
                          <th className="px-3 py-2 font-medium">Day</th>
                          <th className="px-3 py-2 font-medium">Period</th>
                          <th className="px-3 py-2 font-medium">Time</th>
                          <th className="px-3 py-2 font-medium">Room</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {selectedClass.schedule.map((p) => (
                          <tr key={`${p.day_of_week}-${p.period_no}`}>
                            <td className="px-3 py-2 font-medium text-gray-900">
                              {dayShort(p.day_of_week)}
                            </td>
                            <td className="px-3 py-2 text-gray-600">P{p.period_no}</td>
                            <td className="px-3 py-2 text-gray-600">
                              {p.start_time
                                ? `${formatTime(p.start_time)} – ${formatTime(p.end_time)}`
                                : "--"}
                            </td>
                            <td className="px-3 py-2 text-gray-600">{p.room_no ?? "--"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <button
                onClick={() => setSelectedClass(null)}
                className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  title,
  value,
  subtitle,
  icon,
  color,
}: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">{value}</p>
          <p className="mt-1 text-xs text-gray-500">{subtitle}</p>
        </div>
        <div className={`rounded-xl p-3 ${color}`}>{icon}</div>
      </div>
    </div>
  );
}

function InfoBox({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl bg-gray-50 p-3">
      <div className="flex items-center gap-2 text-gray-500">
        {icon}
        <span className="text-xs">{label}</span>
      </div>
      <p className="mt-2 font-bold text-gray-900">{value}</p>
    </div>
  );
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">{icon}</div>
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="mt-1 text-sm font-medium text-gray-900">{value}</p>
      </div>
    </div>
  );
}
