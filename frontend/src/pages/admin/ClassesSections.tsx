// Admin > Manage Classes
// Classes, their sections (capacity + class teacher) and the subjects taught in
// each class with their teacher. Everything is loaded from and saved to the
// backend (/api/admin/class-management); nothing is hardcoded here.

import DotsLoader from "../../components/common/DotsLoader";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { BookOpen, GraduationCap, Layers, Plus, Users, X } from "lucide-react";

import PageHeader from "../../components/common/PageHeader";
import SummaryCard from "../../components/common/SummaryCard";
import { DeleteButton, EditButton } from "../../components/common/ActionButtons";

import {
  addClassSubject,
  createClass,
  createSection,
  deleteClass,
  deleteSection,
  getClassOverview,
  removeClassSubject,
  updateClass,
  updateClassSubjectTeacher,
  updateSection,
} from "../../../api/admin/classApi";
import type {
  ClassOverview,
  ClassSection,
  RecordStatus,
  SchoolClass,
} from "../../../api/admin/classApi";
import { addTeacherOption } from "../../../api/admin/teacherApi";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 disabled:bg-slate-100";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-medium text-white transition hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-60";

const secondaryButton =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60";

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong";
}

function StatusPill({ status }: { status: RecordStatus }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
        status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
      }`}
    >
      {status === "active" ? "Active" : "Inactive"}
    </span>
  );
}

// ---------------------------------------------------------------------
// Modal shell
// ---------------------------------------------------------------------

function Modal({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
          >
            <X size={19} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-slate-700">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function FormFooter({
  saving,
  submitLabel,
  onCancel,
}: {
  saving: boolean;
  submitLabel: string;
  onCancel: () => void;
}) {
  return (
    <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
      <button type="button" onClick={onCancel} className={secondaryButton}>
        Cancel
      </button>
      <button type="submit" disabled={saving} className={primaryButton}>
        {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : submitLabel}
      </button>
    </div>
  );
}

function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
      {message}
    </p>
  );
}

// Teacher dropdown. A teacher can be class teacher of one section only, so
// teachers already used elsewhere are shown but disabled.
function TeacherSelect({
  label,
  value,
  onChange,
  teachers,
  busyTeachers,
  emptyLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  teachers: ClassOverview["teachers"];
  label?: string;
  busyTeachers?: Map<string, string>;
  emptyLabel: string;
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass + " min-w-0"}>
      <option value="">{emptyLabel}</option>
      {teachers.map((t) => {
        const busyWith = busyTeachers?.get(t.id);
        return (
          <option key={t.id} value={t.id} disabled={Boolean(busyWith)}>
            {t.name} ({t.employee_id}){busyWith ? ` - class teacher of ${busyWith}` : ""}
          </option>
        );
      })}
    </select>
  );
}

// ---------------------------------------------------------------------
// Class form (add / rename / status)
// ---------------------------------------------------------------------

function ClassForm({
  editing,
  onClose,
  onSaved,
}: {
  editing: SchoolClass | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(editing?.name ?? "");
  const [status, setStatus] = useState<RecordStatus>(editing?.status ?? "active");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Class name is required");
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (editing) {
        await updateClass(editing.id, { name: name.trim(), status });
        onSaved(`${name.trim()} updated`);
      } else {
        await createClass(name.trim());
        onSaved(`${name.trim()} added`);
      }
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      title={editing ? "Edit Class" : "Add Class"}
      subtitle="Classes are listed in number order (Class 1, Class 2 ...)."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-6">
        <FormError message={error} />
        <Field label="Class name *">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
            placeholder="e.g. Class 5"
            maxLength={80}
            autoFocus
          />
        </Field>
        {editing && (
          <Field label="Status" hint="A class with active students cannot be made inactive.">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as RecordStatus)}
              className={inputClass}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </Field>
        )}
        <FormFooter saving={saving} submitLabel={editing ? "Save Changes" : "Add Class"} onCancel={onClose} />
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------
// Section form
// ---------------------------------------------------------------------

function SectionForm({
  schoolClass,
  editing,
  overview,
  busyTeachers,
  onClose,
  onSaved,
}: {
  schoolClass: SchoolClass;
  editing: ClassSection | null;
  overview: ClassOverview;
  busyTeachers: Map<string, string>;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(editing?.name ?? "");
  const [capacity, setCapacity] = useState(editing?.capacity != null ? String(editing.capacity) : "");
  const [teacherId, setTeacherId] = useState(editing?.class_teacher_staff_id ?? "");
  const [status, setStatus] = useState<RecordStatus>(editing?.status ?? "active");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // This section's own teacher must stay selectable
  const available = useMemo(() => {
    const map = new Map(busyTeachers);
    if (editing?.class_teacher_staff_id) map.delete(editing.class_teacher_staff_id);
    return map;
  }, [busyTeachers, editing]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Section name is required");
      return;
    }
    const cap = capacity === "" ? null : Number(capacity);
    if (cap !== null && (!Number.isInteger(cap) || cap < 1 || cap > 500)) {
      setError("Capacity must be a whole number between 1 and 500");
      return;
    }
    if (status === "inactive" && teacherId) {
      setError("Remove the class teacher before making the section inactive");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const data = { name: trimmed, capacity: cap, class_teacher_staff_id: teacherId || null };
      if (editing) {
        await updateSection(editing.id, { ...data, status });
        onSaved(`Section ${trimmed} updated`);
      } else {
        await createSection(schoolClass.id, data);
        onSaved(`Section ${trimmed} added to ${schoolClass.name}`);
      }
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      title={editing ? `Edit Section ${editing.name}` : "Add Section"}
      subtitle={schoolClass.name}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-6">
        <FormError message={error} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Section name *">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
              placeholder="e.g. A"
              maxLength={40}
              autoFocus
            />
          </Field>
          <Field label="Capacity" hint="Leave empty for no limit.">
            <input
              value={capacity}
              onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ""))}
              className={inputClass}
              inputMode="numeric"
              placeholder="e.g. 40"
              maxLength={3}
            />
          </Field>
        </div>
        <Field
          label="Class teacher"
          hint={
            overview.teachers.length === 0
              ? "No active teachers yet. Add teachers from Add Teacher first."
              : "A teacher can be class teacher of one section only."
          }
        >
          <TeacherSelect
            value={teacherId}
            onChange={setTeacherId}
            teachers={overview.teachers}
            busyTeachers={available}
            emptyLabel="No class teacher"
          />
        </Field>
        {editing && (
          <Field label="Status" hint="A section with active students cannot be made inactive.">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as RecordStatus)}
              className={inputClass}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </Field>
        )}
        <FormFooter saving={saving} submitLabel={editing ? "Save Changes" : "Add Section"} onCancel={onClose} />
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------
// Subject form (add a subject to a class)
// ---------------------------------------------------------------------

function SubjectForm({
  schoolClass,
  overview,
  onClose,
  onSaved,
}: {
  schoolClass: SchoolClass;
  overview: ClassOverview;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [subjects, setSubjects] = useState(overview.subjects);
  const [subjectId, setSubjectId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [newSubject, setNewSubject] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const taken = new Set(schoolClass.subjects.map((s) => s.subject_id));
  const choices = subjects.filter((s) => !taken.has(s.id));

  async function handleAddSubject() {
    const name = (newSubject ?? "").trim();
    if (!name) return;
    setSaving(true);
    setError("");
    try {
      const created = await addTeacherOption("subject", name);
      setSubjects((current) =>
        current.some((s) => s.id === created.id)
          ? current
          : [...current, { id: created.id, name: created.name, code: created.code ?? "" }].sort((a, b) =>
              a.name.localeCompare(b.name)
            )
      );
      setSubjectId(created.id);
      setNewSubject(null);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!subjectId) {
      setError("Select a subject");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await addClassSubject(schoolClass.id, {
        subject_id: subjectId,
        teacher_staff_id: teacherId || null,
      });
      const subjectName = subjects.find((s) => s.id === subjectId)?.name ?? "Subject";
      onSaved(`${subjectName} added to ${schoolClass.name}`);
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Add Subject"
      subtitle={`${schoolClass.name} - ${overview.current_academic_year?.name ?? ""}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-6">
        <FormError message={error} />
        <Field label="Subject *">
          {newSubject === null ? (
            <select
              value={subjectId}
              onChange={(e) => {
                if (e.target.value === "__new__") setNewSubject("");
                else setSubjectId(e.target.value);
              }}
              className={inputClass}
            >
              <option value="">
                {choices.length === 0 ? "No subjects left - add a new one" : "Select subject"}
              </option>
              {choices.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
              <option value="__new__">+ Add new subject...</option>
            </select>
          ) : (
            <div className="flex gap-2">
              <input
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleAddSubject();
                  }
                }}
                className={inputClass}
                placeholder="e.g. Mathematics"
                maxLength={120}
                autoFocus
              />
              <button
                type="button"
                onClick={() => void handleAddSubject()}
                disabled={saving || !newSubject.trim()}
                className={primaryButton}
              >
                Save
              </button>
              <button type="button" onClick={() => setNewSubject(null)} className={secondaryButton}>
                Cancel
              </button>
            </div>
          )}
        </Field>
        <Field
          label="Subject teacher"
          hint={overview.teachers.length === 0 ? "No active teachers yet. You can assign one later." : undefined}
        >
          <TeacherSelect
            value={teacherId}
            onChange={setTeacherId}
            teachers={overview.teachers}
            emptyLabel="Assign later"
          />
        </Field>
        <FormFooter saving={saving} submitLabel="Add Subject" onCancel={onClose} />
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------
// One class card
// ---------------------------------------------------------------------

const addButton = "inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50";
const emptyState = "rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-sm text-slate-500";

function ClassCard({
  schoolClass,
  overview,
  busy,
  onEditClass,
  onDeleteClass,
  onAddSection,
  onEditSection,
  onDeleteSection,
  onAddSubject,
  onChangeSubjectTeacher,
  onRemoveSubject,
}: {
  schoolClass: SchoolClass;
  overview: ClassOverview;
  busy: boolean;
  onEditClass: () => void;
  onDeleteClass: () => void;
  onAddSection: () => void;
  onEditSection: (section: ClassSection) => void;
  onDeleteSection: (section: ClassSection) => void;
  onAddSubject: () => void;
  onChangeSubjectTeacher: (classSubjectId: string, teacherId: string | null) => void;
  onRemoveSubject: (classSubjectId: string, name: string) => void;
}) {
  const active = schoolClass.status === "active";

  return (
    <section className="@container overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-indigo-50/50 px-4 py-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white">
            <GraduationCap size={23} aria-hidden />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="break-words text-lg font-bold text-slate-900">
                {/^[0-9]+$/.test(schoolClass.name) ? "Class " : ""}{schoolClass.name}
              </h2>
              <StatusPill status={schoolClass.status} />
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              {schoolClass.sections.length} {schoolClass.sections.length === 1 ? "section" : "sections"} &middot;{" "}
              {schoolClass.student_count} {schoolClass.student_count === 1 ? "student" : "students"} &middot;{" "}
              {schoolClass.subjects.length} {schoolClass.subjects.length === 1 ? "subject" : "subjects"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <EditButton title="Edit class" onClick={busy ? undefined : onEditClass} />
          <DeleteButton title="Delete class" onClick={busy ? undefined : onDeleteClass} />
        </div>
      </header>

      <div className="space-y-5 p-4 sm:p-5">
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Layers size={17} className="text-indigo-600" aria-hidden /> Sections
            </h3>
            <button type="button" onClick={onAddSection} disabled={!active || busy} className={addButton}>
              <Plus size={15} /> Add section
            </button>
          </div>
          {schoolClass.sections.length === 0 ? (
            <p className={emptyState}>No sections added yet.</p>
          ) : (
            <ul className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200">
              {schoolClass.sections.map((section) => {
                const full = section.capacity != null && section.student_count >= section.capacity;
                return (
                  <li key={section.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-3 py-3 @min-[660px]:grid-cols-[1.5fr_1fr_2fr_auto] @min-[660px]:px-4">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="break-all text-sm font-bold text-slate-900">Section {section.name}</span>
                      <StatusPill status={section.status} />
                    </div>
                    <div className="text-sm tabular-nums">
                      <p className="text-xs text-slate-500">Students</p>
                      <span className={full ? "font-semibold text-red-700" : "font-medium text-slate-800"}>
                        {section.student_count}{section.capacity != null ? ` / ${section.capacity}` : ""}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">Class teacher</p>
                      <p className="break-words text-sm font-medium text-slate-800">
                        {section.class_teacher_name ?? <span className="font-normal text-slate-500">Not assigned</span>}
                      </p>
                    </div>
                    <div className="col-start-2 row-start-1 flex justify-end gap-2 @min-[660px]:col-start-4">
                      <EditButton title="Edit section" onClick={busy ? undefined : () => onEditSection(section)} />
                      <DeleteButton title="Delete section" onClick={busy ? undefined : () => onDeleteSection(section)} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
              <BookOpen size={17} className="text-indigo-600" aria-hidden /> Subjects & teachers
              {overview.current_academic_year && (
                <span className="rounded-md bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700">
                  {overview.current_academic_year.name}
                </span>
              )}
            </h3>
            <button type="button" onClick={onAddSubject} className={addButton}
              disabled={!active || busy || !overview.current_academic_year}
              title={overview.current_academic_year ? undefined : "Set up the current academic year first"}>
              <Plus size={15} /> Add subject
            </button>
          </div>
          {schoolClass.subjects.length === 0 ? (
            <p className={emptyState}>No subjects added yet.</p>
          ) : (
            <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-3">
              {schoolClass.subjects.map((subject) => (
                <li key={subject.id} className="flex min-w-0 flex-col justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="break-all text-sm font-semibold text-slate-900">{subject.name}</span>
                    {subject.code && <span className="break-all rounded bg-slate-200/75 px-1.5 py-0.5 text-[11px] font-medium tracking-wide text-slate-600">{subject.code}</span>}
                  </div>
                  <div className="flex min-w-0 items-center gap-2">
                    <TeacherSelect
                      label={`Teacher for ${subject.name}, class ${schoolClass.name}`}
                      value={subject.teacher_staff_id ?? ""}
                      onChange={(value) => onChangeSubjectTeacher(subject.id, value || null)}
                      teachers={overview.teachers}
                      emptyLabel="No teacher"
                    />
                    <DeleteButton
                      title={`Remove ${subject.name}`}
                      onClick={busy ? undefined : () => onRemoveSubject(subject.id, subject.name)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------

type Dialog =
  | { kind: "class"; editing: SchoolClass | null }
  | { kind: "section"; schoolClass: SchoolClass; editing: ClassSection | null }
  | { kind: "subject"; schoolClass: SchoolClass }
  | null;

export default function ClassesSections() {
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<{ key: number; data: ClassOverview | null; error: string }>({
    key: -1,
    data: null,
    error: "",
  });
  const [dialog, setDialog] = useState<Dialog>(null);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getClassOverview()
      .then((data) => {
        if (!cancelled) setLoaded({ key: reloadKey, data, error: "" });
      })
      .catch((err) => {
        if (!cancelled) setLoaded((prev) => ({ key: reloadKey, data: prev.data, error: errorText(err) }));
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const overview = loaded.data;
  const reload = () => setReloadKey((k) => k + 1);

  // teacher id -> "Class 5 - A" for teachers who already are a class teacher
  const busyTeachers = useMemo(() => {
    const map = new Map<string, string>();
    overview?.classes.forEach((c) =>
      c.sections.forEach((s) => {
        if (s.class_teacher_staff_id) map.set(s.class_teacher_staff_id, `${c.name} - ${s.name}`);
      })
    );
    return map;
  }, [overview]);

  const visibleClasses = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!overview) return [];
    if (!query) return overview.classes;
    return overview.classes.filter((c) =>
      [
        c.name,
        ...c.sections.map((s) => `${s.name} ${s.class_teacher_name ?? ""}`),
        ...c.subjects.map((s) => `${s.name} ${s.code} ${s.teacher_name ?? ""}`),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [overview, search]);

  const totals = useMemo(() => {
    const classes = overview?.classes ?? [];
    return {
      classes: classes.length,
      sections: classes.reduce((sum, c) => sum + c.sections.length, 0),
      students: classes.reduce((sum, c) => sum + c.student_count, 0),
      subjects: classes.reduce((sum, c) => sum + c.subjects.length, 0),
    };
  }, [overview]);

  function handleSaved(message: string) {
    setDialog(null);
    setNotice({ type: "success", text: message });
    reload();
  }

  // Runs a quick action (delete / change teacher) and reloads
  async function runAction(action: () => Promise<void>, success: string) {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      setNotice({ type: "success", text: success });
      reload();
    } catch (err) {
      setNotice({ type: "error", text: errorText(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageHeader
        title="Manage Classes"
        description={
          overview?.current_academic_year
            ? `Classes, sections, class teachers and subjects for ${overview.current_academic_year.name}.`
            : "Classes, sections, class teachers and subjects."
        }
        actions={
          <button type="button" onClick={() => setDialog({ kind: "class", editing: null })} className={primaryButton}>
            <Plus size={18} />
            Add Class
          </button>
        }
      />

      {overview && loaded.key !== reloadKey && <DotsLoader size="sm" label="Updating classes" />}

      {overview && !overview.current_academic_year && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          No current academic year is set. Classes and sections can be added, but subjects need an academic
          year. Add one from Admin &gt; Students (Add Student form) or Academic Years.
        </p>
      )}

      {notice && (
        <div
          role={notice.type === "error" ? "alert" : "status"}
          className={`flex items-start justify-between gap-3 rounded-lg p-3 text-sm ${
            notice.type === "error" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss" className="opacity-70 hover:opacity-100">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <SummaryCard
          label="Classes"
          value={totals.classes}
          icon={<GraduationCap size={22} />}
          iconBackgroundClassName="bg-indigo-600/10"
          iconClassName="text-indigo-700"
        />
        <SummaryCard label="Sections" value={totals.sections} icon={<Layers size={22} />} />
        <SummaryCard
          label="Students"
          value={totals.students}
          icon={<Users size={22} />}
          iconBackgroundClassName="bg-emerald-50"
          iconClassName="text-emerald-600"
        />
        <SummaryCard
          label="Class subjects"
          value={totals.subjects}
          icon={<BookOpen size={22} />}
          iconBackgroundClassName="bg-violet-50"
          iconClassName="text-violet-600"
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search class, section, subject or teacher..."
          aria-label="Search classes"
          className={`${inputClass} sm:max-w-sm`}
        />
      </div>

      {loaded.error && !overview && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
          <p>{loaded.error}</p>
          <button type="button" onClick={reload} className={`${secondaryButton} mt-3`}>
            Try again
          </button>
        </div>
      )}

      {!overview && !loaded.error && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <DotsLoader block size="lg" label="Loading classes" />
        </div>
      )}

      {overview && visibleClasses.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            {overview.classes.length === 0 ? "No classes yet." : "No classes match your search."}
          </p>
          {overview.classes.length === 0 && (
            <p className="mt-1 text-sm text-slate-500">Click "Add Class" to create your first class.</p>
          )}
        </div>
      )}

      {overview && (
        <div className="space-y-5">
          {visibleClasses.map((schoolClass) => (
            <ClassCard
              key={schoolClass.id}
              schoolClass={schoolClass}
              overview={overview}
              busy={busy}
              onEditClass={() => setDialog({ kind: "class", editing: schoolClass })}
              onDeleteClass={() => {
                if (!window.confirm(`Delete ${schoolClass.name} with all its sections and subjects?`)) return;
                void runAction(() => deleteClass(schoolClass.id), `${schoolClass.name} deleted`);
              }}
              onAddSection={() => setDialog({ kind: "section", schoolClass, editing: null })}
              onEditSection={(section) => setDialog({ kind: "section", schoolClass, editing: section })}
              onDeleteSection={(section) => {
                if (!window.confirm(`Delete section ${schoolClass.name} - ${section.name}?`)) return;
                void runAction(() => deleteSection(section.id), `Section ${section.name} deleted`);
              }}
              onAddSubject={() => setDialog({ kind: "subject", schoolClass })}
              onChangeSubjectTeacher={(id, teacherId) =>
                void runAction(
                  () => updateClassSubjectTeacher(id, teacherId),
                  teacherId ? "Subject teacher saved" : "Subject teacher removed"
                )
              }
              onRemoveSubject={(id, name) => {
                if (!window.confirm(`Remove ${name} from ${schoolClass.name}?`)) return;
                void runAction(() => removeClassSubject(id), `${name} removed from ${schoolClass.name}`);
              }}
            />
          ))}
        </div>
      )}

      {dialog?.kind === "class" && (
        <ClassForm editing={dialog.editing} onClose={() => setDialog(null)} onSaved={handleSaved} />
      )}
      {dialog?.kind === "section" && overview && (
        <SectionForm
          schoolClass={dialog.schoolClass}
          editing={dialog.editing}
          overview={overview}
          busyTeachers={busyTeachers}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === "subject" && overview && (
        <SubjectForm
          schoolClass={dialog.schoolClass}
          overview={overview}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
