// Admin > Class-Subject-Teacher Mapping
// Which subjects each class studies and who teaches them (current academic year).
// Saved in: class_subjects (class + subject + teacher). The teacher covers every
// section of the class; Timetable, Teacher Dashboard, Marks and Homework use it.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, X, BookOpen, Users, GraduationCap } from "lucide-react";
import DataTable from "../../components/common/DataTable";
import SearchBar from "../../components/common/SearchBar";
import Pagination from "../../components/common/Pagination";
import PageHeader from "../../components/common/PageHeader";
import SummaryCard from "../../components/common/SummaryCard";
import StatusBadge from "../../components/common/StatusBadge";
import DotsLoader from "../../components/common/DotsLoader";
import { EditButton, DeleteButton } from "../../components/common/ActionButtons";
import {
  getClassOverview,
  addClassSubject,
  updateClassSubjectTeacher,
  removeClassSubject,
} from "../../../api/admin/classApi";
import type { ClassOverview } from "../../../api/admin/classApi";

interface Mapping {
  id: string; // class_subjects id
  classId: string;
  className: string;
  sections: string;
  subjectId: string;
  subject: string;
  subjectCode: string;
  type: string;
  teacherId: string | null;
  teacher: string;
}

interface MappingForm {
  classId: string;
  subjectId: string;
  teacherId: string;
}

type Notice = { kind: "success" | "error"; text: string } | null;

const emptyForm: MappingForm = { classId: "", subjectId: "", teacherId: "" };
const PAGE_SIZES = [5, 10, 20, 50];

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

const typeLabel = (type: string) => (type ? type.charAt(0).toUpperCase() + type.slice(1) : "-");

export default function ClassSubjectTeacherMapping() {
  const [overview, setOverview] = useState<ClassOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState<Notice>(null);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Mapping | null>(null);
  const [form, setForm] = useState<MappingForm>(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const reload = useCallback(async () => {
    setOverview(await getClassOverview());
  }, []);

  useEffect(() => {
    let cancelled = false;
    getClassOverview()
      .then((data) => {
        if (!cancelled) setOverview(data);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(errorText(error, "Could not load class subjects."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const classes = useMemo(() => overview?.classes ?? [], [overview]);
  const teachers = overview?.teachers ?? [];
  const allSubjects = useMemo(() => overview?.subjects ?? [], [overview]);
  const academicYear = overview?.current_academic_year ?? null;
  const yearLocked = !academicYear || academicYear.status === "completed";

  const mappings = useMemo<Mapping[]>(
    () =>
      classes.flatMap((schoolClass) =>
        schoolClass.subjects.map((cs) => ({
          id: cs.id,
          classId: schoolClass.id,
          className: schoolClass.name,
          sections:
            schoolClass.sections.length > 0
              ? schoolClass.sections.map((s) => s.name).join(", ")
              : "No sections",
          subjectId: cs.subject_id,
          subject: cs.name,
          subjectCode: cs.code,
          type: typeLabel(cs.subject_type),
          teacherId: cs.teacher_staff_id,
          teacher: cs.teacher_name ?? "Not assigned",
        }))
      ),
    [classes]
  );

  const filteredMappings = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return mappings;
    return mappings.filter((m) =>
      [m.className, m.sections, m.subject, m.subjectCode, m.teacher, m.type].some((value) =>
        value.toLowerCase().includes(query)
      )
    );
  }, [mappings, search]);

  const totalPages = Math.max(1, Math.ceil(filteredMappings.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleMappings = filteredMappings.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const classesCovered = new Set(mappings.map((m) => m.classId)).size;
  const teachersAssigned = new Set(mappings.filter((m) => m.teacherId).map((m) => m.teacherId)).size;

  // Subjects not yet added to the chosen class (no duplicates)
  const formClass = classes.find((c) => c.id === form.classId);
  const subjectOptions = useMemo(() => {
    if (editing) return allSubjects.filter((s) => s.id === editing.subjectId);
    const taken = new Set((formClass?.subjects ?? []).map((s) => s.subject_id));
    return allSubjects.filter((s) => !taken.has(s.id));
  }, [allSubjects, formClass, editing]);

  const closeForm = () => {
    if (saving) return;
    setShowForm(false);
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
  };

  const openAddForm = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setNotice(null);
    setShowForm(true);
  };

  const openEditForm = (mapping: Mapping) => {
    setEditing(mapping);
    setForm({ classId: mapping.classId, subjectId: mapping.subjectId, teacherId: mapping.teacherId ?? "" });
    setFormError("");
    setNotice(null);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.classId || !form.subjectId || !form.teacherId) {
      setFormError("Please select a class, subject and teacher.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      if (editing) {
        await updateClassSubjectTeacher(editing.id, form.teacherId);
      } else {
        await addClassSubject(form.classId, { subject_id: form.subjectId, teacher_staff_id: form.teacherId });
      }
      await reload();
      setNotice({ kind: "success", text: editing ? "Teacher updated." : "Mapping added." });
      if (!editing) setPage(1);
      setShowForm(false);
      setEditing(null);
      setForm(emptyForm);
    } catch (error) {
      setFormError(errorText(error, "Could not save the mapping."));
    } finally {
      setSaving(false);
    }
  };

  const deleteMapping = async (mapping: Mapping) => {
    if (!window.confirm(`Remove ${mapping.subject} from ${mapping.className}?`)) return;

    setBusyId(mapping.id);
    try {
      await removeClassSubject(mapping.id);
      await reload();
      setNotice({ kind: "success", text: `${mapping.subject} removed from ${mapping.className}.` });
    } catch (error) {
      setNotice({ kind: "error", text: errorText(error, "Could not remove the mapping.") });
    } finally {
      setBusyId(null);
    }
  };

  const columns = [
    {
      key: "className",
      header: "Class",
      render: (m: Mapping) => <span className="font-medium text-slate-800">{m.className}</span>,
    },
    {
      key: "section",
      header: "Sections",
      render: (m: Mapping) => (
        <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{m.sections}</span>
      ),
    },
    {
      key: "subject",
      header: "Subject",
      render: (m: Mapping) => (
        <div>
          <p className="font-medium text-slate-800">{m.subject}</p>
          <p className="mt-0.5 text-xs text-slate-400">{m.subjectCode}</p>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (m: Mapping) => (
        <StatusBadge
          status={m.type}
          className={m.type === "Core" ? "bg-indigo-50 text-indigo-700" : "bg-violet-50 text-violet-700"}
        />
      ),
    },
    {
      key: "teacher",
      header: "Teacher",
      render: (m: Mapping) =>
        m.teacherId ? (
          <span className="text-slate-600">{m.teacher}</span>
        ) : (
          <span className="text-amber-600">Not assigned</span>
        ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (m: Mapping) => (
        <div className="flex items-center justify-end gap-1">
          {busyId === m.id && <DotsLoader size="sm" tone="inherit" />}
          <EditButton title="Change Teacher" onClick={() => openEditForm(m)} />
          <DeleteButton title="Remove Mapping" onClick={() => void deleteMapping(m)} />
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <DotsLoader block size="lg" label="Loading class subjects" />
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageHeader
        title="Class-Subject-Teacher Mapping"
        description={
          academicYear
            ? `Assign subjects and teachers to each class. Academic year: ${academicYear.name}`
            : "Assign subjects and teachers to each class."
        }
        actions={
          <button
            type="button"
            onClick={openAddForm}
            disabled={yearLocked}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-medium text-white transition hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-60"
          >
            <Plus size={18} />
            Add Mapping
          </button>
        }
      />

      {loadError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {!loadError && !academicYear && (
        <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          No current academic year is set. Set one on the Academic Years page first.
        </div>
      )}

      {academicYear?.status === "completed" && (
        <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Academic year {academicYear.name} is completed, so mappings can't be changed.
        </div>
      )}

      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          className={`rounded-lg border px-4 py-3 text-sm ${
            notice.kind === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <SummaryCard
          label="Total Mappings"
          value={mappings.length}
          icon={<BookOpen size={22} />}
          iconBackgroundClassName="bg-indigo-600/10"
          iconClassName="text-indigo-700"
        />
        <SummaryCard
          label="Classes Covered"
          value={classesCovered}
          icon={<GraduationCap size={22} />}
          iconBackgroundClassName="bg-indigo-50"
          iconClassName="text-indigo-600"
        />
        <SummaryCard
          label="Teachers Assigned"
          value={teachersAssigned}
          icon={<Users size={22} />}
          iconBackgroundClassName="bg-emerald-50"
          iconClassName="text-emerald-600"
        />
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">Mapping List</h2>
            <p className="mt-1 text-sm text-slate-500">
              Each teacher teaches the subject in all sections of the class.
            </p>
          </div>
          <div className="w-full sm:w-72">
            <SearchBar
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              placeholder="Search mappings..."
            />
          </div>
        </div>

        <DataTable
          data={visibleMappings}
          columns={columns}
          rowKey={(m: Mapping) => m.id}
          emptyState={
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">No mappings found.</p>
              <p className="mt-1 text-sm text-slate-500">Try another search or add a mapping.</p>
            </div>
          }
        />

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredMappings.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          pageSizes={PAGE_SIZES}
        />
      </section>

      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-800">{editing ? "Change Teacher" : "Add Mapping"}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {editing
                    ? `${editing.subject} in ${editing.className}`
                    : "Assign a subject and its teacher to a class."}
                </p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                aria-label="Close mapping form"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={19} />
              </button>
            </div>

            <form
              className="space-y-5 p-6"
              onSubmit={(event) => {
                event.preventDefault();
                void handleSave();
              }}
            >
              {formError && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {formError}
                </div>
              )}

              <FormSelect
                label="Class"
                value={form.classId}
                placeholder="Select class"
                options={classes
                  .filter((c) => c.status === "active" || c.id === form.classId)
                  .map((c) => ({ label: c.name, value: c.id }))}
                onChange={(value) => setForm((current) => ({ ...current, classId: value, subjectId: "" }))}
                disabled={Boolean(editing)}
              />

              {formClass && (
                <p className="-mt-3 text-xs text-slate-500">
                  Sections:{" "}
                  {formClass.sections.length > 0
                    ? formClass.sections.map((s) => s.name).join(", ")
                    : "none yet"}{" "}
                  (the teacher covers all of them)
                </p>
              )}

              <FormSelect
                label="Subject"
                value={form.subjectId}
                placeholder={
                  form.classId && subjectOptions.length === 0 ? "All subjects already added" : "Select subject"
                }
                options={subjectOptions.map((s) => ({ label: `${s.name} (${s.code})`, value: s.id }))}
                onChange={(value) => setForm((current) => ({ ...current, subjectId: value }))}
                disabled={Boolean(editing) || !form.classId}
              />

              <FormSelect
                label="Teacher"
                value={form.teacherId}
                placeholder={teachers.length === 0 ? "No active teachers" : "Select teacher"}
                options={teachers.map((t) => ({ label: `${t.name} (${t.employee_id})`, value: t.id }))}
                onChange={(value) => setForm((current) => ({ ...current, teacherId: value }))}
              />

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-medium text-white hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-60"
                >
                  {saving && <DotsLoader size="sm" tone="inherit" decorative />}
                  {editing ? "Save Changes" : "Add Mapping"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function FormSelect({
  label,
  value,
  placeholder,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  placeholder: string;
  options: { label: string; value: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-700">
        {label}
        <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>
      </label>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 disabled:bg-slate-100"
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
