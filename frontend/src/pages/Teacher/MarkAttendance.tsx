// Teacher > Mark Attendance
// A teacher marks attendance only for the sections they are class teacher of.
// GET  /api/teacher/attendance/my-sections  -> their sections + current academic year
// GET  /api/teacher/attendance/section      -> the register for a section and date
// POST /api/teacher/attendance/bulk         -> save (table: student_attendance)

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Search,
  Users,
  XCircle,
  Save,
  RotateCcw,
  CircleHelp,
} from "lucide-react";

import {
  getAttendanceSections,
  getSectionAttendance,
  saveSectionAttendance,
  type AttendancePortal,
  type AttendanceSections,
  type SectionAttendanceDay,
  type SectionAttendanceRow,
  type StudentAttendanceStatus,
} from "../../../api/teacher/attendanceApi";
import DotsLoader from "../../components/common/DotsLoader";
import { attendanceDateProblem, isCompleteIsoDate } from "../../utils/schoolDate";

const STATUSES: { value: StudentAttendanceStatus; label: string }[] = [
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
  { value: "late", label: "Late" },
  { value: "leave", label: "Leave" },
];

const statusStyles: Record<StudentAttendanceStatus, string> = {
  present: "bg-emerald-50 text-emerald-700 border-emerald-200",
  absent: "bg-red-50 text-red-700 border-red-200",
  late: "bg-amber-50 text-amber-700 border-amber-200",
  leave: "bg-blue-50 text-blue-700 border-blue-200",
};

type Draft = { status: StudentAttendanceStatus | ""; remarks: string };
type Notice = { kind: "success" | "error" | "info"; text: string } | null;

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const studentName = (r: SectionAttendanceRow) =>
  `${r.student.first_name} ${r.student.last_name ?? ""}`.trim();

const errorText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

export default function TeacherMarkAttendance({ portal = "teacher" }: { portal?: AttendancePortal } = {}) {
  const isAdmin = portal === "admin";
  const today = todayIso();

  const [setup, setSetup] = useState<AttendanceSections | null>(null);
  const [setupError, setSetupError] = useState("");

  const [sectionId, setSectionId] = useState("");
  // attendanceDate = the date the register is loaded for; dateInput = what is
  // in the box (may be half typed). Only a complete, allowed date is loaded.
  const [attendanceDate, setAttendanceDate] = useState(today);
  const [dateInput, setDateInput] = useState(today);
  const [dateTouched, setDateTouched] = useState(false);
  const requestSeq = useRef(0);
  const [search, setSearch] = useState("");

  const [day, setDay] = useState<SectionAttendanceDay | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const year = setup?.academic_year ?? null;
  const sections = useMemo(() => setup?.sections ?? [], [setup]);
  const section = sections.find((s) => s.section_id === sectionId) ?? null;
  const sectionLabel = section ? `Class ${section.class_name} - ${section.section_name}` : "";

  // The school's own today (its timezone) once the server has answered;
  // the browser's date until then. Never in the future, inside the year.
  const schoolToday = day?.school_today ?? today;
  const minDate = year?.start_date ?? "";
  const maxDate = year && year.end_date < schoolToday ? year.end_date : schoolToday;
  const dateProblem = attendanceDateProblem(dateInput, minDate, maxDate, schoolToday);
  // Belt and braces: the server also refuses future dates
  const isFutureDate = attendanceDate > schoolToday || Boolean(day?.is_future_date);
  const locked = isFutureDate || saving;

  // 1) The teacher's class-teacher sections
  useEffect(() => {
    let cancelled = false;
    getAttendanceSections(portal)
      .then((data) => {
        if (cancelled) return;
        setSetup(data);
        if (data.sections.length > 0) setSectionId(data.sections[0].section_id);
      })
      .catch((e) => {
        if (!cancelled) setSetupError(errorText(e, "Could not load your classes"));
      });
    return () => {
      cancelled = true;
    };
  }, [portal]);

  // 2) The register for the chosen section and date
  const loadRegister = useCallback(async () => {
    if (!sectionId || !year || !isCompleteIsoDate(attendanceDate)) return;
    // Only the newest request may update the page (older answers are dropped)
    const seq = ++requestSeq.current;
    setLoading(true);
    setLoadError("");
    try {
      const data = await getSectionAttendance(
        { section_id: sectionId, academic_year_id: year.id, attendance_date: attendanceDate },
        portal
      );
      if (seq !== requestSeq.current) return;
      setDay(data);
      setDrafts(
        Object.fromEntries(
          data.records.map((r) => [r.student_id, { status: r.status ?? "", remarks: r.remarks ?? "" }])
        )
      );
    } catch (e) {
      if (seq !== requestSeq.current) return;
      setDay(null);
      setDrafts({});
      setLoadError(errorText(e, "Could not load attendance"));
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [sectionId, year, attendanceDate, portal]);

  useEffect(() => {
    void loadRegister();
  }, [loadRegister]);

  const rows = useMemo(() => day?.records ?? [], [day]);

  // Students whose mark differs from what is saved
  const changed = useMemo(
    () =>
      rows.filter((r) => {
        const d = drafts[r.student_id];
        if (!d?.status) return false;
        return d.status !== (r.status ?? "") || d.remarks.trim() !== (r.remarks ?? "");
      }),
    [rows, drafts]
  );
  const dirty = changed.length > 0;

  // Load a typed date only when it is complete and allowed, after a short
  // pause (no request for "0020-12-15" while the year is still being typed)
  useEffect(() => {
    if (dateInput === attendanceDate || dateProblem) return;
    const timer = window.setTimeout(() => {
      if (dirty && !window.confirm("You have unsaved attendance. Discard it?")) {
        setDateInput(attendanceDate);
        return;
      }
      setAttendanceDate(dateInput);
      setNotice(null);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [dateInput, attendanceDate, dateProblem, dirty]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      `${studentName(r)} ${r.student.admission_no} ${r.roll_no ?? ""}`.toLowerCase().includes(q)
    );
  }, [rows, search]);

  const counts = useMemo(() => {
    const of = (s: StudentAttendanceStatus | "") =>
      rows.filter((r) => (drafts[r.student_id]?.status ?? "") === s).length;
    return {
      total: rows.length,
      present: of("present"),
      absent: of("absent"),
      late: of("late"),
      leave: of("leave"),
      notMarked: of(""),
    };
  }, [rows, drafts]);

  function confirmDiscard() {
    return !dirty || window.confirm("You have unsaved attendance. Discard it?");
  }

  function updateDraft(studentId: string, patch: Partial<Draft>) {
    setNotice(null);
    setDrafts((current) => ({
      ...current,
      [studentId]: { ...(current[studentId] ?? { status: "", remarks: "" }), ...patch },
    }));
  }

  function markAllPresent() {
    if (isFutureDate) return;
    setNotice(null);
    setDrafts((current) => {
      const next = { ...current };
      for (const r of rows) next[r.student_id] = { ...(next[r.student_id] ?? { remarks: "" }), status: "present" };
      return next;
    });
  }

  async function saveAttendance() {
    if (saving || !year || !sectionId) return;
    if (isFutureDate) {
      setNotice({ kind: "error", text: "Attendance cannot be marked for a future date." });
      return;
    }
    if (!dirty) {
      setNotice({ kind: "info", text: "Nothing to save. Mark at least one student first." });
      return;
    }
    if (
      counts.notMarked > 0 &&
      !window.confirm(`${counts.notMarked} student(s) are not marked yet. Save the others anyway?`)
    ) {
      return;
    }

    setSaving(true);
    setNotice(null);
    try {
      const result = await saveSectionAttendance(
        {
          section_id: sectionId,
          academic_year_id: year.id,
          attendance_date: attendanceDate,
          records: changed.map((r) => ({
            student_id: r.student_id,
            status: drafts[r.student_id].status as StudentAttendanceStatus,
            remarks: drafts[r.student_id].remarks.trim() || null,
          })),
        },
        portal
      );
      await loadRegister();
      setNotice({
        kind: "success",
        text: `Attendance saved for ${result.saved_count} student(s) of ${sectionLabel} on ${attendanceDate}.`,
      });
    } catch (e) {
      setNotice({ kind: "error", text: errorText(e, "Could not save attendance") });
    } finally {
      setSaving(false);
    }
  }

  // ---------- Page states before the register ----------
  const blocked =
    setupError ||
    (setup && !year && (isAdmin ? "No current academic year is set. Set one in Academic Years." : "No current academic year is set. Ask the school admin to set one.")) ||
    (setup &&
      sections.length === 0 &&
      (isAdmin
        ? "No active sections yet. Add classes and sections first (Classes & Sections page)."
        : "You are not the class teacher of any section yet. Ask the school admin to assign you as class teacher (Classes & Sections or Teachers page).")) ||
    "";

  const presentPct =
    counts.present + counts.late + counts.absent > 0
      ? Math.round(((counts.present + counts.late) / (counts.present + counts.late + counts.absent)) * 100)
      : null;

  // One full-page loader (same as the dashboard) until the data is in:
  // first the teacher's classes, then the register of the first class
  const firstLoad = !blocked && (!setup || (day === null && !loadError));
  if (firstLoad) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading attendance" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-600">
              <ClipboardCheck size={18} />
              {isAdmin ? "Admin / Student Attendance" : "Teacher Portal"}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Mark Attendance</h1>
            <p className="mt-1 text-sm text-slate-500">
              {isAdmin ? "Mark daily attendance for any class and section" : "Mark daily attendance for the classes you are class teacher of"}
              {year ? ` · Academic year ${year.name}` : ""}.
            </p>
          </div>

          <button
            onClick={markAllPresent}
            disabled={rows.length === 0 || locked}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:opacity-50"
          >
            <CheckCircle2 size={17} />
            Mark All Present
          </button>
        </div>

        {blocked ? (
          <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
            {blocked}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
              <SummaryCard title="Total Students" value={counts.total} icon={<Users size={20} />} color="indigo" />
              <SummaryCard title="Present" value={counts.present} icon={<CheckCircle2 size={20} />} color="green" />
              <SummaryCard title="Absent" value={counts.absent} icon={<XCircle size={20} />} color="red" />
              <SummaryCard title="Late" value={counts.late} icon={<Clock3 size={20} />} color="amber" />
              <SummaryCard title="On Leave" value={counts.leave} icon={<CalendarDays size={20} />} color="blue" />
              <SummaryCard title="Not Marked" value={counts.notMarked} icon={<CircleHelp size={20} />} color="slate" />
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <h2 className="mb-4 text-lg font-bold text-slate-900">Attendance Details</h2>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label htmlFor="attendance-class" className="mb-2 block text-sm font-medium text-slate-700">
                    Select Class
                  </label>
                  <select
                    id="attendance-class"
                    value={sectionId}
                    onChange={(event) => {
                      if (!confirmDiscard()) return;
                      setSectionId(event.target.value);
                      setSearch("");
                      setNotice(null);
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  >
                    {sections.map((s) => (
                      <option key={s.section_id} value={s.section_id}>
                        Class {s.class_name} - {s.section_name} ({s.student_count} students)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="attendance-date" className="mb-2 block text-sm font-medium text-slate-700">
                    Attendance Date
                  </label>
                  <input
                    id="attendance-date"
                    type="date"
                    value={dateInput}
                    min={minDate}
                    max={maxDate}
                    aria-invalid={dateTouched && Boolean(dateProblem)}
                    aria-describedby="attendance-date-help"
                    onChange={(event) => setDateInput(event.target.value)}
                    onBlur={() => setDateTouched(true)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                  {dateTouched && dateProblem && dateInput !== attendanceDate && (
                    <p id="attendance-date-help" className="mt-1 text-xs text-amber-700">
                      {dateProblem} Showing {attendanceDate}.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="student-search" className="mb-2 block text-sm font-medium text-slate-700">
                    Search Student
                  </label>
                  <div className="relative">
                    <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="student-search"
                      type="text"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Name, roll no. or admission no."
                      className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>
                </div>
              </div>
            </section>

            {notice && (
              <div
                role={notice.kind === "error" ? "alert" : "status"}
                className={`rounded-xl border px-4 py-3 text-sm ${
                  notice.kind === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : notice.kind === "error"
                      ? "border-red-200 bg-red-50 text-red-700"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                {notice.text}
              </div>
            )}

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Student Attendance</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {sectionLabel} · {attendanceDate} · {filteredRows.length} students shown
                    {day ? ` · ${day.marked} saved, ${day.unmarked} not saved` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      if (!confirmDiscard()) return;
                      setNotice(null);
                      void loadRegister();
                    }}
                    disabled={loading || saving}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {loading ? <DotsLoader size="sm" tone="inherit" /> : <RotateCcw size={16} />}
                    Load Saved
                  </button>
                  <button
                    onClick={() => void saveAttendance()}
                    disabled={locked || loading || !dirty}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#27348b] px-4 py-2.5 text-sm font-semibold text-white shadow-sm disabled:opacity-50"
                  >
                    {saving ? <DotsLoader size="sm" tone="inherit" decorative /> : <Save size={16} />}
                    {saving ? "Saving..." : dirty ? `Save Attendance (${changed.length})` : "Save Attendance"}
                  </button>
                </div>
              </div>

              {loadError ? (
                <div role="alert" className="m-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  Could not load attendance: {loadError}{" "}
                  <button onClick={() => void loadRegister()} className="font-semibold underline">
                    Retry
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-6 py-4 font-semibold">Roll No.</th>
                        <th className="px-6 py-4 font-semibold">Student</th>
                        <th className="px-6 py-4 font-semibold">Admission No.</th>
                        <th className="px-6 py-4 font-semibold">Status</th>
                        <th className="px-6 py-4 font-semibold">Mark Attendance</th>
                        <th className="px-6 py-4 font-semibold">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loading && rows.length === 0 && (
                        <tr>
                          <td colSpan={6}>
                            <DotsLoader block label="Loading students" />
                          </td>
                        </tr>
                      )}

                      {filteredRows.map((r) => {
                        const d = drafts[r.student_id] ?? { status: "", remarks: "" };
                        const unsaved =
                          d.status && (d.status !== (r.status ?? "") || d.remarks.trim() !== (r.remarks ?? ""));
                        const name = studentName(r);
                        return (
                          <tr key={r.student_id} className="transition hover:bg-slate-50/70">
                            <td className="px-6 py-4 font-semibold text-slate-700">{r.roll_no ?? "—"}</td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 font-bold uppercase text-indigo-700">
                                  {name
                                    .split(" ")
                                    .map((part) => part[0])
                                    .slice(0, 2)
                                    .join("")}
                                </div>
                                <div>
                                  <p className="font-semibold capitalize text-slate-900">{name}</p>
                                  <p className="text-xs text-slate-500">{sectionLabel}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-slate-600">{r.student.admission_no}</td>
                            <td className="px-6 py-4">
                              {d.status ? (
                                <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${statusStyles[d.status]}`}>
                                  {STATUSES.find((s) => s.value === d.status)?.label}
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400">Not marked</span>
                              )}
                              {unsaved && <p className="mt-1 text-[11px] font-medium text-amber-600">Unsaved</p>}
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex flex-wrap gap-2">
                                {STATUSES.map((s) => (
                                  <button
                                    key={s.value}
                                    onClick={() => updateDraft(r.student_id, { status: s.value })}
                                    disabled={locked}
                                    aria-pressed={d.status === s.value}
                                    aria-label={`Mark ${name} ${s.label}`}
                                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                                      d.status === s.value
                                        ? statusStyles[s.value] + " ring-1 ring-current"
                                        : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                                    }`}
                                  >
                                    {s.label}
                                  </button>
                                ))}
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <input
                                value={d.remarks}
                                maxLength={1000}
                                disabled={locked}
                                onChange={(e) => updateDraft(r.student_id, { remarks: e.target.value })}
                                placeholder="Optional"
                                aria-label={`Remarks for ${name}`}
                                className="w-full min-w-[130px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                              />
                            </td>
                          </tr>
                        );
                      })}

                      {!loading && filteredRows.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-6 py-12 text-center">
                            <Search className="mx-auto mb-3 text-slate-300" size={30} />
                            <p className="font-semibold text-slate-700">No students found</p>
                            <p className="mt-1 text-sm text-slate-500">
                              {rows.length === 0
                                ? "No active students are enrolled in this section for the current year."
                                : "Try a different search term."}
                            </p>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <span>Saved to the school database. Saving the same day again updates it.</span>
                <span>
                  {presentPct === null ? "No attendance marked yet" : `${presentPct}% present (late counts as present)`}
                </span>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  icon,
  color,
}: {
  title: string;
  value: number;
  icon: ReactNode;
  color: "indigo" | "green" | "red" | "amber" | "blue" | "slate";
}) {
  const colors = {
    indigo: "bg-indigo-50 text-indigo-600",
    green: "bg-emerald-50 text-emerald-600",
    red: "bg-red-50 text-red-600",
    amber: "bg-amber-50 text-amber-600",
    blue: "bg-blue-50 text-blue-600",
    slate: "bg-slate-100 text-slate-600",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
        </div>
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${colors[color]}`}>{icon}</div>
      </div>
    </div>
  );
}
