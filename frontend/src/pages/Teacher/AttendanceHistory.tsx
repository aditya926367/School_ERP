import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Download,
  Search,
  Users,
  XCircle,
  Clock3,
  CalendarCheck,
  Filter,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import {
  getAttendanceHistory,
  type AttendanceHistoryData,
  type AttendanceHistorySection,
} from "../../../api/teacher/teacherPortalApi";

const MAX_DAYS = 92;

const STATUS_OPTIONS = [
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
  { value: "late", label: "Late" },
  { value: "leave", label: "Leave" },
];

const statusStyles: Record<string, string> = {
  present: "bg-emerald-50 text-emerald-700 border-emerald-200",
  absent: "bg-red-50 text-red-700 border-red-200",
  late: "bg-amber-50 text-amber-700 border-amber-200",
  leave: "bg-blue-50 text-blue-700 border-blue-200",
};

function statusLabel(status: string) {
  return STATUS_OPTIONS.find((s) => s.value === status)?.label ?? status;
}

// Local date as "YYYY-MM-DD"
function toDay(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function daysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return toDay(date);
}

function rangeDays(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

// "1" + "B" -> "Class 1-B"
function sectionLabel(item: { class_name: string; section_name: string }) {
  const name = /^class\b/i.test(item.class_name) ? item.class_name : `Class ${item.class_name}`;
  return `${name}-${item.section_name}`;
}

function formatDate(day: string) {
  return new Date(`${day}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

type Loaded = {
  key: string;
  data: AttendanceHistoryData | null;
  error: string | null;
};

export default function TeacherAttendanceHistory() {
  const [selectedClass, setSelectedClass] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  // Default: last 30 days (the dates are sent to the backend)
  const [startDate, setStartDate] = useState(() => daysAgo(29));
  const [endDate, setEndDate] = useState(() => toDay(new Date()));
  const [search, setSearch] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  const rangeError = !startDate || !endDate
    ? "Choose both From and To dates."
    : startDate > endDate
      ? "From date must be on or before To date."
      : rangeDays(startDate, endDate) > MAX_DAYS
        ? `Choose a range of ${MAX_DAYS} days or less.`
        : null;

  const requestKey = rangeError ? null : `${startDate}|${endDate}|${reloadKey}`;

  useEffect(() => {
    if (!requestKey) return;
    let cancelled = false;
    const [from, to] = requestKey.split("|");

    getAttendanceHistory({ from, to })
      .then((data) => {
        if (!cancelled) setLoaded({ key: requestKey, data, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoaded({
            key: requestKey,
            data: null,
            error: err instanceof Error ? err.message : "Could not load attendance history",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const loading = requestKey !== null && loaded?.key !== requestKey;
  const data = loaded?.data ?? null;
  const records = useMemo(() => data?.records ?? [], [data]);

  // While new dates load, the previous result stays in `loaded`, so the class list stays
  const sections: AttendanceHistorySection[] = data?.sections ?? [];

  const filteredRecords = useMemo(() => {
    const query = search.toLowerCase().trim();
    return records.filter((record) => {
      const matchesClass = selectedClass === "all" || record.section_id === selectedClass;
      const matchesStatus = statusFilter === "all" || record.status === statusFilter;
      const matchesSearch =
        !query ||
        `${record.student_name} ${record.admission_no} ${record.roll_no ?? ""} ${sectionLabel(record)}`
          .toLowerCase()
          .includes(query);
      return matchesClass && matchesStatus && matchesSearch;
    });
  }, [records, selectedClass, statusFilter, search]);

  const stats = useMemo(() => ({
    total: filteredRecords.length,
    present: filteredRecords.filter((r) => r.status === "present").length,
    absent: filteredRecords.filter((r) => r.status === "absent").length,
    late: filteredRecords.filter((r) => r.status === "late").length,
    leave: filteredRecords.filter((r) => r.status === "leave").length,
  }), [filteredRecords]);

  // Same rule as everywhere else in the ERP: late still counts as attended
  const attendancePercentage = stats.total
    ? Math.round(((stats.present + stats.late) / stats.total) * 1000) / 10
    : null;

  const resetFilters = () => {
    setSelectedClass("all");
    setStatusFilter("all");
    setStartDate(daysAgo(29));
    setEndDate(toDay(new Date()));
    setSearch("");
  };

  const exportCSV = () => {
    const header = ["Date", "Class", "Roll No", "Admission No", "Student Name", "Status", "Remarks"];

    const rows = filteredRecords.map((record) => [
      record.date,
      sectionLabel(record),
      record.roll_no ?? "",
      record.admission_no,
      record.student_name,
      statusLabel(record.status),
      record.remarks ?? "",
    ]);

    const csv = [header, ...rows]
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `attendance-history-${startDate}-to-${endDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Full-page loader (same as the dashboard) on the first load only
  if (!loaded && loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading attendance history" />
      </div>
    );
  }

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-600">
              <CalendarCheck size={18} />
              Teacher Portal
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Attendance History
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Review student attendance records of your classes and export reports
              {data?.academic_year ? ` (${data.academic_year.name})` : ""}.
            </p>
          </div>

          <button
            onClick={exportCSV}
            disabled={filteredRecords.length === 0 || loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#27348b] px-4 py-3 text-sm font-semibold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={17} />
            Export CSV
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard title="Total Records" value={stats.total} icon={<ClipboardList size={20} />} tone="indigo" />
          <StatCard title="Present" value={stats.present} icon={<CheckCircle2 size={20} />} tone="green" />
          <StatCard title="Absent" value={stats.absent} icon={<XCircle size={20} />} tone="red" />
          <StatCard title="Late" value={stats.late} icon={<Clock3 size={20} />} tone="amber" />
          <StatCard
            title="Attendance Rate"
            value={attendancePercentage === null ? "--" : `${attendancePercentage}%`}
            icon={<Users size={20} />}
            tone="blue"
          />
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center gap-2">
            <Filter size={19} className="text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-900">Filter Records</h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div>
              <label htmlFor="history-class" className="mb-2 block text-sm font-medium text-slate-700">
                Class
              </label>
              <select
                id="history-class"
                value={selectedClass}
                onChange={(event) => setSelectedClass(event.target.value)}
                className={inputClass}
              >
                <option value="all">All Classes</option>
                {sections.map((section) => (
                  <option key={section.section_id} value={section.section_id}>
                    {sectionLabel(section)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="history-status" className="mb-2 block text-sm font-medium text-slate-700">
                Attendance Status
              </label>
              <select
                id="history-status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className={inputClass}
              >
                <option value="all">All Statuses</option>
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="history-start" className="mb-2 block text-sm font-medium text-slate-700">
                From Date
              </label>
              <input
                id="history-start"
                type="date"
                value={startDate}
                max={endDate || undefined}
                onChange={(event) => setStartDate(event.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="history-end" className="mb-2 block text-sm font-medium text-slate-700">
                To Date
              </label>
              <input
                id="history-end"
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(event) => setEndDate(event.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="history-search" className="mb-2 block text-sm font-medium text-slate-700">
                Search Student
              </label>
              <div className="relative">
                <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="history-search"
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Name, roll or admission no."
                  className="w-full rounded-xl border border-slate-200 py-3 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>
          </div>

          {rangeError && (
            <p className="mt-3 flex items-center gap-2 text-sm font-medium text-amber-700">
              <AlertCircle size={16} />
              {rangeError}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-500">
              Showing <span className="font-semibold text-slate-800">{filteredRecords.length}</span> matching records
            </p>
            <button
              onClick={resetFilters}
              className="rounded-lg bg-[#27348b] px-3 py-2 text-sm font-semibold text-white"
            >
              Reset Filters
            </button>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-4 sm:p-6">
            <h2 className="text-lg font-bold text-slate-900">Attendance Records</h2>
            <p className="mt-1 text-sm text-slate-500">
              Student-wise attendance history based on the selected filters.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-4 font-semibold">Date</th>
                  <th className="px-6 py-4 font-semibold">Student</th>
                  <th className="px-6 py-4 font-semibold">Admission No.</th>
                  <th className="px-6 py-4 font-semibold">Class</th>
                  <th className="px-6 py-4 font-semibold">Roll No.</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10">
                      <DotsLoader block label="Loading records" />
                    </td>
                  </tr>
                ) : loaded?.error ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-14 text-center">
                      <AlertCircle size={32} className="mx-auto mb-3 text-red-300" />
                      <p className="font-semibold text-red-700">Could not load attendance history</p>
                      <p className="mt-1 text-sm text-red-600">{loaded.error}</p>
                      <button
                        onClick={() => setReloadKey((k) => k + 1)}
                        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                      >
                        <RefreshCw size={16} />
                        Try again
                      </button>
                    </td>
                  </tr>
                ) : filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-14 text-center">
                      <CalendarDays size={32} className="mx-auto mb-3 text-slate-300" />
                      <p className="font-semibold text-slate-700">No attendance records found</p>
                      <p className="mt-1 text-sm text-slate-500">
                        {sections.length === 0 && records.length === 0
                          ? "No class is assigned to you yet (see My Classes)."
                          : "Attendance appears here after it is saved on Mark Attendance. Try other dates or filters."}
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((record) => (
                    <tr key={record.id} className="transition hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-6 py-4 text-slate-600">{formatDate(record.date)}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold uppercase text-indigo-700">
                            {record.student_name
                              .split(" ")
                              .map((part) => part[0])
                              .slice(0, 2)
                              .join("")}
                          </div>
                          <span className="font-semibold capitalize text-slate-900">{record.student_name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-600">{record.admission_no}</td>
                      <td className="px-6 py-4 text-slate-600">{sectionLabel(record)}</td>
                      <td className="px-6 py-4 text-slate-600">{record.roll_no ?? "--"}</td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${
                            statusStyles[record.status] ?? "border-slate-200 bg-slate-50 text-slate-700"
                          }`}
                        >
                          {statusLabel(record.status)}
                        </span>
                        {record.remarks && (
                          <p className="mt-1 max-w-[200px] truncate text-xs text-slate-400" title={record.remarks}>
                            {record.remarks}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-500 sm:px-6">
            Records of your classes for the current academic year. Up to {MAX_DAYS} days at a time; the attendance rate counts present + late.
          </div>
        </section>
      </div>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon,
  tone,
}: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  tone: "indigo" | "green" | "red" | "amber" | "blue";
}) {
  const tones = {
    indigo: "bg-indigo-50 text-indigo-600",
    green: "bg-emerald-50 text-emerald-600",
    red: "bg-red-50 text-red-600",
    amber: "bg-amber-50 text-amber-600",
    blue: "bg-blue-50 text-blue-600",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
        </div>
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${tones[tone]}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
