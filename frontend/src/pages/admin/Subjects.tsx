// Admin > Subjects: the school's subject master.
// Saved in: subjects. Active subjects appear in Class-Subject-Teacher Mapping.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, BookOpen, Search, X,  ArrowRight } from "lucide-react";
import { EditButton, DeleteButton } from "../../components/common/ActionButtons";
import DotsLoader from "../../components/common/DotsLoader";
import {
  getSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
} from "../../../api/admin/subjectApi";
import type { Subject, SubjectStatus, SubjectType } from "../../../api/admin/subjectApi";
import SummaryCard from "../../components/common/SummaryCard";

interface SubjectForm {
  name: string;
  code: string;
  type: SubjectType;
  description: string;
  status: SubjectStatus;
}

type Notice = { kind: "success" | "error"; text: string } | null;

const emptyForm: SubjectForm = { name: "", code: "", type: "core", description: "", status: "active" };

const TYPE_OPTIONS: { value: SubjectType; label: string }[] = [
  { value: "core", label: "Core" },
  { value: "elective", label: "Elective" },
  { value: "optional", label: "Optional" },
];

const typeStyle: Record<string, string> = {
  core: "bg-indigo-50 text-indigo-700",
  elective: "bg-violet-50 text-violet-700",
  optional: "bg-orange-50 text-orange-700",
};

const inputClass =
  "w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10";

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

const typeLabel = (type: string) => TYPE_OPTIONS.find((t) => t.value === type)?.label ?? type;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

// Where a subject is used further along the flow (from the backend)
function usageParts(subject: Subject) {
  const u = subject.usage;
  if (!u) return [];
  return [
    u.classes > 0 && plural(u.classes, "class"),
    u.timetable > 0 && plural(u.timetable, "timetable period"),
    u.exams > 0 && plural(u.exams, "exam"),
    u.homework > 0 && "homework",
  ].filter((part): part is string => Boolean(part));
}

type StatusFilter = "all" | SubjectStatus;

function RequiredMark() {
  return (
    <span className="ml-0.5 text-red-500" aria-hidden="true">
      *
    </span>
  );
}

function Subjects() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [form, setForm] = useState<SubjectForm>(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const reload = useCallback(async () => {
    setSubjects(await getSubjects());
  }, []);

  useEffect(() => {
    let cancelled = false;
    getSubjects()
      .then((data) => {
        if (!cancelled) setSubjects(data);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(errorText(error, "Could not load subjects."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredSubjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    return subjects.filter((subject) => {
      if (statusFilter !== "all" && subject.status !== statusFilter) return false;
      if (!query) return true;
      return [subject.name, subject.code, typeLabel(subject.subject_type), subject.status].some((value) =>
        value.toLowerCase().includes(query)
      );
    });
  }, [subjects, search, statusFilter]);

  const totalSubjects = subjects.length;
  const coreSubjects = subjects.filter((s) => s.subject_type === "core").length;
  const electiveSubjects = subjects.filter((s) => s.subject_type !== "core").length;
  // Active subjects not yet given to any class: the next step of the flow
  const unmappedActive = subjects.filter((s) => s.status === "active" && s.usage?.classes === 0).length;
  const editingSubject = subjects.find((s) => s.id === editingSubjectId) ?? null;

  const openAddForm = () => {
    setEditingSubjectId(null);
    setForm(emptyForm);
    setFormError("");
    setNotice(null);
    setShowForm(true);
  };

  const handleEditSubject = (subject: Subject) => {
    setEditingSubjectId(subject.id);
    setForm({
      name: subject.name,
      code: subject.code,
      type: subject.subject_type,
      description: subject.description ?? "",
      status: subject.status,
    });
    setFormError("");
    setNotice(null);
    setShowForm(true);
  };

  const handleCloseForm = () => {
    if (saving) return;
    setShowForm(false);
    setEditingSubjectId(null);
    setForm(emptyForm);
    setFormError("");
  };

  const handleSaveSubject = async () => {
    const name = form.name.trim();
    const code = form.code.trim().toUpperCase();

    if (!name || !code) {
      setFormError("Please enter the subject name and code.");
      return;
    }
    if (
      subjects.some((s) => s.code.toUpperCase() === code && s.id !== editingSubjectId)
    ) {
      setFormError(`Subject code ${code} is already used.`);
      return;
    }

    const payload = {
      name,
      code,
      subject_type: form.type,
      description: form.description.trim() || null,
      status: form.status,
    };

    setSaving(true);
    setFormError("");
    try {
      if (editingSubjectId) {
        await updateSubject(editingSubjectId, payload);
      } else {
        await createSubject(payload);
      }
      await reload();
      setNotice({ kind: "success", text: editingSubjectId ? "Subject updated." : "Subject added." });
      setShowForm(false);
      setEditingSubjectId(null);
      setForm(emptyForm);
    } catch (error) {
      setFormError(errorText(error, "Could not save the subject."));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSubject = async (subject: Subject) => {
    if (!window.confirm(`Delete subject "${subject.name}"?`)) return;

    setBusyId(subject.id);
    try {
      await deleteSubject(subject.id);
      await reload();
      setNotice({ kind: "success", text: `Subject "${subject.name}" deleted.` });
    } catch (error) {
      setNotice({ kind: "error", text: errorText(error, "Could not delete the subject.") });
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <DotsLoader block size="lg" label="Loading subjects" />
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">Subjects</h1>
          <p className="mt-1 text-sm text-slate-500">Manage the school's subject master.</p>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          className="flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-medium text-white transition hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30"
        >
          <Plus size={18} />
          Add Subject
        </button>
      </div>

      {loadError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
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

      {/* Summary */}
      <div className="mb-6 grid grid-cols-1 gap-5 sm:grid-cols-3">
        <SummaryTile label="Total Subjects" value={totalSubjects} iconClass="bg-indigo-600/10 text-indigo-700" />
        <SummaryTile label="Core Subjects" value={coreSubjects} iconClass="bg-emerald-50 text-emerald-600" />
        <SummaryTile
          label="Elective / Optional Subjects"
          value={electiveSubjects}
          iconClass="bg-orange-50 text-orange-600"
        />
      </div>

      {/* Next step of the flow: give subjects to classes */}
      {unmappedActive > 0 && (
        <div className="flex flex-col gap-3 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800 sm:flex-row sm:items-center sm:justify-between">
          <span>
            {plural(unmappedActive, "active subject")} {unmappedActive === 1 ? "is" : "are"} not assigned to any
            class yet. Assign them to classes and teachers to use them in the timetable and exams.
          </span>
          <Link
            to="/admin/class-subject-teacher"
            className="inline-flex shrink-0 items-center gap-1.5 font-medium text-indigo-700 hover:underline"
          >
            Class-Subject-Teacher
            <ArrowRight size={16} />
          </Link>
        </div>
      )}

      {/* Subject List */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">Subject Master</h2>
            <p className="mt-1 text-sm text-slate-500">All subjects configured for the school.</p>
          </div>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <div className="relative w-full sm:w-72">
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search subjects..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search subjects"
                className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-4 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              aria-label="Filter by status"
              className={`${inputClass} bg-white sm:w-40`}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left">
            <thead className="bg-gray-50">
              <tr>
                {["Subject", "Code", "Type", "Description", "Used In", "Status"].map((heading) => (
                  <th
                    key={heading}
                    className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    {heading}
                  </th>
                ))}
                <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {filteredSubjects.map((subject) => (
                <tr key={subject.id} className="hover:bg-slate-50">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600/10 text-indigo-700">
                        <BookOpen size={17} />
                      </div>
                      <span className="text-sm font-medium capitalize text-slate-800">{subject.name}</span>
                    </div>
                  </td>

                  <td className="px-5 py-4 text-sm font-medium text-slate-600">{subject.code}</td>

                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        typeStyle[subject.subject_type] ?? "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {typeLabel(subject.subject_type)}
                    </span>
                  </td>

                  <td className="max-w-xs px-5 py-4 text-sm text-slate-500">{subject.description || "—"}</td>

                  <td className="px-5 py-4 text-sm">
                    {usageParts(subject).length > 0 ? (
                      <span className="text-slate-600">{usageParts(subject).join(", ")}</span>
                    ) : (
                      <span className="text-slate-400">Not assigned</span>
                    )}
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                        subject.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {subject.status}
                    </span>
                  </td>

                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      {busyId === subject.id && <DotsLoader size="sm" tone="inherit" />}
                      <EditButton title="Edit Subject" onClick={() => handleEditSubject(subject)} />
                      <DeleteButton
                        title={
                          usageParts(subject).length > 0
                            ? `In use (${usageParts(subject).join(", ")}). Mark it Inactive instead.`
                            : "Delete Subject"
                        }
                        disabled={usageParts(subject).length > 0 || busyId === subject.id}
                        onClick={() => void handleDeleteSubject(subject)}
                      />
                    </div>
                  </td>
                </tr>
              ))}

              {filteredSubjects.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                    {subjects.length === 0 ? "No subjects yet. Add your first subject." : "No subjects found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Subject Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-800">
                  {editingSubjectId ? "Edit Subject" : "Add Subject"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {editingSubjectId ? "Update the subject details." : "Add a new subject to the subject master."}
                </p>
              </div>

              <button
                type="button"
                onClick={handleCloseForm}
                aria-label="Close subject form"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={19} />
              </button>
            </div>

            <form
              className="space-y-5 p-6"
              onSubmit={(event) => {
                event.preventDefault();
                void handleSaveSubject();
              }}
            >
              {formError && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="subject-name" className="mb-2 block text-sm font-medium text-slate-700">
                  Subject Name
                  <RequiredMark />
                </label>
                <input
                  id="subject-name"
                  type="text"
                  maxLength={120}
                  placeholder="Example: Mathematics"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="subject-code" className="mb-2 block text-sm font-medium text-slate-700">
                  Subject Code
                  <RequiredMark />
                </label>
                <input
                  id="subject-code"
                  type="text"
                  maxLength={40}
                  placeholder="Example: MATH"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  className={`${inputClass} uppercase`}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="subject-type" className="mb-2 block text-sm font-medium text-slate-700">
                    Subject Type
                    <RequiredMark />
                  </label>
                  <select
                    id="subject-type"
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as SubjectType })}
                    className={`${inputClass} bg-white`}
                  >
                    {TYPE_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="subject-status" className="mb-2 block text-sm font-medium text-slate-700">
                    Status
                    <RequiredMark />
                  </label>
                  <select
                    id="subject-status"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as SubjectStatus })}
                    className={`${inputClass} bg-white`}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {form.status === "inactive" && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Inactive subjects can't be assigned to new classes.
                  {editingSubject && usageParts(editingSubject).length > 0 &&
                    ` Its existing records (${usageParts(editingSubject).join(", ")}) are kept.`}
                </p>
              )}

              <div>
                <label htmlFor="subject-description" className="mb-2 block text-sm font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  id="subject-description"
                  rows={3}
                  maxLength={2000}
                  placeholder="Enter subject description..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className={`${inputClass} resize-none`}
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={handleCloseForm}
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
                  {editingSubjectId ? "Update Subject" : "Add Subject"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// Same card as the rest of the admin pages (colourful on admin pages)
function SummaryTile({ label, value, iconClass }: { label: string; value: number; iconClass: string }) {
  return <SummaryCard label={label} value={value} icon={<BookOpen size={20} />} iconClassName={iconClass} iconBackgroundClassName="" />;
}

export default Subjects;
