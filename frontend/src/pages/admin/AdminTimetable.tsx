import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  CalendarDays,
  Plus,
  Search,
  Clock,
  Users,
  BookOpen,
  X,
  Loader2,
} from "lucide-react";
import { EditButton, DeleteButton } from "../../components/common/ActionButtons";
import Pagination from "../../components/common/Pagination";
import {
  DAY_NAMES,
  getTimetable,
  getTimetableOptions,
  createTimetableEntry,
  updateTimetableEntry,
  deleteTimetableEntry,
} from "../../../api/timetableApi";
import type {
  PeriodType,
  TimetableEntry,
  TimetableOptions,
} from "../../../api/timetableApi";

type FormState = {
  section_id: string;
  day_of_week: number;
  period_no: number;
  period_type: PeriodType;
  start_time: string;
  end_time: string;
  subject_id: string;
  room_no: string;
  title: string;
};

const emptyForm: FormState = {
  section_id: "",
  day_of_week: 1,
  period_no: 1,
  period_type: "lecture",
  start_time: "09:00",
  end_time: "09:45",
  subject_id: "",
  room_no: "",
  title: "",
const initialEntries: TimetableEntry[] = [];

const emptyForm = {
  className: "",
  section: "",
  day: "Monday",
  period: "Period 1",
  startTime: "09:00",
  endTime: "09:45",
  subject: "",
  teacher: "",
  room: "",
};

const PERIOD_TYPES: { value: PeriodType; label: string }[] = [
  { value: "lecture", label: "Lecture" },
  { value: "practical", label: "Practical" },
  { value: "activity", label: "Activity" },
  { value: "break", label: "Break" },
];

const ALL = "all";

function teacherName(entry: TimetableEntry) {
  if (!entry.teacher) return "—";
  return `${entry.teacher.first_name} ${entry.teacher.last_name ?? ""}`.trim();
}

function errorText(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export default function AdminTimetable() {
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [options, setOptions] = useState<TimetableOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [selectedSection, setSelectedSection] = useState(ALL);
  const [selectedDay, setSelectedDay] = useState(ALL);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const pageSizes = [5, 10, 25, 50];

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<TimetableEntry | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const loadEntries = useCallback(async () => {
    const data = await getTimetable();
    setEntries(data);
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const [opts, data] = await Promise.all([getTimetableOptions(), getTimetable()]);
        if (cancelled) return;
        setOptions(opts);
        setEntries(data);
      } catch (error) {
        if (!cancelled) setLoadError(errorText(error, "Failed to load timetable."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const sections = options?.sections ?? [];
  const academicYear = options?.academic_year ?? null;
  const yearLocked = academicYear?.status === "completed";

  // Subjects (with their assigned teacher) for the class of the section in the form
  const formClassId = sections.find((s) => s.section_id === form.section_id)?.class_id;
  const formSubjects = useMemo(
    () => (options?.class_subjects ?? []).filter((cs) => cs.class_id === formClassId),
    [options, formClassId]
  );
  const selectedSubject = formSubjects.find((cs) => cs.subject_id === form.subject_id);

  const filteredEntries = useMemo(() => {
    const query = search.trim().toLowerCase();

    return entries.filter((entry) => {
      const matchesSection = selectedSection === ALL || entry.section_id === selectedSection;
      const matchesDay = selectedDay === ALL || entry.day_of_week === Number(selectedDay);
      const matchesSearch =
        !query ||
        [
          entry.subjects?.name,
          teacherName(entry),
          entry.room_no,
          entry.title,
          `period ${entry.period_no}`,
          entry.period_type,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query);

      return matchesSection && matchesDay && matchesSearch;
    });
  }, [entries, selectedSection, selectedDay, search]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const visibleEntries = filteredEntries.slice(startIndex, startIndex + pageSize);

  const totalClasses = new Set(entries.map((e) => e.section_id)).size;
  const totalSubjects = new Set(entries.map((e) => e.subject_id).filter(Boolean)).size;
  const totalTeachers = new Set(entries.map((e) => e.teacher_staff_id).filter(Boolean)).size;

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...emptyForm,
      section_id: selectedSection !== ALL ? selectedSection : sections[0]?.section_id ?? "",
      day_of_week: selectedDay !== ALL ? Number(selectedDay) : 1,
    });
    setFormError("");
    setNotice("");
    setShowModal(true);
  };

  const openEdit = (entry: TimetableEntry) => {
    setEditing(entry);
    setForm({
      section_id: entry.section_id,
      day_of_week: entry.day_of_week,
      period_no: entry.period_no,
      period_type: (entry.period_type as PeriodType) ?? "lecture",
      start_time: entry.start_time ?? "",
      end_time: entry.end_time ?? "",
      subject_id: entry.subject_id ?? "",
      room_no: entry.room_no ?? "",
      title: entry.title ?? "",
    });
    setFormError("");
    setNotice("");
    setShowModal(true);
  };

  const closeModal = () => {
    if (saving) return;
    setShowModal(false);
    setEditing(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");

    if (!academicYear) {
      setFormError("No current academic year is set. Set one before creating a timetable.");
      return;
    }
    if (!form.section_id) {
      setFormError("Select a class.");
      return;
    }
    if (form.start_time >= form.end_time) {
      setFormError("End time must be later than start time.");
      return;
    }

    const isBreak = form.period_type === "break";
    const isAcademic = form.period_type === "lecture" || form.period_type === "practical";

    if (isAcademic && !form.subject_id) {
      setFormError("Select a subject for lecture and practical periods.");
      return;
    }
    if (isAcademic && selectedSubject && !selectedSubject.teacher_staff_id) {
      setFormError(
        "This subject has no teacher assigned for the class. Assign one on the Class-Subject-Teacher page first."
      );
      return;
    }

    const subjectId = isBreak ? null : form.subject_id || null;
    const teacherId = isBreak ? null : selectedSubject?.teacher_staff_id ?? null;

    const payload = {
      day_of_week: form.day_of_week,
      period_no: form.period_no,
      period_type: form.period_type,
      start_time: form.start_time,
      end_time: form.end_time,
      subject_id: subjectId,
      teacher_staff_id: teacherId,
      room_no: form.room_no.trim() || null,
      title: form.title.trim() || null,
    };

    setSaving(true);
    try {
      if (editing) {
        await updateTimetableEntry(editing.id, payload);
        setNotice("Timetable entry updated.");
      } else {
        await createTimetableEntry({
          ...payload,
          academic_year_id: academicYear.id,
          section_id: form.section_id,
        });
        setPage(1);
        setNotice("Timetable entry created.");
      }
      await loadEntries();
      setShowModal(false);
      setEditing(null);
    } catch (error) {
      setFormError(errorText(error, "Failed to save timetable entry."));
    } finally {
      setSaving(false);
    }
  };

  const deleteEntry = async (entry: TimetableEntry) => {
    const label = entry.subjects?.name ?? entry.title ?? `Period ${entry.period_no}`;
    if (!window.confirm(`Delete ${label} from ${DAY_NAMES[entry.day_of_week]}?`)) return;

    try {
      await deleteTimetableEntry(entry.id);
      await loadEntries();
      setNotice("Timetable entry deleted.");
    } catch (error) {
      setNotice(errorText(error, "Failed to delete timetable entry."));
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-600">
              <CalendarDays size={18} />
              Admin Portal
            </div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Timetable Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage class schedules, subjects, teachers, periods, and rooms.
              {academicYear && (
                <span className="ml-1 font-medium text-slate-700">
                  Academic year: {academicYear.name}
                </span>
              )}
            </p>
          </div>

          <button
            onClick={openCreate}
            disabled={loading || !academicYear || yearLocked || sections.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#27348b] px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={18} />
            Create Timetable Entry
          </button>
        </div>

        {loadError && (
          <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
            {loadError}
          </div>
        )}

        {!loading && !loadError && !academicYear && (
          <div className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            No current academic year is set. Set a current academic year to manage the timetable.
          </div>
        )}

        {yearLocked && (
          <div className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            The current academic year is completed. Its timetable can no longer be changed.
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-800"
          >
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard title="Classes" value={totalClasses} icon={<Users size={20} />} />
          <StatCard title="Subjects" value={totalSubjects} icon={<BookOpen size={20} />} />
          <StatCard title="Teachers" value={totalTeachers} icon={<Users size={20} />} />
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="mb-4 font-bold text-slate-900">Find Timetable Entries</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Class</label>
              <select
                value={selectedSection}
                onChange={(event) => {
                  setSelectedSection(event.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm"
              >
                <option value={ALL}>All Classes</option>
                {sections.map((s) => (
                  <option key={s.section_id} value={s.section_id}>
                    {s.class_name}-{s.section_name}
                  </option>
                ))}
                <option>All Classes</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Day</label>
              <select
                value={selectedDay}
                onChange={(event) => {
                  setSelectedDay(event.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm"
              >
                <option value={ALL}>All Days</option>
                {DAY_NAMES.slice(1).map((day, i) => (
                  <option key={day} value={i + 1}>
                    {day}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Search</label>
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Subject, teacher, or room"
                  className="w-full rounded-xl border border-slate-200 py-3 pl-9 pr-3 text-sm"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-5">
            <h2 className="font-bold text-slate-900">Weekly Schedule</h2>
            <p className="mt-1 text-sm text-slate-500">
              {filteredEntries.length} timetable entries found
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-4">Class</th>
                  <th className="px-5 py-4">Day / Period</th>
                  <th className="px-5 py-4">Time</th>
                  <th className="px-5 py-4">Subject</th>
                  <th className="px-5 py-4">Teacher</th>
                  <th className="px-5 py-4">Room</th>
                  <th className="px-5 py-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 animate-spin" size={22} />
                      Loading timetable...
                    </td>
                  </tr>
                )}

                {!loading &&
                  visibleEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50">
                      <td className="px-5 py-4 font-semibold text-slate-800">
                        {entry.sections.classes.name}-{entry.sections.name}
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-medium text-slate-800">
                          {DAY_NAMES[entry.day_of_week]}
                        </div>
                        <div className="text-xs text-slate-500">
                          Period {entry.period_no}
                          <span className="ml-1 capitalize">· {entry.period_type}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock size={14} />
                          {entry.start_time} – {entry.end_time}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-medium text-indigo-700">
                        {entry.subjects?.name ?? entry.title ?? "—"}
                      </td>
                      <td className="px-5 py-4 text-slate-600">{teacherName(entry)}</td>
                      <td className="px-5 py-4 text-slate-600">{entry.room_no ?? "—"}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <EditButton
                            title="Edit Timetable Entry"
                            onClick={() => openEdit(entry)}
                          />
                          <DeleteButton
                            title="Delete Timetable Entry"
                            onClick={() => deleteEntry(entry)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}

                {!loading && visibleEntries.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center text-slate-500">
                      No timetable entries found. Adjust the filters or create an entry.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredEntries.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            pageSizes={pageSizes}
            itemLabel="timetable entries"
          />
        </section>

        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="timetable-modal-title"
              className="my-6 w-full max-w-2xl rounded-2xl bg-white shadow-xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 p-5">
                <div>
                  <h2 id="timetable-modal-title" className="text-lg font-bold text-slate-900">
                    {editing ? "Edit Timetable Entry" : "Create Timetable Entry"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Subjects and teachers come from the Class-Subject-Teacher page.
                  </p>
                </div>
                <button
                  onClick={closeModal}
                  aria-label="Close modal"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 p-5">
                {formError && (
                  <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Class">
                    <select
                      value={form.section_id}
                      disabled={!!editing}
                      onChange={(event) =>
                        setForm({ ...form, section_id: event.target.value, subject_id: "" })
                      }
                      className="form-control disabled:bg-slate-50"
                      required
                    >
                      <option value="" disabled>
                        Select class
                      </option>
                      {sections.map((s) => (
                        <option key={s.section_id} value={s.section_id}>
                          {s.class_name}-{s.section_name}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Period Type">
                    <select
                      value={form.period_type}
                      onChange={(event) => {
                        const period_type = event.target.value as PeriodType;
                        setForm({
                          ...form,
                          period_type,
                          subject_id: period_type === "break" ? "" : form.subject_id,
                        });
                      }}
                      className="form-control"
                    >
                      {PERIOD_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Day">
                    <select
                      value={form.day_of_week}
                      onChange={(event) =>
                        setForm({ ...form, day_of_week: Number(event.target.value) })
                      }
                      className="form-control"
                    >
                      {DAY_NAMES.slice(1).map((day, i) => (
                        <option key={day} value={i + 1}>
                          {day}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Period">
                    <select
                      value={form.period_no}
                      onChange={(event) =>
                        setForm({ ...form, period_no: Number(event.target.value) })
                      }
                      className="form-control"
                    >
                      {Array.from({ length: 12 }, (_, i) => (
                        <option key={i + 1} value={i + 1}>
                          Period {i + 1}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Start Time">
                    <input
                      type="time"
                      required
                      value={form.start_time}
                      onChange={(event) => setForm({ ...form, start_time: event.target.value })}
                      className="form-control"
                    />
                  </Field>

                  <Field label="End Time">
                    <input
                      type="time"
                      required
                      value={form.end_time}
                      onChange={(event) => setForm({ ...form, end_time: event.target.value })}
                      className="form-control"
                    />
                  </Field>

                  {form.period_type !== "break" && (
                    <>
                      <Field label="Subject">
                        <select
                          value={form.subject_id}
                          required={form.period_type !== "activity"}
                          onChange={(event) =>
                            setForm({ ...form, subject_id: event.target.value })
                          }
                          className="form-control"
                        >
                          <option value="">
                            {formSubjects.length === 0
                              ? "No subjects assigned to this class"
                              : form.period_type === "activity"
                              ? "No subject"
                              : "Select subject"}
                          </option>
                          {formSubjects.map((cs) => (
                            <option key={cs.subject_id} value={cs.subject_id}>
                              {cs.subject_name}
                              {cs.subject_code ? ` (${cs.subject_code})` : ""}
                            </option>
                          ))}
                        </select>
                      </Field>

                      <Field label="Teacher">
                        <input
                          readOnly
                          value={
                            selectedSubject
                              ? selectedSubject.teacher_name
                                ? `${selectedSubject.teacher_name}${
                                    selectedSubject.teacher_code
                                      ? ` (${selectedSubject.teacher_code})`
                                      : ""
                                  }`
                                : "No teacher assigned"
                              : ""
                          }
                          placeholder="Filled from the subject"
                          className="form-control bg-slate-50"
                        />
                      </Field>
                    </>
                  )}

                  <Field label="Room">
                    <input
                      value={form.room_no}
                      onChange={(event) => setForm({ ...form, room_no: event.target.value })}
                      placeholder="e.g. Room 101"
                      maxLength={60}
                      className="form-control"
                    />
                  </Field>

                  <Field label="Title (optional)">
                    <input
                      value={form.title}
                      onChange={(event) => setForm({ ...form, title: event.target.value })}
                      placeholder={
                        form.period_type === "break" ? "e.g. Lunch Break" : "e.g. Assembly"
                      }
                      maxLength={120}
                      className="form-control"
                    />
                  </Field>
                </div>

                <p className="text-xs text-slate-500">
                  A class cannot have two entries in the same period on the same day, and a
                  teacher cannot be in two classes at the same time.
                </p>

                <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-4 sm:flex-row">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {saving && <Loader2 size={16} className="animate-spin" />}
                    {editing ? "Save Changes" : "Create Entry"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
      <style>{`.form-control { width: 100%; border: 1px solid #e2e8f0; border-radius: 0.75rem; background: white; padding: 0.75rem; font-size: 0.875rem; outline: none; } .form-control:focus { border-color: #6366f1; box-shadow: 0 0 0 2px #e0e7ff; }`}</style>
    </div>
  );
}

function StatCard({ title, value, icon }: { title: string; value: number; icon: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
        </div>
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          {icon}
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-slate-700">{label}</label>
      {children}
    </div>
  );
}
