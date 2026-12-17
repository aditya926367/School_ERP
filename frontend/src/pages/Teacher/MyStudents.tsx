import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Users,
  UserRound,
  ClipboardCheck,
  TrendingUp,
  Eye,
  X,
  Mail,
  Phone,
  CalendarDays,
  BookOpen,
  Hash,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import DataTable from "../../components/common/DataTable";
import SearchBar from "../../components/common/SearchBar";
import FilterSelect from "../../components/common/FilterSelect";
import PageHeader from "../../components/common/PageHeader";
import SummaryCard from "../../components/common/SummaryCard";
import StatusBadge from "../../components/common/StatusBadge";
import DotsLoader from "../../components/common/DotsLoader";
import {
  getMyStudents,
  type MyStudent,
  type MyStudentsData,
} from "../../../api/teacher/teacherPortalApi";

function fullName(student: MyStudent) {
  return [student.first_name, student.last_name].filter(Boolean).join(" ");
}

function initials(student: MyStudent) {
  return fullName(student)
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

// "1" + "B" -> "Class 1-B"
function classLabel(student: MyStudent) {
  const name = /^class\b/i.test(student.class_name)
    ? student.class_name
    : `Class ${student.class_name}`;
  return `${name}-${student.section_name}`;
}

// "active" -> "Active"
function statusLabel(status: string) {
  return status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " ");
}

function formatDate(value: string | null) {
  if (!value) return "--";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function percent(value: number | null) {
  return value === null ? "--" : `${value}%`;
}

type Loaded = {
  key: number;
  data: MyStudentsData | null;
  error: string | null;
};

export default function MyStudents() {
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedStudent, setSelectedStudent] = useState<MyStudent | null>(null);

  useEffect(() => {
    let cancelled = false;

    getMyStudents()
      .then((data) => {
        if (!cancelled) setLoaded({ key: reloadKey, data, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoaded({
            key: reloadKey,
            data: null,
            error: err instanceof Error ? err.message : "Could not load your students",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const loading = loaded?.key !== reloadKey;
  const data = loaded?.data ?? null;
  const students = useMemo(() => data?.students ?? [], [data]);

  const classOptions = useMemo(
    () => Array.from(new Set(students.map(classLabel))),
    [students]
  );

  const statusOptions = useMemo(
    () => Array.from(new Set(students.map((s) => statusLabel(s.status)))).sort(),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return students.filter((student) => {
      const matchesSearch =
        fullName(student).toLowerCase().includes(query) ||
        (student.roll_no ?? "").toLowerCase().includes(query) ||
        student.admission_no.toLowerCase().includes(query) ||
        (student.email ?? "").toLowerCase().includes(query);
      const matchesClass = classFilter === "All" || classLabel(student) === classFilter;
      const matchesStatus = statusFilter === "All" || statusLabel(student.status) === statusFilter;
      return matchesSearch && matchesClass && matchesStatus;
    });
  }, [students, search, classFilter, statusFilter]);

  const activeCount = students.filter((student) => student.status === "active").length;

  // Averages only over students who have data (attendance marked / marks entered)
  const withAttendance = students.filter((s) => s.attendance_rate !== null);
  const averageAttendance = withAttendance.length
    ? withAttendance.reduce((sum, s) => sum + (s.attendance_rate ?? 0), 0) / withAttendance.length
    : null;
  const withMarks = students.filter((s) => s.average_marks !== null);
  const averageMarks = withMarks.length
    ? withMarks.reduce((sum, s) => sum + (s.average_marks ?? 0), 0) / withMarks.length
    : null;

  const columns = [
    {
      key: "student",
      header: "Student",
      render: (student: MyStudent) => (
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700">
            {initials(student)}
          </div>
          <div className="min-w-0">
            <p className="font-semibold capitalize text-gray-900">{fullName(student)}</p>
            <p className="mt-1 text-xs text-gray-500">{student.email ?? student.admission_no}</p>
          </div>
        </div>
      ),
    },
    {
      key: "rollNumber",
      header: "Roll Number",
      render: (student: MyStudent) => (
        <div>
          <p className="text-gray-700">{student.roll_no ?? "--"}</p>
          <p className="mt-1 text-xs text-gray-400">{student.admission_no}</p>
        </div>
      ),
    },
    {
      key: "className",
      header: "Class",
      render: (student: MyStudent) => (
        <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
          {classLabel(student)}
        </span>
      ),
    },
    {
      key: "attendance",
      header: "Attendance",
      render: (student: MyStudent) =>
        student.attendance_rate === null ? (
          <span className="text-xs text-gray-400">Not marked</span>
        ) : (
          <div className="flex min-w-[120px] items-center gap-2">
            <div className="h-2 w-16 overflow-hidden rounded-full bg-gray-100">
              <div
                className={`h-full rounded-full ${
                  student.attendance_rate >= 90
                    ? "bg-emerald-500"
                    : student.attendance_rate >= 75
                      ? "bg-amber-500"
                      : "bg-red-500"
                }`}
                style={{ width: `${student.attendance_rate}%` }}
              />
            </div>
            <span className="text-xs font-medium text-gray-700">{student.attendance_rate}%</span>
          </div>
        ),
    },
    {
      key: "averageMarks",
      header: "Average Marks",
      render: (student: MyStudent) =>
        student.average_marks === null ? (
          <span className="text-xs text-gray-400">No marks yet</span>
        ) : (
          <span className="font-medium text-gray-700">{student.average_marks}%</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (student: MyStudent) => <StatusBadge status={statusLabel(student.status)} />,
    },
    {
      key: "action",
      header: "Action",
      // Stays visible at the right edge while the table scrolls sideways
      className: "text-right sticky right-0 shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.15)]",
      headerClassName: "bg-gray-50",
      cellClassName: "bg-white",
      render: (student: MyStudent) => (
        <div className="text-right">
          <button
            type="button"
            onClick={() => setSelectedStudent(student)}
            aria-label={`View ${fullName(student)}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50"
          >
            <Eye size={15} /> View
          </button>
        </div>
      ),
    },
  ];

  const clearFilters = () => {
    setSearch("");
    setClassFilter("All");
    setStatusFilter("All");
  };

  // Full-page loader (same as the dashboard) until the API answers
  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading your students" />
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageHeader
        title="My Students"
        description={`View student profiles, attendance, and academic performance in your assigned classes${
          data?.academic_year ? ` for ${data.academic_year.name}` : ""
        }.`}
        breadcrumb="Teacher Portal / My Students"
      />

      {loaded?.error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-10 text-center">
          <AlertCircle className="mx-auto mb-3 text-red-400" size={30} />
          <h3 className="font-semibold text-red-800">Could not load your students</h3>
          <p className="mt-1 text-sm text-red-600">{loaded.error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            <RefreshCw size={16} />
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard label="Total Students" value={students.length} icon={<Users size={22} />} iconClassName="text-indigo-600" iconBackgroundClassName="bg-indigo-100" />
            <SummaryCard label="Active Students" value={activeCount} icon={<UserRound size={22} />} iconClassName="text-emerald-600" iconBackgroundClassName="bg-emerald-100" />
            <SummaryCard label="Average Attendance" value={averageAttendance === null ? "--" : `${averageAttendance.toFixed(1)}%`} icon={<ClipboardCheck size={22} />} iconClassName="text-blue-600" iconBackgroundClassName="bg-blue-100" />
            <SummaryCard label="Average Marks" value={averageMarks === null ? "--" : `${averageMarks.toFixed(1)}%`} icon={<TrendingUp size={22} />} iconClassName="text-purple-600" iconBackgroundClassName="bg-purple-100" />
          </div>

          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="mb-4">
              <h2 className="font-semibold text-gray-900">Student Directory</h2>
              <p className="mt-1 text-sm text-gray-500">Search students and filter by class or status.</p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <SearchBar value={search} onChange={setSearch} placeholder="Search name, roll no, admission no or email..." />
              <FilterSelect value={classFilter} onChange={setClassFilter} options={classOptions} placeholder="All Classes" />
              <FilterSelect value={statusFilter} onChange={setStatusFilter} options={statusOptions} placeholder="All Statuses" />
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-100 px-5 py-4">
              <h2 className="font-semibold text-gray-900">Student Records</h2>
              <p className="mt-1 text-xs text-gray-500">
                {filteredStudents.length} {filteredStudents.length === 1 ? "student" : "students"} found · attendance and marks are for this academic year
              </p>
            </div>
            <DataTable
              data={filteredStudents}
              columns={columns}
              rowKey={(student: MyStudent) => `${student.section_id}:${student.id}`}
              tableClassName="min-w-[850px]"
              emptyState={
                students.length === 0 ? (
                  <div className="px-5 py-12 text-center">
                    <Users className="mx-auto mb-3 text-gray-300" size={30} />
                    <h3 className="font-semibold text-gray-900">No students yet</h3>
                    <p className="mx-auto mt-1 max-w-md text-sm text-gray-500">
                      Students appear here once you are assigned a class (see My Classes) and students are enrolled in it.
                    </p>
                  </div>
                ) : (
                  <div className="px-5 py-12 text-center">
                    <Users className="mx-auto mb-3 text-gray-300" size={30} />
                    <h3 className="font-semibold text-gray-900">No students found</h3>
                    <p className="mt-1 text-sm text-gray-500">Try changing your search or filters.</p>
                    <button type="button" onClick={clearFilters} className="mt-4 text-sm font-semibold text-indigo-600 hover:underline">
                      Clear filters
                    </button>
                  </div>
                )
              }
            />
          </section>
        </>
      )}

      {selectedStudent && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setSelectedStudent(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-profile-title"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-gray-100 p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-100 text-lg font-bold text-indigo-700">
                  {initials(selectedStudent)}
                </div>
                <div>
                  <h2 id="student-profile-title" className="text-lg font-bold capitalize text-gray-900">
                    {fullName(selectedStudent)}
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Roll No. {selectedStudent.roll_no ?? "--"} · {selectedStudent.admission_no}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedStudent(null)} aria-label="Close student profile" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-indigo-50 px-3 py-1.5 text-sm font-semibold text-indigo-700">{classLabel(selectedStudent)}</span>
                <StatusBadge status={statusLabel(selectedStudent.status)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <ProfileMetric
                  label="Attendance"
                  value={percent(selectedStudent.attendance_rate)}
                  hint={`${selectedStudent.attendance_days} day${selectedStudent.attendance_days === 1 ? "" : "s"} marked`}
                />
                <ProfileMetric
                  label="Average Marks"
                  value={percent(selectedStudent.average_marks)}
                  hint={`${selectedStudent.papers_marked} paper${selectedStudent.papers_marked === 1 ? "" : "s"} marked`}
                />
              </div>
              <div className="space-y-4">
                <DetailRow icon={<Mail size={17} />} label="Email" value={selectedStudent.email ?? "--"} />
                <DetailRow icon={<Phone size={17} />} label="Phone" value={selectedStudent.phone ?? "--"} />
                <DetailRow icon={<UserRound size={17} />} label="Gender" value={selectedStudent.gender ? statusLabel(selectedStudent.gender) : "--"} />
                <DetailRow icon={<CalendarDays size={17} />} label="Admission Date" value={formatDate(selectedStudent.admission_date)} />
                <DetailRow icon={<Hash size={17} />} label="Admission No." value={selectedStudent.admission_no} />
                <DetailRow
                  icon={<BookOpen size={17} />}
                  label="You teach"
                  value={
                    [
                      ...selectedStudent.my_subjects,
                      ...(selectedStudent.is_class_teacher ? ["Class Teacher"] : []),
                    ].join(", ") || "--"
                  }
                />
              </div>
              <button type="button" onClick={() => setSelectedStudent(null)} className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700">
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ProfileMetric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl bg-gray-50 p-4">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-xl font-bold text-gray-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
    </div>
  );
}

function DetailRow({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">{icon}</div>
      <div className="min-w-0">
        <p className="text-xs text-gray-500">{label}</p>
        <p className="mt-1 break-words text-sm font-medium capitalize text-gray-900">{value}</p>
      </div>
    </div>
  );
}
