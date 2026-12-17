// src/pages/admin/Students.tsx
// Admin > Students: list, add, edit, view profile.
//
// Data is saved in the backend (/api/admin/student-records):
//   students                              -> student record
//   student_enrollments                   -> class + section + roll no. (current academic year)
//   parents_guardians + student_guardians -> father / mother
//   users + user_roles                    -> student login, created with the student:
//                                            username = first name (ritik, ritik2...),
//                                            password = admission no.
// The form can also create the academic year, classes and sections it needs
// (academic_years, classes, sections tables), so they appear everywhere else too.

import DotsLoader from "../../components/common/DotsLoader";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import DataTable from "../../components/common/DataTable";
import FilterSelect from "../../components/common/FilterSelect";
import PageHeader from "../../components/common/PageHeader";
import Pagination from "../../components/common/Pagination";
import SearchBar from "../../components/common/SearchBar";
import StatusBadge from "../../components/common/StatusBadge";
import SummaryCard from "../../components/common/SummaryCard";
import ActionButtons from "../../components/common/ActionButtons";
import {
  addAcademicYear,
  addClass,
  addSection,
  createStudentRecord,
  getAllStudentRecords,
  getStudentFormOptions,
  getStudentRecord,
  getStudentRecords,
  issueStudentLogin,
  updateStudentRecord,
} from "../../../api/admin/studentApi";
import type {
  Option,
  ParentInput,
  StudentFormOptions,
  StudentCredentials,
  StudentGender,
  StudentListResult,
  StudentRecord,
  StudentRecordDetail,
  StudentRecordInput,
  StudentRecordStatus,
} from "../../../api/admin/studentApi";
import {
  Plus,
  Users,
  UserCheck,
  UserPlus,
  Pencil,
  X,
  UserRound,
  GraduationCap,
  CalendarDays,
  BookOpen,
  IndianRupee,
  ClipboardCheck,
  FileText,
  Download,
  Printer,
  Save,
  Filter,
  Loader2,
  Copy,
  KeyRound,
} from "lucide-react";

type Tab = "Overview" | "Academics" | "Attendance" | "Fees" | "Documents";

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-3 py-2 text-sm font-medium text-white disabled:opacity-60";
const lightButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60";

const tabs: Tab[] = ["Overview", "Academics", "Attendance", "Fees", "Documents"];

// =====================================================================
// Helpers
// =====================================================================
function fullName(s: { first_name: string; last_name: string }) {
  return `${s.first_name} ${s.last_name}`.trim();
}

function initials(s: { first_name: string; last_name: string }) {
  return fullName(s).split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();
}

function classLabel(s: StudentRecord) {
  if (!s.enrollment) return "Not enrolled";
  return `${s.enrollment.class_name} - ${s.enrollment.section_name ?? "-"}`;
}

const label = <T extends string>(list: Option<T>[] | undefined, value: T | null | undefined) =>
  list?.find((o) => o.value === value)?.label ?? value ?? "";

function formatDate(iso: string | null) {
  if (!iso) return "";
  return new Date(iso + "T00:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function rupees(value: number) {
  return `₹${value.toLocaleString("en-IN")}`;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function Detail({ label: itemLabel, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-slate-500">{itemLabel}</p>
      <p className="mt-1 break-words text-sm font-medium text-slate-900">
        {value === undefined || value === null || value === "" ? "Not provided" : value}
      </p>
    </div>
  );
}

function SectionCard({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-5 flex items-center gap-2">
        <span className="text-indigo-600">{icon}</span>
        <h3 className="font-semibold text-slate-900">{title}</h3>
      </div>
      {children}
    </section>
  );
}

// =====================================================================
// Academic year setup (shown when the school has no current year)
// =====================================================================
function AcademicYearSetup({ onCreated }: { onCreated: () => void }) {
  // Indian session default: 1 April to 31 March
  const now = new Date();
  const startYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  const [name, setName] = useState(`${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`);
  const [start, setStart] = useState(`${startYear}-04-01`);
  const [end, setEnd] = useState(`${startYear + 1}-03-31`);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setSaving(true);
    setError("");
    try {
      await addAcademicYear(name.trim(), start, end);
      onCreated();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm font-semibold text-amber-900">Set up the current academic year first</p>
      <p className="mt-1 text-xs text-amber-800">
        Students are enrolled in a class for an academic year. This school has none yet.
      </p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
        <label className="text-sm font-medium text-slate-700">Name
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </label>
        <label className="text-sm font-medium text-slate-700">Start date
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={inputClass} />
        </label>
        <label className="text-sm font-medium text-slate-700">End date
          <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
        </label>
        <div className="flex items-end">
          <button type="button" onClick={save} disabled={saving || !name.trim()} className={`${buttonClass} w-full`}>
            {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : "Create academic year"}
          </button>
        </div>
      </div>
      {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

// =====================================================================
// "+ Add" input under a dropdown (class / section)
// =====================================================================
function InlineAdd({
  placeholder,
  withCapacity,
  onSave,
  onCancel,
}: {
  placeholder: string;
  withCapacity?: boolean;
  onSave: (name: string, capacity: number | null) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Enter adds (never submits the whole student form), Escape closes
  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      void save();
    }
    if (e.key === "Escape") onCancel();
  }

  async function save() {
    if (!name.trim()) {
      setError("Enter a name");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave(name.trim(), capacity ? Number(capacity) : null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-2">
      <div className="flex gap-2">
        <input
          autoFocus
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
        />
        {withCapacity && (
          <input
            type="number"
            min={1}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Seats"
            className="w-20 rounded-lg border border-slate-300 px-2 py-2 text-sm outline-none focus:border-indigo-500"
          />
        )}
        <button type="button" onClick={save} disabled={saving} className={buttonClass}>
          {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : "Add"}
        </button>
        <button type="button" onClick={onCancel} disabled={saving} className={lightButtonClass}>
          <X size={14} />
        </button>
      </div>
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

// =====================================================================
// Add / Edit form
// =====================================================================
type ParentForm = { name: string; phone: string; occupation: string };

type FormState = {
  firstName: string;
  lastName: string;
  admissionNo: string;
  gender: StudentGender;
  dateOfBirth: string;
  bloodGroup: string;
  admissionDate: string;
  status: "active" | "inactive";
  classId: string;
  sectionId: string;
  rollNo: string;
  phone: string;
  email: string;
  address: string;
  father: ParentForm;
  mother: ParentForm;
  guardianEmail: string;
  previousResult: string;
  previousPercentage: string;
};

const emptyParent: ParentForm = { name: "", phone: "", occupation: "" };

function formFromStudent(s: StudentRecord | null): FormState {
  return {
    firstName: s?.first_name ?? "",
    lastName: s?.last_name ?? "",
    admissionNo: s?.admission_no ?? "",
    gender: s?.gender ?? "male",
    dateOfBirth: s?.date_of_birth ?? "",
    bloodGroup: s?.blood_group ?? "",
    admissionDate: s?.admission_date ?? (s ? "" : todayIso()),
    status: s?.status === "inactive" ? "inactive" : "active",
    classId: s?.enrollment?.class_id ?? "",
    sectionId: s?.enrollment?.section_id ?? "",
    rollNo: s?.enrollment?.roll_no ?? "",
    phone: s?.phone ?? "",
    email: s?.email ?? "",
    address: s?.address ?? "",
    father: s?.father ? { name: s.father.name, phone: s.father.phone, occupation: s.father.occupation ?? "" } : { ...emptyParent },
    mother: s?.mother ? { name: s.mother.name, phone: s.mother.phone, occupation: s.mother.occupation ?? "" } : { ...emptyParent },
    guardianEmail: s?.guardian_email ?? "",
    previousResult: s?.previous_result ?? "",
    previousPercentage: s?.previous_percentage != null ? String(s.previous_percentage) : "",
  };
}

const orNull = (v: string | null | undefined) => {
  const text = (v ?? "").trim();
  return text === "" ? null : text;
};

const parentStarted = (p: ParentForm) =>
  Boolean(p.name.trim() || p.phone.trim() || p.occupation.trim());

function parentInput(p: ParentForm): ParentInput | null {
  if (!p.name.trim() && !p.phone.trim()) return null;
  return { name: p.name.trim(), phone: orNull(p.phone), occupation: orNull(p.occupation) };
}

function toInput(f: FormState): StudentRecordInput {
  return {
    first_name: f.firstName.trim(),
    last_name: orNull(f.lastName),
    admission_no: orNull(f.admissionNo),
    gender: f.gender,
    date_of_birth: orNull(f.dateOfBirth),
    blood_group: orNull(f.bloodGroup),
    admission_date: orNull(f.admissionDate),
    phone: orNull(f.phone),
    email: orNull(f.email)?.toLowerCase() ?? null,
    address: orNull(f.address),
    previous_result: orNull(f.previousResult),
    previous_percentage: f.previousPercentage === "" ? null : Number(f.previousPercentage),
    status: f.status,
    class_id: f.classId,
    section_id: f.sectionId,
    roll_no: orNull(f.rollNo),
    father: parentInput(f.father),
    mother: parentInput(f.mother),
    guardian_email: orNull(f.guardianEmail)?.toLowerCase() ?? null,
  };
}

// Red asterisk for required fields (same style as the Add Staff / Add Teacher forms)
function RequiredMark() {
  return (
    <span className="ml-0.5 text-red-500" aria-hidden="true">
      *
    </span>
  );
}

// =====================================================================
// Login details box (shown once after adding a student / resetting a password)
// =====================================================================
function getSchoolCode(): string {
  try {
    const user = JSON.parse(localStorage.getItem("logged_in_user") || "{}");
    return user.schoolCode || "-";
  } catch {
    return "-";
  }
}

function CredentialsBox({
  name,
  credentials,
  onClose,
}: {
  name: string;
  credentials: StudentCredentials;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const schoolCode = getSchoolCode();
  const text = `School code: ${schoolCode}\nUsername: ${credentials.username}\nPassword: ${credentials.password}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div role="status" className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-4 text-sm text-indigo-900 print:hidden">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="flex items-center gap-2 font-semibold"><KeyRound size={16} /> Student login for {name}</p>
          <p>School code: <span className="font-mono font-semibold">{schoolCode}</span></p>
          <p>Username: <span className="font-mono font-semibold">{credentials.username}</span></p>
          <p>Password: <span className="font-mono font-semibold">{credentials.password}</span></p>
          <p className="text-xs text-indigo-700">
            Username is the first name; password is the admission number. If the student forgets
            them, use Reset login in the Login column.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={copy}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
          >
            <Copy size={14} />
            {copied ? "Copied" : "Copy"}
          </button>
          <button onClick={onClose} aria-label="Dismiss" className="text-indigo-700 hover:text-indigo-900">
            <X size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

function StudentForm({
  initial,
  options,
  onOptionsChanged,
  onSaved,
  onCancel,
}: {
  initial: StudentRecord | null;
  options: StudentFormOptions;
  onOptionsChanged: () => Promise<StudentFormOptions | null>;
  onSaved: (student: StudentRecord, isNew: boolean, credentials: StudentCredentials | null) => void;
  onCancel: () => void;
}) {
  const isEdit = initial !== null;
  const [form, setForm] = useState<FormState>(() => formFromStudent(initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [addingClass, setAddingClass] = useState(false);
  const [addingSection, setAddingSection] = useState(false);

  const sections = options.classes.find((c) => c.id === form.classId)?.sections ?? [];

  // Roll no. is suggested from the section (1, 2, 3...) until the admin types one.
  // A new student with an untouched suggestion is sent without a roll no., so the
  // server picks the next free one at save time (two admins adding at once never clash).
  const [rollAuto, setRollAuto] = useState(!isEdit);

  function suggestedRoll(sectionId: string, list = options): string {
    for (const c of list.classes) {
      const s = c.sections.find((sec) => sec.id === sectionId);
      if (s) return s.next_roll_no ?? "";
    }
    return "";
  }

  function chooseSection(sectionId: string, list = options) {
    set("sectionId", sectionId);
    // Editing and back in the student's own section: keep their roll no.
    if (isEdit && sectionId === initial?.enrollment?.section_id) {
      set("rollNo", initial?.enrollment?.roll_no ?? "");
      setRollAuto(false);
      return;
    }
    set("rollNo", sectionId ? suggestedRoll(sectionId, list) : "");
    setRollAuto(true);
  }

  // Required-field marker: only when adding a new student
  const star = isEdit ? null : <RequiredMark />;

  // Admission no. is made on the server from the admission date's year (ADM2026001...)
  const admissionYear = (form.admissionDate || todayIso()).slice(0, 4);
  const admissionPreview = options.next_admission_no.startsWith(`ADM${admissionYear}`)
    ? options.next_admission_no
    : `ADM${admissionYear}…`;

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key as string] && !prev.form) return prev;
      const rest = { ...prev };
      delete rest[key as string];
      delete rest.form;
      return rest;
    });
  }

  function setParent(which: "father" | "mother", key: keyof ParentForm, value: string) {
    setForm((prev) => ({ ...prev, [which]: { ...prev[which], [key]: value } }));
    setErrors((prev) => {
      const rest = { ...prev };
      delete rest[key === "phone" ? `${which}Phone` : which];
      delete rest.form;
      return rest;
    });
  }

  function validate() {
    const e: Record<string, string> = {};
    if (!form.firstName.trim()) e.firstName = "First name is required";
    if (!options.current_academic_year) e.form = "Create the academic year first (box at the top).";
    if (!form.classId) e.classId = "Select a class";
    if (!form.sectionId) e.sectionId = "Select a section";
    if (form.phone && !/^\d{10}$/.test(form.phone)) e.phone = "Phone number must be 10 digits";
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = "Enter a valid email";
    if (form.guardianEmail && !/^\S+@\S+\.\S+$/.test(form.guardianEmail.trim())) e.guardianEmail = "Enter a valid email";
    if (form.dateOfBirth && form.dateOfBirth > todayIso()) e.dateOfBirth = "Cannot be in the future";
    if (form.previousPercentage !== "" && (Number(form.previousPercentage) < 0 || Number(form.previousPercentage) > 100))
      e.previousPercentage = "Enter 0 to 100";

    // New student: everything is required except last name, guardian email and previous academics
    if (!isEdit) {
      if (form.sectionId && !form.rollNo.trim()) e.rollNo = "Roll number is required";
      if (!form.dateOfBirth) e.dateOfBirth = "Date of birth is required";
      if (!form.bloodGroup) e.bloodGroup = "Select a blood group";
      if (!form.admissionDate) e.admissionDate = "Admission date is required";
      if (!form.phone) e.phone = "Student phone is required";
      if (!form.email.trim()) e.email = "Student email is required";
      if (!form.address.trim()) e.address = "Address is required";
    }

    // Father / mother: a parent that is started needs a name; a phone, when typed, must be 10 digits.
    // New student: father's name, mother's name and father's phone are required;
    // mother's phone is optional.
    for (const which of ["father", "mother"] as const) {
      const p = form[which];
      if (!parentStarted(p)) continue;
      if (!p.name.trim()) e[which] = "Name is required";
      if (p.phone && !/^\d{10}$/.test(p.phone)) e[`${which}Phone`] = "Phone must be 10 digits";
    }
    if (!isEdit) {
      if (!form.father.name.trim()) e.father = "Father's name is required";
      if (!form.mother.name.trim()) e.mother = "Mother's name is required";
      if (!form.father.phone) e.fatherPhone = "Father's phone is required";
    }
    if (form.guardianEmail && !parentInput(form.father) && !parentInput(form.mother))
      e.guardianEmail = "Add father or mother details first";
    return e;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const input = toInput(form);
      if (!initial && rollAuto) input.roll_no = null; // server assigns the next roll no.
      if (initial) {
        onSaved(await updateStudentRecord(initial.id, input), false, null);
      } else {
        // The new student's login (first name + admission no.) comes back with the record
        const { credentials, ...created } = await createStudentRecord(input);
        onSaved(created, true, credentials);
      }
    } catch (error) {
      setErrors({ form: errorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  const err = (key: string) =>
    errors[key] ? <span className="mt-1 block text-xs font-medium text-red-600">{errors[key]}</span> : null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/40 p-4 print:hidden">
      <div className="my-auto max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white p-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{isEdit ? "Edit Student" : "Add Student"}</h2>
            <p className="mt-1 text-sm text-slate-500">
              {options.current_academic_year
                ? `Academic year ${options.current_academic_year.name}`
                : "No current academic year yet"}
            </p>
          </div>
          <button onClick={onCancel} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Close form"><X size={20} /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 p-5" noValidate>
          {!options.current_academic_year && <AcademicYearSetup onCreated={() => void onOptionsChanged()} />}

          {errors.form && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {errors.form}
            </div>
          )}

          <div>
            <h3 className="mb-3 font-semibold text-slate-900">Personal & Admission Details</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-sm font-medium text-slate-700">First Name<RequiredMark />
                <input value={form.firstName} onChange={(e) => set("firstName", e.target.value)} className={inputClass} />
                {err("firstName")}
              </label>
              <label className="text-sm font-medium text-slate-700">Last Name
                <input value={form.lastName} onChange={(e) => set("lastName", e.target.value)} className={inputClass} />
              </label>
              <label className="text-sm font-medium text-slate-700">Admission Number
                {isEdit ? (
                  <input
                    value={form.admissionNo}
                    onChange={(e) => set("admissionNo", e.target.value)}
                    className={inputClass}
                  />
                ) : (
                  <>
                    <input
                      value={admissionPreview}
                      readOnly
                      tabIndex={-1}
                      className={`${inputClass} cursor-not-allowed bg-slate-100 text-slate-600`}
                    />
                  </>
                )}
              </label>

              {/* Class (classes table) */}
              <div className="text-sm font-medium text-slate-700">
                <label htmlFor="student-class">Class<RequiredMark /></label>
                <select
                  id="student-class"
                  value={form.classId}
                  onChange={(e) => {
                    if (e.target.value === "__add__") {
                      setAddingClass(true);
                      return;
                    }
                    setAddingClass(false);
                    setAddingSection(false);
                    set("classId", e.target.value);
                    chooseSection("");
                  }}
                  className={inputClass}
                >
                  <option value="">Select class</option>
                  {options.classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                  <option value="__add__">+ Add new class...</option>
                </select>
                {err("classId")}
                {addingClass && (
                  <InlineAdd
                    placeholder="e.g. Class 6"
                    onCancel={() => setAddingClass(false)}
                    onSave={async (name) => {
                      const created = await addClass(name);
                      await onOptionsChanged();
                      setAddingClass(false);
                      set("classId", created.id);
                      chooseSection("");
                    }}
                  />
                )}
              </div>

              {/* Section (sections table) */}
              <div className="text-sm font-medium text-slate-700">
                <label htmlFor="student-section">Section<RequiredMark /></label>
                <select
                  id="student-section"
                  value={form.sectionId}
                  disabled={!form.classId}
                  onChange={(e) => {
                    if (e.target.value === "__add__") {
                      setAddingSection(true);
                      return;
                    }
                    setAddingSection(false);
                    chooseSection(e.target.value);
                  }}
                  className={`${inputClass} disabled:bg-slate-100`}
                >
                  <option value="">{form.classId ? "Select section" : "Select a class first"}</option>
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.student_count}{s.capacity ? `/${s.capacity}` : ""} students)
                    </option>
                  ))}
                  {form.classId && <option value="__add__">+ Add new section...</option>}
                </select>
                {err("sectionId")}
                {addingSection && form.classId && (
                  <InlineAdd
                    placeholder="e.g. A"
                    withCapacity
                    onCancel={() => setAddingSection(false)}
                    onSave={async (name, capacity) => {
                      const created = await addSection(form.classId, name, capacity);
                      const fresh = await onOptionsChanged();
                      setAddingSection(false);
                      chooseSection(created.id, fresh ?? options);
                    }}
                  />
                )}
              </div>

              <label className="text-sm font-medium text-slate-700">Roll Number{star}
                <input
                  value={form.rollNo}
                  onChange={(e) => {
                    set("rollNo", e.target.value);
                    setRollAuto(false);
                  }}
                  placeholder={form.sectionId ? "" : "Select class & section first"}
                  className={inputClass}
                />
                {err("rollNo")}
                {rollAuto && form.rollNo && (
                  <span className="mt-1 block text-xs font-normal text-slate-500">
                    Next roll no. in this section (you can change it)
                  </span>
                )}
              </label>
              <label className="text-sm font-medium text-slate-700">Date of Birth{star}
                <input type="date" max={todayIso()} value={form.dateOfBirth} onChange={(e) => set("dateOfBirth", e.target.value)} className={inputClass} />
                {err("dateOfBirth")}
              </label>
              <label className="text-sm font-medium text-slate-700">Gender<RequiredMark />
                <select value={form.gender} onChange={(e) => set("gender", e.target.value as StudentGender)} className={inputClass}>
                  {options.genders.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">Blood Group{star}
                <select value={form.bloodGroup} onChange={(e) => set("bloodGroup", e.target.value)} className={inputClass}>
                  <option value="">{isEdit ? "Unknown" : "Select blood group"}</option>
                  {options.blood_groups.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
                {err("bloodGroup")}
              </label>
              <label className="text-sm font-medium text-slate-700">Admission Date{star}
                <input type="date" max={todayIso()} value={form.admissionDate} onChange={(e) => set("admissionDate", e.target.value)} className={inputClass} />
                {err("admissionDate")}
              </label>
              <label className="text-sm font-medium text-slate-700">Status{star}
                <select value={form.status} onChange={(e) => set("status", e.target.value as "active" | "inactive")} className={inputClass}>
                  {options.statuses.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </label>
            </div>
          </div>

          <div>
            <h3 className="mb-3 font-semibold text-slate-900">Contact & Guardian Details</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-sm font-medium text-slate-700">Student Phone{star}
                <input type="tel" maxLength={10} inputMode="numeric" value={form.phone} onChange={(e) => set("phone", e.target.value.replace(/\D/g, ""))} className={inputClass} />
                {err("phone")}
              </label>
              <label className="text-sm font-medium text-slate-700">Student Email{star}
                <input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} className={inputClass} />
                {err("email")}
              </label>
              <label className="text-sm font-medium text-slate-700">Guardian Email <span className="font-normal text-slate-400">(optional)</span>
                <input type="email" value={form.guardianEmail} onChange={(e) => set("guardianEmail", e.target.value)} className={inputClass} />
                {err("guardianEmail")}
              </label>

              {(["father", "mother"] as const).map((which) => {
                const title = which === "father" ? "Father" : "Mother";
                // Both names are required; only the father's phone is required
                const nameStar = !isEdit ? <RequiredMark /> : null;
                const phoneStar = !isEdit && which === "father" ? <RequiredMark /> : null;
                return (
                  <div key={which} className="contents">
                    <label className="text-sm font-medium text-slate-700">{title}'s Name{nameStar}
                      <input value={form[which].name} onChange={(e) => setParent(which, "name", e.target.value)} className={inputClass} />
                      {err(which)}
                    </label>
                    <label className="text-sm font-medium text-slate-700">{title}'s Phone{phoneStar}
                      <input type="tel" maxLength={10} inputMode="numeric" value={form[which].phone} onChange={(e) => setParent(which, "phone", e.target.value.replace(/\D/g, ""))} className={inputClass} />
                      {err(`${which}Phone`)}
                    </label>
                    <label className="text-sm font-medium text-slate-700">{title}'s Occupation <span className="font-normal text-slate-400">(optional)</span>
                      <input value={form[which].occupation} onChange={(e) => setParent(which, "occupation", e.target.value)} className={inputClass} />
                    </label>
                  </div>
                );
              })}

              <label className="text-sm font-medium text-slate-700 sm:col-span-2 lg:col-span-3">Address{star}
                <textarea rows={2} value={form.address} onChange={(e) => set("address", e.target.value)} className={inputClass} />
                {err("address")}
              </label>
            </div>
          </div>

          <div>
            <h3 className="mb-3 font-semibold text-slate-900">Previous Academics</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-sm font-medium text-slate-700">Previous Result
                <input value={form.previousResult} onChange={(e) => set("previousResult", e.target.value)} placeholder="e.g. Passed Class 5" className={inputClass} />
              </label>
              <label className="text-sm font-medium text-slate-700">Previous Percentage
                <input type="number" min="0" max="100" step="0.01" value={form.previousPercentage} onChange={(e) => set("previousPercentage", e.target.value)} className={inputClass} />
                {err("previousPercentage")}
              </label>
            </div>
          </div>

          <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-4 sm:flex-row">
            <button type="button" onClick={onCancel} disabled={saving} className={lightButtonClass}>Cancel</button>
            <button type="submit" disabled={saving} className={buttonClass}>
              {saving ? <DotsLoader size="sm" tone="inherit" decorative /> : <Save size={16} />}
              {saving ? "Saving..." : isEdit ? "Save Changes" : "Add Student"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =====================================================================
// Page
// =====================================================================
type Notice = { kind: "success" | "error"; text: string } | null;

export default function Students() {
  // Dropdown data
  const [options, setOptions] = useState<StudentFormOptions | null>(null);
  const [optionsError, setOptionsError] = useState("");

  // List
  const [result, setResult] = useState<StudentListResult | null>(null);
  const [settled, setSettled] = useState<{ key: string; error: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Filters
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [classFilter, setClassFilter] = useState("All");
  const [sectionFilter, setSectionFilter] = useState("All");
  const [genderFilter, setGenderFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Form / profile
  const [formMode, setFormMode] = useState<{ student: StudentRecord | null } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ id: string; data: StudentRecordDetail | null; error: string } | null>(null);
  const [detailKey, setDetailKey] = useState(0);
  const [activeTab, setActiveTab] = useState<Tab>("Overview");
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);
  const [credentials, setCredentials] = useState<{ name: string; value: StudentCredentials } | null>(null);
  const [loginBusyId, setLoginBusyId] = useState<string | null>(null);

  async function loadOptions() {
    try {
      const data = await getStudentFormOptions();
      setOptions(data);
      setOptionsError("");
      return data;
    } catch (error) {
      setOptionsError(errorMessage(error));
      return null;
    }
  }

  useEffect(() => {
    let active = true;
    getStudentFormOptions()
      .then((data) => {
        if (active) setOptions(data);
      })
      .catch((error) => {
        if (active) setOptionsError(errorMessage(error));
      });
    return () => {
      active = false;
    };
  }, []);

  // Wait until typing stops before searching
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      class_id: classFilter !== "All" ? classFilter : undefined,
      section_id: sectionFilter !== "All" ? sectionFilter : undefined,
      gender: genderFilter !== "All" ? (genderFilter as StudentGender) : undefined,
      status: statusFilter !== "All" ? (statusFilter as StudentRecordStatus) : undefined,
    }),
    [debouncedSearch, classFilter, sectionFilter, genderFilter, statusFilter]
  );

  const requestKey = JSON.stringify({ filters, page, pageSize, reloadKey });

  useEffect(() => {
    let active = true;
    getStudentRecords({ ...filters, page, limit: pageSize })
      .then((data) => {
        if (!active) return;
        setResult(data);
        setSettled({ key: requestKey, error: "" });
        if (page > data.pagination.totalPages) setPage(data.pagination.totalPages);
      })
      .catch((error) => {
        if (active) setSettled({ key: requestKey, error: errorMessage(error) });
      });
    return () => {
      active = false;
    };
  }, [filters, page, pageSize, requestKey]);

  const loading = settled?.key !== requestKey;
  const loadError = !loading ? settled?.error ?? "" : "";

  // Profile details (attendance, fees, documents come from their modules)
  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    getStudentRecord(selectedId)
      .then((data) => {
        if (active) setDetail({ id: selectedId, data, error: "" });
      })
      .catch((error) => {
        if (active) setDetail({ id: selectedId, data: null, error: errorMessage(error) });
      });
    return () => {
      active = false;
    };
  }, [selectedId, detailKey]);

  const selected = detail && detail.id === selectedId ? detail : null;

  const reload = () => setReloadKey((k) => k + 1);

  function openAddForm() {
    setNotice(null);
    void loadOptions();
    setFormMode({ student: null });
  }

  function openEditForm(student: StudentRecord) {
    setNotice(null);
    void loadOptions();
    setFormMode({ student });
  }

  function handleSaved(student: StudentRecord, isNew: boolean, newCredentials: StudentCredentials | null) {
    setFormMode(null);
    setCredentials(newCredentials ? { name: fullName(student), value: newCredentials } : null);
    setNotice({
      kind: "success",
      text: isNew
        ? `${fullName(student)} (${student.admission_no}) was added to ${classLabel(student)}`
        : `${fullName(student)} was updated`,
    });
    if (isNew) setPage(1);
    reload();
    void loadOptions(); // student counts per section changed
    setSelectedId(student.id);
    setActiveTab("Overview");
    setDetailKey((k) => k + 1);
  }

  // No login yet: create one. Has one: new password (the old one and open sessions stop working).
  async function handleIssueLogin(s: StudentRecord) {
    const message = s.login
      ? `Reset the login of ${fullName(s)}? The password goes back to the admission number (${s.admission_no}) and the student will be logged out.`
      : `Create a login for ${fullName(s)}? Username: first name, password: ${s.admission_no}.`;
    if (!window.confirm(message)) return;
    setLoginBusyId(s.id);
    setNotice(null);
    try {
      const { credentials: value } = await issueStudentLogin(s.id);
      setCredentials({ name: fullName(s), value });
      reload();
      if (selectedId === s.id) setDetailKey((k) => k + 1);
    } catch (error) {
      setCredentials(null);
      setNotice({ kind: "error", text: errorMessage(error) });
    } finally {
      setLoginBusyId(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function resetFilters() {
    setSearch("");
    setDebouncedSearch("");
    setClassFilter("All");
    setSectionFilter("All");
    setGenderFilter("All");
    setStatusFilter("All");
    setPage(1);
  }

  async function exportStudents() {
    setBusy(true);
    try {
      const all = await getAllStudentRecords(filters);
      const header = [
        "Admission No", "Name", "Class", "Section", "Roll No", "Gender", "Date of Birth",
        "Phone", "Email", "Father", "Father Phone", "Mother", "Mother Phone", "Status",
      ];
      const rows = all.map((s) => [
        s.admission_no, fullName(s), s.enrollment?.class_name ?? "", s.enrollment?.section_name ?? "",
        s.enrollment?.roll_no ?? "", label(options?.genders, s.gender), s.date_of_birth ?? "",
        s.phone ?? "", s.email ?? "", s.father?.name ?? "", s.father?.phone ?? "",
        s.mother?.name ?? "", s.mother?.phone ?? "", s.status,
      ]);
      const escapeCsv = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
      const csv = [header, ...rows].map((r) => r.map(escapeCsv).join(",")).join("\r\n");
      const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "student-records.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setNotice({ kind: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  // One loader for the whole page until the first data arrives
  // (so the cards never show 0 while the API is still loading)
  if (!result && !loadError) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading students" />
      </div>
    );
  }

  const students = result?.students ?? [];
  const totalItems = result?.pagination.total ?? 0;
  const totalPages = result?.pagination.totalPages ?? 1;

  const classOptions = (options?.classes ?? []).map((c) => ({ label: c.name, value: c.id }));
  const sectionOptions = (options?.classes ?? [])
    .filter((c) => classFilter === "All" || c.id === classFilter)
    .flatMap((c) =>
      c.sections.map((s) => ({ label: classFilter === "All" ? `${c.name} - ${s.name}` : s.name, value: s.id }))
    );

  const student = selected?.data ?? null;

  return (
    <div className="min-h-screen space-y-6 bg-gray-50 p-4 sm:p-6 print:bg-white print:p-0">
      <PageHeader
        breadcrumb="School Management / Students"
        title="Student Management"
        description="Manage student records, classes, parents, attendance and fees in one place."
        actions={
          <div className="flex w-full flex-wrap justify-end gap-2">
            <button onClick={exportStudents} disabled={busy} className={buttonClass}>
              <Download size={16} />
              Export CSV
            </button>
            <button onClick={() => window.print()} className={buttonClass}>
              <Printer size={16} />
              Print
            </button>
            <button onClick={openAddForm} className={buttonClass}>
              <Plus size={18} />
              Add Student
            </button>
          </div>
        }
      />

      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium print:hidden ${
            notice.kind === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} aria-label="Dismiss" className="opacity-70 hover:opacity-100"><X size={18} /></button>
        </div>
      )}

      {credentials && (
        <CredentialsBox
          name={credentials.name}
          credentials={credentials.value}
          onClose={() => setCredentials(null)}
        />
      )}

      {optionsError && !options && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 print:hidden">
          Could not load classes: {optionsError}{" "}
          <button onClick={() => void loadOptions()} className="font-semibold underline">Retry</button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Total Students" value={result?.stats.total ?? 0} icon={<Users size={22} />} iconClassName="text-indigo-600" iconBackgroundClassName="bg-indigo-50" />
        <SummaryCard label="Active Students" value={result?.stats.active ?? 0} icon={<UserCheck size={22} />} iconClassName="text-emerald-600" iconBackgroundClassName="bg-emerald-50" />
        <SummaryCard label="Male Students" value={result?.stats.male ?? 0} icon={<UserRound size={22} />} iconClassName="text-indigo-600" iconBackgroundClassName="bg-indigo-50" />
        <SummaryCard label="Female Students" value={result?.stats.female ?? 0} icon={<UserPlus size={22} />} iconClassName="text-violet-600" iconBackgroundClassName="bg-violet-50" />
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm print:hidden">
        <div className="border-b border-slate-200 p-4">
          <div className="mb-4 flex items-center gap-2">
            <Filter size={18} className="text-indigo-600" />
            <h2 className="font-semibold text-slate-900">Student Directory</h2>
            <span className="text-sm text-slate-500">({totalItems} results)</span>
            {options?.current_academic_year && (
              <span className="ml-auto text-xs text-slate-500">Academic year {options.current_academic_year.name}</span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-6">
            <div className="xl:col-span-2">
              <SearchBar
                value={search}
                onChange={(value) => { setSearch(value); setPage(1); }}
                placeholder="Name, admission no., phone or parent"
              />
            </div>
            <FilterSelect
              value={classFilter}
              onChange={(value) => { setClassFilter(value); setSectionFilter("All"); setPage(1); }}
              placeholder="All Classes"
              options={classOptions}
            />
            <FilterSelect
              value={sectionFilter}
              onChange={(value) => { setSectionFilter(value); setPage(1); }}
              placeholder="All Sections"
              options={sectionOptions}
            />
            <FilterSelect
              value={genderFilter}
              onChange={(value) => { setGenderFilter(value); setPage(1); }}
              placeholder="All Genders"
              options={options?.genders ?? []}
            />
            <FilterSelect
              value={statusFilter}
              onChange={(value) => { setStatusFilter(value); setPage(1); }}
              placeholder="All Statuses"
              options={options?.statuses ?? []}
            />
          </div>
          <div className="mt-3 flex justify-end">
            <button onClick={resetFilters} className={buttonClass}><X size={15} /> Clear Filters</button>
          </div>
        </div>

        {loadError ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-red-600">{loadError}</p>
            <button onClick={reload} className={`${buttonClass} mt-3`}>Retry</button>
          </div>
        ) : (
          <DataTable
            data={students}
            rowKey={(s: StudentRecord) => s.id}
            tableClassName="min-w-[900px]"
            columns={[
              {
                key: "student",
                header: "Student",
                render: (s: StudentRecord) => (
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
                      {initials(s)}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-900">{fullName(s)}</p>
                      <p className="text-xs text-slate-500">Roll No. {s.enrollment?.roll_no || "—"}</p>
                    </div>
                  </div>
                ),
              },
              { key: "admissionNo", header: "Admission No.", render: (s: StudentRecord) => <span className="text-sm text-slate-600">{s.admission_no}</span> },
              { key: "class", header: "Class / Section", render: (s: StudentRecord) => <span className="text-sm text-slate-600">{classLabel(s)}</span> },
              {
                key: "parent",
                header: "Parent / Guardian",
                render: (s: StudentRecord) => (
                  <span className="text-sm text-slate-600">{s.father?.name ?? s.mother?.name ?? "—"}</span>
                ),
              },
              {
                key: "phone",
                header: "Phone",
                render: (s: StudentRecord) => (
                  <span className="text-sm text-slate-600">{s.phone || s.father?.phone || s.mother?.phone || "—"}</span>
                ),
              },
              { key: "status", header: "Status", render: (s: StudentRecord) => <StatusBadge status={label(options?.statuses as Option[] | undefined, s.status) || s.status} /> },
              {
                key: "login",
                header: "Login",
                render: (s: StudentRecord) => (
                  <div className="flex flex-col items-start gap-1">
                    {s.login ? (
                      <span className="font-mono text-xs text-slate-700">
                        {s.login.username}
                        {s.login.status !== "active" && <span className="ml-1 font-sans text-slate-400">(off)</span>}
                      </span>
                    ) : (
                      <span className="text-xs text-amber-600">No login</span>
                    )}
                    {s.status === "active" && (
                      <button
                        type="button"
                        onClick={() => void handleIssueLogin(s)}
                        disabled={loginBusyId === s.id}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline disabled:opacity-50"
                      >
                        <KeyRound size={12} />
                        {loginBusyId === s.id ? "Working..." : s.login ? "Reset login" : "Create login"}
                      </button>
                    )}
                  </div>
                ),
              },
              {
                key: "actions",
                header: "Actions",
                render: (s: StudentRecord) => (
                  <ActionButtons
                    onView={() => {
                      setSelectedId(s.id);
                      setActiveTab("Overview");
                    }}
                    onEdit={() => openEditForm(s)}
                    onPrint={() => {
                      setSelectedId(s.id);
                      window.setTimeout(() => window.print(), 300);
                    }}
                    showPrint={true}
                    showDelete={false}
                    viewTitle={`View ${fullName(s)}`}
                    editTitle={`Edit ${fullName(s)}`}
                    printTitle={`Print ${fullName(s)}'s profile`}
                  />
                ),
              },
            ]}
            emptyState={
              loading ? (
                <DotsLoader block label="Loading students" />
              ) : (
              <>
                <Users className="mx-auto text-slate-300" size={32} />
                <p className="mt-2 text-sm font-medium text-slate-700">No students found</p>
                {!loading && (
                  <p className="mt-1 text-sm text-slate-500">
                    {totalItems === 0 && !filters.search && classFilter === "All"
                      ? "Click Add Student to add the first student."
                      : "Try changing your search or filters."}
                  </p>
                )}
              </>
              )
            }
          />
        )}

        <Pagination
          currentPage={Math.min(page, totalPages)}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
          pageSizes={[5, 10, 25, 50]}
          itemLabel="students"
        />
      </section>

      {/* ---------------- Profile ---------------- */}
      {selectedId && !student && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm shadow-sm print:hidden">
          {selected?.error ? (
            <p className="text-red-600">{selected.error}</p>
          ) : (
            <DotsLoader block label="Loading profile" />
          )}
        </section>
      )}

      {student && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm" id="student-profile">
          <div className="h-2 bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20" />
          <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700"><UserRound size={32} /></div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-900">{fullName(student)}</h2>
                  <StatusBadge status={label(options?.statuses as Option[] | undefined, student.status) || student.status} />
                </div>
                <p className="mt-1 text-sm text-slate-500">{student.admission_no}</p>
                <p className="mt-1 text-sm font-medium text-indigo-700">
                  {student.enrollment
                    ? `${student.enrollment.class_name} · Section ${student.enrollment.section_name ?? "-"}`
                    : "Not enrolled in the current academic year"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 print:hidden">
              <button onClick={() => openEditForm(student)} className={buttonClass}><Pencil size={16} /> Edit Profile</button>
              <button onClick={() => window.print()} className={buttonClass}><Printer size={16} /> Print Profile</button>
              <button onClick={() => setSelectedId(null)} className={buttonClass}><X size={16} /> Close</button>
            </div>
          </div>

          <div className="overflow-x-auto border-b border-slate-200 print:hidden">
            <div className="flex min-w-max gap-1 px-4">
              {tabs.map((tab) => (
                <button key={tab} onClick={() => setActiveTab(tab)} className={`border-b-2 px-4 py-3 text-sm font-medium transition ${activeTab === tab ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-900"}`}>{tab}</button>
              ))}
            </div>
          </div>

          <div className="space-y-5 p-5 sm:p-6">
            {activeTab === "Overview" && (
              <>
                <SectionCard title="Personal Information" icon={<UserRound size={19} />}>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    <Detail label="Full Name" value={fullName(student)} />
                    <Detail label="Admission Number" value={student.admission_no} />
                    <Detail label="Date of Birth" value={formatDate(student.date_of_birth)} />
                    <Detail label="Gender" value={label(options?.genders, student.gender)} />
                    <Detail label="Blood Group" value={student.blood_group} />
                    <Detail label="Admission Date" value={formatDate(student.admission_date)} />
                    <Detail label="Phone" value={student.phone} />
                    <Detail label="Email" value={student.email} />
                    <Detail label="Address" value={student.address} />
                  </div>
                </SectionCard>
                <SectionCard title="Login Account" icon={<KeyRound size={19} />}>
                  {student.login ? (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                      <Detail label="Username" value={student.login.username} />
                      <Detail label="Login Status" value={student.login.status === "active" ? "Active" : "Inactive"} />
                      <Detail
                        label="Last Login"
                        value={student.login.last_login_at ? formatDate(student.login.last_login_at.slice(0, 10)) : "Never"}
                      />
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      No login yet. Use Create login in the student list (username: first name, password: admission number).
                    </p>
                  )}
                </SectionCard>
                <SectionCard title="Parent & Guardian Details" icon={<Users size={19} />}>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    <Detail label="Father's Name" value={student.father?.name} />
                    <Detail label="Father's Phone" value={student.father?.phone} />
                    <Detail label="Father's Occupation" value={student.father?.occupation} />
                    <Detail label="Mother's Name" value={student.mother?.name} />
                    <Detail label="Mother's Phone" value={student.mother?.phone} />
                    <Detail label="Mother's Occupation" value={student.mother?.occupation} />
                    <Detail label="Guardian Email" value={student.guardian_email} />
                  </div>
                </SectionCard>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 p-5">
                    <div className="flex items-center gap-2 text-slate-500"><ClipboardCheck size={18} /><span className="text-sm">Attendance</span></div>
                    <p className="mt-3 text-2xl font-bold text-slate-900">
                      {student.attendance.percentage !== null ? `${student.attendance.percentage}%` : "No records"}
                    </p>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20" style={{ width: `${student.attendance.percentage ?? 0}%` }} /></div>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-5">
                    <div className="flex items-center gap-2 text-slate-500"><IndianRupee size={18} /><span className="text-sm">Pending Fees</span></div>
                    <p className="mt-3 text-2xl font-bold text-slate-900">{rupees(student.fees.pending)}</p>
                    <p className="mt-1 text-xs text-slate-500">Out of {rupees(student.fees.total)}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-5">
                    <div className="flex items-center gap-2 text-slate-500"><GraduationCap size={18} /><span className="text-sm">Previous Result</span></div>
                    <p className="mt-3 text-2xl font-bold text-slate-900">
                      {student.previous_percentage !== null ? `${student.previous_percentage}%` : "—"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{student.previous_result ?? "Not available"}</p>
                  </div>
                </div>
              </>
            )}

            {activeTab === "Academics" && (
              <div className="space-y-5">
                <SectionCard title="Academic Information" icon={<GraduationCap size={19} />}>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    <Detail label="Class" value={student.enrollment?.class_name} />
                    <Detail label="Section" value={student.enrollment?.section_name} />
                    <Detail label="Roll Number" value={student.enrollment?.roll_no} />
                    <Detail label="Academic Session" value={student.enrollment?.academic_year_name} />
                    <Detail label="Previous Result" value={student.previous_result} />
                    <Detail label="Previous Percentage" value={student.previous_percentage !== null ? `${student.previous_percentage}%` : null} />
                  </div>
                </SectionCard>
                <SectionCard title="Previous Academic Result" icon={<BookOpen size={19} />}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-gray-50 text-gray-500"><tr><th className="px-4 py-3">Session</th><th className="px-4 py-3">Result</th><th className="px-4 py-3">Percentage</th></tr></thead>
                      <tbody><tr className="border-t border-slate-100"><td className="px-4 py-3">Previous Session</td><td className="px-4 py-3">{student.previous_result ?? "Not available"}</td><td className="px-4 py-3">{student.previous_percentage !== null ? `${student.previous_percentage}%` : "—"}</td></tr></tbody>
                    </table>
                  </div>
                </SectionCard>
              </div>
            )}

            {activeTab === "Attendance" && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {[
                    { title: "Attendance", value: student.attendance.percentage !== null ? `${student.attendance.percentage}%` : "—" },
                    { title: "Present Days", value: student.attendance.present_days },
                    { title: "Absent Days", value: student.attendance.absent_days },
                  ].map((item) => <div key={item.title} className="rounded-xl border border-slate-200 p-5"><p className="text-sm text-slate-500">{item.title}</p><p className="mt-2 text-2xl font-bold text-slate-900">{item.value}</p></div>)}
                </div>
                <SectionCard title="Attendance Summary" icon={<CalendarDays size={19} />}>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    <Detail label="Academic Session" value={student.attendance.academic_year} />
                    <Detail label="Days Marked" value={student.attendance.total_days} />
                    <Detail label="Present Days (incl. late)" value={student.attendance.present_days} />
                  </div>
                  <p className="mt-4 text-xs text-slate-500">From attendance marked in the Attendance module.</p>
                </SectionCard>
              </div>
            )}

            {activeTab === "Fees" && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 p-5"><p className="text-sm text-slate-500">Total Fees</p><p className="mt-2 text-2xl font-bold">{rupees(student.fees.total)}</p></div>
                  <div className="rounded-xl border border-slate-200 p-5"><p className="text-sm text-slate-500">Paid Amount</p><p className="mt-2 text-2xl font-bold text-emerald-700">{rupees(student.fees.paid)}</p></div>
                  <div className="rounded-xl border border-slate-200 p-5"><p className="text-sm text-slate-500">Pending Amount</p><p className="mt-2 text-2xl font-bold text-red-600">{rupees(student.fees.pending)}</p></div>
                </div>
                <SectionCard title="Fee Payment Summary" icon={<IndianRupee size={19} />}>
                  {(() => {
                    const pct = student.fees.total > 0 ? Math.min(100, (student.fees.paid / student.fees.total) * 100) : 0;
                    return (
                      <>
                        <div className="mb-3 flex items-center justify-between"><span className="text-sm text-slate-600">Fees paid</span><span className="text-sm font-semibold">{pct.toFixed(0)}%</span></div>
                        <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }} /></div>
                      </>
                    );
                  })()}
                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Detail
                      label="Payment Status"
                      value={
                        student.fees.total === 0
                          ? "No fee invoices yet"
                          : student.fees.paid >= student.fees.total
                            ? "Paid in Full"
                            : student.fees.paid === 0
                              ? "Unpaid"
                              : "Partially Paid"
                      }
                    />
                    <Detail label="Academic Session" value={student.fees.academic_year} />
                  </div>
                  <p className="mt-4 text-xs text-slate-500">From invoices and payments in the Fees module.</p>
                </SectionCard>
              </div>
            )}

            {activeTab === "Documents" && (
              <SectionCard title="Student Documents" icon={<FileText size={19} />}>
                {student.documents.length ? (
                  <div className="space-y-3">
                    {student.documents.map((doc) => (
                      <div key={doc.id} className="flex items-center gap-3 rounded-lg border border-slate-200 p-4">
                        <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600"><FileText size={20} /></div>
                        <div>
                          <p className="text-sm font-medium text-slate-900">{doc.title ?? doc.doc_type ?? "Document"}</p>
                          <p className="text-xs text-slate-500">{doc.doc_type ?? "Document"} · {formatDate(doc.created_at.slice(0, 10))}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-sm text-slate-500">No documents uploaded yet.</p>}
              </SectionCard>
            )}
          </div>
        </section>
      )}

      {formMode && options && (
        <StudentForm
          key={formMode.student?.id ?? "new"}
          initial={formMode.student}
          options={options}
          onOptionsChanged={loadOptions}
          onSaved={handleSaved}
          onCancel={() => setFormMode(null)}
        />
      )}
      {formMode && !options && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
          <div className="rounded-xl bg-white p-6 text-sm">
            {optionsError ? (
              <>
                <p className="text-red-600">Could not load the form: {optionsError}</p>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => void loadOptions()} className={buttonClass}>Retry</button>
                  <button onClick={() => setFormMode(null)} className={lightButtonClass}>Close</button>
                </div>
              </>
            ) : (
              <DotsLoader block label="Loading form" />
            )}
          </div>
        </div>
      )}

      <style>{`
        @media print {
          body * { visibility: hidden; }
          #student-profile, #student-profile * { visibility: visible; }
          #student-profile { position: absolute; inset: 0; width: 100%; border: 0; box-shadow: none; }
          #student-profile .print\\\\:hidden { display: none !important; }
        }
      `}</style>
    </div>
  );
}
