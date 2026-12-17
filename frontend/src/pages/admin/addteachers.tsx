// src/pages/admin/addteachers.tsx
// Admin > Teachers: list, add, edit, view, status, reset password, delete.
//
// Data is saved in the backend (/api/admin/teachers):
//   users + user_roles      -> teacher's login account (role "teacher")
//   staff + teacher_profiles -> teacher record
//   file_assets              -> photo (optional)

import DotsLoader from "../../components/common/DotsLoader";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import Pagination from "../../components/common/Pagination";
import ActionButtons from "../../components/common/ActionButtons";
import CameraCapture from "../../components/common/cameraCapture";
import {
  addTeacherOption,
  createTeacher,
  deleteTeacher,
  fetchTeacherPhoto,
  getAllTeachers,
  getTeacherFormOptions,
  getTeachers,
  resetTeacherPassword,
  updateTeacher,
} from "../../../api/admin/teacherApi";
import type {
  ApiTeacher,
  EmploymentType,
  NamedOption,
  Option,
  OptionCategory,
  TeacherCredentials,
  TeacherFormOptions,
  TeacherGender,
  TeacherInput,
  TeacherListResult,
  TeacherStatus,
} from "../../../api/admin/teacherApi";
import {
  Camera,
  Copy,
  Download,
  Filter,
  KeyRound,
  Plus,
  Printer,
  Search,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { statCardClass, statChip } from "../../components/admin/statCardStyles";
import { StatGlow } from "../../components/admin/StatGlow";

// All dropdown values come from the backend (GET /api/admin/teachers/form-options):
//   designations, departments, qualifications -> staff_lookup_values table
//   subjects -> subjects table, class teacher -> classes + sections tables
//   gender / status / employment type / blood group -> backend validation rules

// Display label for a value, e.g. "on_leave" -> "On Leave"
const label = <T extends string>(list: Option<T>[] | undefined, value: T | null | undefined) =>
  list?.find((o) => o.value === value)?.label ?? value ?? "-";

// =====================================================================
// Form state
// =====================================================================
type PhotoState =
  | { kind: "keep" } // edit: keep the saved photo
  | { kind: "new"; dataUrl: string } // a new photo was taken
  | { kind: "remove" }; // edit: remove the saved photo

type FormState = {
  firstName: string;
  lastName: string;
  gender: TeacherGender | "";
  dob: string;
  bloodGroup: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  emergencyPhone: string;
  designation: string;
  department: string;
  subjects: string[];
  qualification: string;
  experience: string;
  joiningDate: string;
  employmentType: EmploymentType | "";
  classTeacherSectionId: string;
  status: TeacherStatus | "";
};

// A new form starts on the first choice of each fixed list the backend sends.
function emptyForm(options: TeacherFormOptions): FormState {
  return {
  firstName: "",
  lastName: "",
  gender: options.genders[0]?.value ?? "",
  dob: "",
  bloodGroup: "",
  phone: "",
  email: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  emergencyPhone: "",
  designation: "",
  department: "",
  subjects: [],
  qualification: "",
  experience: "",
  joiningDate: "",
  employmentType: options.employment_types[0]?.value ?? "",
  classTeacherSectionId: "",
  status: options.statuses[0]?.value ?? "",
  };
}

function formFromTeacher(t: ApiTeacher): FormState {
  return {
    firstName: t.first_name,
    lastName: t.last_name,
    gender: t.gender ?? "",
    dob: t.date_of_birth ?? "",
    bloodGroup: t.blood_group ?? "",
    phone: t.phone ?? "",
    email: t.email ?? "",
    address: t.address ?? "",
    city: t.city ?? "",
    state: t.state ?? "",
    pincode: t.postal_code ?? "",
    emergencyPhone: t.emergency_contact_phone ?? "",
    designation: t.designation ?? "",
    department: t.department ?? "",
    subjects: t.subjects,
    qualification: t.qualification ?? "",
    experience: t.experience_years != null ? String(t.experience_years) : "",
    joiningDate: t.joining_date ?? "",
    employmentType: t.employment_type ?? "",
    classTeacherSectionId: t.class_teacher?.section_id ?? "",
    status: t.status,
  };
}

function toInput(form: FormState): TeacherInput {
  const orNull = (v: string) => (v.trim() === "" ? null : v.trim());
  return {
    first_name: form.firstName.trim(),
    last_name: form.lastName.trim(),
    gender: form.gender as TeacherGender,
    date_of_birth: form.dob,
    blood_group: orNull(form.bloodGroup),
    phone: form.phone.trim(),
    email: form.email.trim().toLowerCase(),
    address: orNull(form.address),
    city: orNull(form.city),
    state: orNull(form.state),
    postal_code: orNull(form.pincode),
    emergency_contact_phone: orNull(form.emergencyPhone),
    designation: form.designation,
    department: form.department,
    subjects: form.subjects,
    qualification: form.qualification,
    experience_years: Number(form.experience),
    joining_date: form.joiningDate,
    employment_type: form.employmentType as EmploymentType,
    class_teacher_section_id: form.classTeacherSectionId || null,
    status: form.status as TeacherStatus,
  };
}

// =====================================================================
// Helpers
// =====================================================================
function fullName(t: { first_name: string; last_name: string }): string {
  return `${t.first_name} ${t.last_name}`.trim();
}

function initials(t: { first_name: string; last_name: string }): string {
  return (t.first_name.charAt(0) + t.last_name.charAt(0)).toUpperCase();
}

function classTeacherLabel(t: ApiTeacher): string {
  return t.class_teacher ? `Class ${t.class_teacher.class_name}-${t.class_teacher.section_name}` : "-";
}

// 2026-10-14 -> 14 Oct 2026
function formatDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso + "T00:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

// Age in full years from a yyyy-mm-dd date of birth
function ageFrom(dob: string): number {
  const d = new Date(dob + "T00:00:00");
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const beforeBirthday =
    now.getMonth() < d.getMonth() ||
    (now.getMonth() === d.getMonth() && now.getDate() < d.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

// Keeps a saved value visible even if it is not in the fixed option list
function withCurrent(options: string[], current: string): string[] {
  return current && !options.includes(current) ? [current, ...options] : options;
}

const statusColor: Record<TeacherStatus, string> = {
  active: "bg-emerald-100 text-emerald-700",
  inactive: "bg-slate-200 text-slate-600",
  on_leave: "bg-yellow-100 text-yellow-700",
};

const inputStyle =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10";

// Label + input + error message
function Field({
  label,
  required,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-[13px] font-semibold text-slate-700">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {children}
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

// =====================================================================
// "+ Add new" input: saves a new value to the school's list in the backend
// =====================================================================
function AddOptionInline({
  category,
  placeholder,
  onAdded,
  onCancel,
}: {
  category: OptionCategory;
  placeholder: string;
  onAdded: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    const value = name.trim();
    if (!value) {
      setError("Enter a name");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const saved = await addTeacherOption(category, value);
      onAdded(saved.name);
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
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            // Enter adds the value instead of submitting the whole form
            if (e.key === "Enter") {
              e.preventDefault();
              void save();
            }
            if (e.key === "Escape") onCancel();
          }}
          placeholder={placeholder}
          maxLength={120}
          className={inputStyle}
        />
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="h-11 shrink-0 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? <DotsLoader size="sm" tone="inherit" label="Adding..." /> : "Add"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="h-11 shrink-0 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
      </div>
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

const ADD_NEW = "__add_new__";

// Dropdown filled from the backend, with "+ Add new..." at the end
function OptionSelect({
  category,
  value,
  options,
  onChange,
  onOptionAdded,
}: {
  category: Exclude<OptionCategory, "subject">;
  value: string;
  options: NamedOption[];
  onChange: (value: string) => void;
  onOptionAdded: (category: OptionCategory, name: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const names = withCurrent(options.map((o) => o.name), value);

  return (
    <>
      <select
        value={value}
        onChange={(e) => {
          if (e.target.value === ADD_NEW) {
            setAdding(true);
            return;
          }
          onChange(e.target.value);
        }}
        className={inputStyle}
      >
        <option value="">Select</option>
        {names.map((n) => (
          <option key={n} value={n}>{n}</option>
        ))}
        <option value={ADD_NEW}>+ Add new {category}...</option>
      </select>
      {adding && (
        <AddOptionInline
          category={category}
          placeholder={`New ${category}`}
          onCancel={() => setAdding(false)}
          onAdded={(name) => {
            setAdding(false);
            onOptionAdded(category, name);
            onChange(name);
          }}
        />
      )}
    </>
  );
}

// =====================================================================
// Teacher photo (loaded with the login token, cached per photo id)
// =====================================================================
const photoCache = new Map<string, Promise<string | null>>();

function loadPhotoUrl(teacherId: string, photoId: string): Promise<string | null> {
  let cached = photoCache.get(photoId);
  if (!cached) {
    cached = fetchTeacherPhoto(teacherId)
      .then((blob) => (blob ? URL.createObjectURL(blob) : null))
      .catch(() => null);
    photoCache.set(photoId, cached);
  }
  return cached;
}

function TeacherAvatar({ teacher, size }: { teacher: ApiTeacher; size: "sm" | "lg" }) {
  // The loaded URL is kept together with the photo id it belongs to,
  // so a changed photo never shows the old picture.
  const [loaded, setLoaded] = useState<{ photoId: string; url: string | null } | null>(null);
  const box = size === "sm" ? "h-10 w-10 text-sm" : "h-16 w-16 text-xl";

  useEffect(() => {
    const photoId = teacher.photo_id;
    if (!photoId) return;

    let active = true;
    loadPhotoUrl(teacher.id, photoId).then((u) => {
      if (active) setLoaded({ photoId, url: u });
    });
    return () => {
      active = false;
    };
  }, [teacher.id, teacher.photo_id]);

  const url = loaded && loaded.photoId === teacher.photo_id ? loaded.url : null;

  if (url) {
    return <img src={url} alt={fullName(teacher)} className={`${box} shrink-0 rounded-full object-cover`} />;
  }

  return (
    <div className={`flex ${box} shrink-0 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700`}>
      {initials(teacher)}
    </div>
  );
}

// =====================================================================
// Login details box (shown once after adding / resetting password)
// =====================================================================
function CredentialsBox({
  name,
  credentials,
  onClose,
}: {
  name: string;
  credentials: TeacherCredentials;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const text = `Username: ${credentials.username}${credentials.password ? `\nPassword: ${credentials.password}` : ""}`;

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
    <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-4 text-sm text-indigo-900">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="font-semibold">Login details for {name}</p>
          <p>
            School code: <span className="font-mono font-semibold">{getSchoolCode()}</span>
          </p>
          <p>
            Username: <span className="font-mono font-semibold">{credentials.username}</span>
          </p>
          {credentials.password && (
            <p>
              Password: <span className="font-mono font-semibold">{credentials.password}</span>
            </p>
          )}
          <p className="text-xs text-indigo-700">
            Share these with the teacher now. The password is shown only once and is stored encrypted.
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

function getSchoolCode(): string {
  try {
    const user = JSON.parse(localStorage.getItem("logged_in_user") || "{}");
    return user.schoolCode || "-";
  } catch {
    return "-";
  }
}

// =====================================================================
// Add / Edit form (a full page, not a popup)
// =====================================================================
type FormProps = {
  initial: ApiTeacher | null; // null means add a new teacher
  options: TeacherFormOptions; // all dropdown values, from the backend
  onOptionAdded: (category: OptionCategory, name: string) => void;
  onSaved: (teacher: ApiTeacher, credentials: TeacherCredentials | null) => void;
  onCancel: () => void;
};

function TeacherForm({ initial, options, onOptionAdded, onSaved, onCancel }: FormProps) {
  const isEdit = initial !== null;
  const [form, setForm] = useState<FormState>(initial ? formFromTeacher(initial) : emptyForm(options));
  const [photo, setPhoto] = useState<PhotoState>({ kind: "keep" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [cameraOpen, setCameraOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [addingSubject, setAddingSubject] = useState(false);
  const classes = options.classes;

  // Updates one field and clears its error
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

  function toggleSubject(subject: string) {
    const next = form.subjects.includes(subject)
      ? form.subjects.filter((s) => s !== subject)
      : [...form.subjects, subject];
    set("subjects", next);
  }

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};

    if (!form.firstName.trim()) e.firstName = "First name is required";
    if (!form.lastName.trim()) e.lastName = "Last name is required";

    if (!form.dob) e.dob = "Date of birth is required";
    else if (ageFrom(form.dob) < 18) e.dob = "Teacher must be at least 18 years old";

    if (!/^\d{10}$/.test(form.phone)) e.phone = "Phone number must be 10 digits";
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = "Enter a valid email address";

    if (form.pincode && !/^\d{6}$/.test(form.pincode)) e.pincode = "PIN code must be 6 digits";
    if (form.emergencyPhone && !/^\d{10}$/.test(form.emergencyPhone))
      e.emergencyPhone = "Phone number must be 10 digits";

    if (!form.gender) e.gender = "Select a gender";
    if (!form.employmentType) e.employmentType = "Select an employment type";
    if (!form.status) e.status = "Select a status";

    if (!form.designation) e.designation = "Select a designation";
    if (!form.department) e.department = "Select a department";
    if (form.subjects.length === 0) e.subjects = "Select at least one subject";
    if (!form.qualification) e.qualification = "Select a qualification";

    if (form.experience === "" || Number(form.experience) < 0 || Number(form.experience) > 50)
      e.experience = "Enter experience between 0 and 50 years";

    if (!form.joiningDate) e.joiningDate = "Joining date is required";
    else if (form.joiningDate > todayIso()) e.joiningDate = "Joining date cannot be in the future";

    if (form.classTeacherSectionId && form.status !== "active")
      e.classTeacherSectionId = "Only an Active teacher can be a class teacher";

    return e;
  }

  async function handleSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (saving) return;

    const found = validate();
    setErrors(found);

    if (Object.keys(found).length > 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const input: TeacherInput = toInput(form);
    if (photo.kind === "new") input.photo = photo.dataUrl;
    if (photo.kind === "remove") input.photo = null;

    setSaving(true);
    try {
      if (initial) {
        const saved = await updateTeacher(initial.id, input);
        onSaved(saved, null);
      } else {
        const { teacher, credentials } = await createTeacher(input);
        onSaved(teacher, credentials);
      }
    } catch (error) {
      const message = errorMessage(error);
      const lower = message.toLowerCase();
      const field = lower.includes("email")
        ? "email"
        : lower.includes("phone number")
          ? "phone"
          : lower.includes("class teacher") || lower.includes("section")
            ? "classTeacherSectionId"
            : null;

      setErrors(field ? { [field]: message, form: message } : { form: message });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  }

  const fieldErrorCount = Object.keys(errors).filter((k) => k !== "form").length;

  // Subject chips: the school's subjects + anything already selected
  const subjectChips = useMemo(() => {
    const base = options.subjects.map((s) => s.name);
    return [...base, ...form.subjects.filter((s) => !base.includes(s))];
  }, [options.subjects, form.subjects]);

  // Photo shown in the circle
  const previewUrl = photo.kind === "new" ? photo.dataUrl : null;
  const hasSavedPhoto = photo.kind === "keep" && Boolean(initial?.photo_id);

  const saveLabel = saving ? "Saving..." : isEdit ? "Save Changes" : "Save Teacher";

  return (
    <form onSubmit={handleSubmit} className="min-h-screen space-y-6 bg-gray-50 p-4 sm:p-6" noValidate>
      {/* Page heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm text-slate-500">
            School Management / Teachers / {isEdit ? "Edit Teacher" : "Add Teacher"}
          </p>
          <h1 className="mt-1 text-3xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">
            {isEdit ? "Edit Teacher" : "Add Teacher"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Fields marked with <span className="text-red-500">*</span> are required.
          </p>
        </div>
        <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="inline-flex h-11 w-full items-center justify-center rounded-lg border border-slate-200 bg-white px-5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 sm:w-auto"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-5 text-sm font-medium text-white transition hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {saving && <DotsLoader size="sm" tone="inherit" decorative />}
            {saveLabel}
          </button>
        </div>
      </div>

      {errors.form && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {errors.form}
        </div>
      )}
      {!errors.form && fieldErrorCount > 0 && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          Please fix {fieldErrorCount} {fieldErrorCount === 1 ? "field" : "fields"} marked in red below.
        </div>
      )}

      {cameraOpen && (
        <CameraCapture
          onClose={() => setCameraOpen(false)}
          onCapture={(dataUrl) => {
            setPhoto({ kind: "new", dataUrl });
            setCameraOpen(false);
          }}
        />
      )}

      {/* ---------------- Personal information ---------------- */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-bold text-slate-900">Personal Information</h2>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[200px_1fr]">
          {/* Photo */}
          <div className="flex flex-col items-center gap-3">
            <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-slate-300 bg-slate-50 text-slate-400">
              {previewUrl ? (
                <img src={previewUrl} alt="Teacher" className="h-full w-full object-cover" />
              ) : hasSavedPhoto && initial ? (
                <div className="scale-[2]">
                  <TeacherAvatar teacher={initial} size="lg" />
                </div>
              ) : (
                <User size={44} />
              )}
            </div>
            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Camera size={16} />
              {previewUrl || hasSavedPhoto ? "Retake photo" : "Take photo"}
            </button>
            {(previewUrl || hasSavedPhoto) && (
              <button
                type="button"
                onClick={() => setPhoto(initial?.photo_id ? { kind: "remove" } : { kind: "keep" })}
                className="text-xs font-semibold text-red-600 hover:underline"
              >
                Remove photo
              </button>
            )}
            <p className="text-center text-xs text-slate-400">Taken with the laptop or phone camera</p>
          </div>

          {/* Details */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Field label="First name" required error={errors.firstName}>
              <input value={form.firstName} onChange={(e) => set("firstName", e.target.value)} placeholder="e.g. Rahul" className={inputStyle} />
            </Field>
            <Field label="Last name" required error={errors.lastName}>
              <input value={form.lastName} onChange={(e) => set("lastName", e.target.value)} placeholder="e.g. Sharma" className={inputStyle} />
            </Field>
            <Field label="Gender" required>
              <select value={form.gender} onChange={(e) => set("gender", e.target.value as TeacherGender)} className={inputStyle}>
                {options.genders.map((g) => (
                  <option key={g.value} value={g.value}>{g.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Date of birth" required error={errors.dob}>
              <input type="date" value={form.dob} max={todayIso()} onChange={(e) => set("dob", e.target.value)} className={inputStyle} />
            </Field>
            <Field label="Blood group">
              <select value={form.bloodGroup} onChange={(e) => set("bloodGroup", e.target.value)} className={inputStyle}>
                <option value="">Select</option>
                {options.blood_groups.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </Field>
          </div>
        </div>
      </section>

      {/* ---------------- Contact details ---------------- */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-bold text-slate-900">Contact Details</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Field label="Phone number" required error={errors.phone}>
            <input value={form.phone} maxLength={10} inputMode="numeric" onChange={(e) => set("phone", e.target.value.replace(/\D/g, ""))} placeholder="10 digit mobile number" className={inputStyle} />
          </Field>
          <Field label="Email address" required error={errors.email}>
            <input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="name@yourschool.com" className={inputStyle} />
          </Field>
          <div className="sm:col-span-2 xl:col-span-3">
            <Field label="Address">
              <input value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="House no., street, area" className={inputStyle} />
            </Field>
          </div>
          <Field label="City">
            <input value={form.city} onChange={(e) => set("city", e.target.value)} className={inputStyle} />
          </Field>
          <Field label="State">
            <input value={form.state} onChange={(e) => set("state", e.target.value)} className={inputStyle} />
          </Field>
          <Field label="PIN code" error={errors.pincode}>
            <input value={form.pincode} maxLength={6} inputMode="numeric" onChange={(e) => set("pincode", e.target.value.replace(/\D/g, ""))} className={inputStyle} />
          </Field>
          <Field label="Emergency contact phone" error={errors.emergencyPhone}>
            <input value={form.emergencyPhone} maxLength={10} inputMode="numeric" onChange={(e) => set("emergencyPhone", e.target.value.replace(/\D/g, ""))} className={inputStyle} />
          </Field>
        </div>
      </section>

      {/* ---------------- Professional details ---------------- */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-bold text-slate-900">Professional Details</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Field label="Employee ID">
            <input
              value={initial ? initial.employee_id : "Generated on save (T001, T002...)"}
              disabled
              className={`${inputStyle} bg-slate-100 text-slate-500`}
            />
          </Field>
          <Field label="Designation" required error={errors.designation}>
            <OptionSelect
              category="designation"
              value={form.designation}
              options={options.designations}
              onChange={(v) => set("designation", v)}
              onOptionAdded={onOptionAdded}
            />
          </Field>
          <Field label="Department" required error={errors.department}>
            <OptionSelect
              category="department"
              value={form.department}
              options={options.departments}
              onChange={(v) => set("department", v)}
              onOptionAdded={onOptionAdded}
            />
          </Field>
          <Field label="Highest qualification" required error={errors.qualification}>
            <OptionSelect
              category="qualification"
              value={form.qualification}
              options={options.qualifications}
              onChange={(v) => set("qualification", v)}
              onOptionAdded={onOptionAdded}
            />
          </Field>
          <Field label="Experience (years)" required error={errors.experience}>
            <input type="number" min={0} max={50} step="0.5" value={form.experience} onChange={(e) => set("experience", e.target.value)} className={inputStyle} />
          </Field>
          <Field label="Joining date" required error={errors.joiningDate}>
            <input type="date" value={form.joiningDate} max={todayIso()} onChange={(e) => set("joiningDate", e.target.value)} className={inputStyle} />
          </Field>
          <Field label="Employment type">
            <select value={form.employmentType} onChange={(e) => set("employmentType", e.target.value as EmploymentType)} className={inputStyle}>
              {options.employment_types.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Class teacher of" error={errors.classTeacherSectionId}>
            <select value={form.classTeacherSectionId} onChange={(e) => set("classTeacherSectionId", e.target.value)} className={inputStyle}>
              <option value="">Not a class teacher</option>
              {classes.map((c) =>
                c.sections.map((s) => {
                  const taken = s.class_teacher_staff_id && s.class_teacher_staff_id !== initial?.id;
                  return (
                    <option key={s.id} value={s.id}>
                      Class {c.name}-{s.name}
                      {s.student_count !== null
                        ? ` (${s.student_count} ${s.student_count === 1 ? "student" : "students"})`
                        : ""}
                      {taken ? ` - now: ${s.class_teacher_name ?? "another teacher"}, will be replaced` : ""}
                    </option>
                  );
                })
              )}
            </select>
            {classes.every((c) => c.sections.length === 0) ? (
              <p className="mt-1 text-xs text-slate-400">
                This school has no active classes/sections in the database yet.
              </p>
            ) : options.current_academic_year ? (
              <p className="mt-1 text-xs text-slate-400">
                Student counts are for {options.current_academic_year}.
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-400">
                No current academic year is set, so student counts are not shown.
              </p>
            )}
          </Field>
          <Field label="Status" required>
            <select value={form.status} onChange={(e) => set("status", e.target.value as TeacherStatus)} className={inputStyle}>
              {options.statuses.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </Field>
        </div>

        {/* Subjects as selectable chips (from the school's subjects table) */}
        <div className="mt-5">
          <Field label="Subjects taught" required error={errors.subjects}>
            <div className="flex flex-wrap gap-2">
              {subjectChips.map((s) => {
                const active = form.subjects.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleSubject(s)}
                    className={`rounded-full border px-4 py-1.5 text-sm font-medium transition ${
                      active
                        ? "border-indigo-600 bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                    }`}
                  >
                    {s}
                  </button>
                );
              })}
              {!addingSubject && (
                <button
                  type="button"
                  onClick={() => setAddingSubject(true)}
                  className="rounded-full border border-dashed border-slate-300 px-4 py-1.5 text-sm font-medium text-slate-600 hover:border-indigo-300 hover:bg-indigo-50"
                >
                  + Add subject
                </button>
              )}
            </div>
            {subjectChips.length === 0 && !addingSubject && (
              <p className="mt-2 text-xs text-slate-400">
                This school has no subjects yet. Click "+ Add subject" to create one.
              </p>
            )}
            {addingSubject && (
              <AddOptionInline
                category="subject"
                placeholder="New subject, e.g. Mathematics"
                onCancel={() => setAddingSubject(false)}
                onAdded={(name) => {
                  setAddingSubject(false);
                  onOptionAdded("subject", name);
                  if (!form.subjects.includes(name)) set("subjects", [...form.subjects, name]);
                }}
              />
            )}
          </Field>
        </div>

        {!isEdit && (
          <p className="mt-5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
            A login account is created automatically: username = Employee ID, with a generated
            password that is shown once after saving.
          </p>
        )}
      </section>

      {/* ---------------- Bottom buttons ---------------- */}
      <div className="flex flex-col-reverse justify-end gap-2 pb-2 sm:flex-row sm:gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="inline-flex h-11 w-full items-center justify-center rounded-lg border border-slate-200 bg-white px-5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 sm:w-auto"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-5 text-sm font-medium text-white transition hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {saving && <DotsLoader size="sm" tone="inherit" decorative />}
          {saveLabel}
        </button>
      </div>
    </form>
  );
}

// =====================================================================
// Page: teacher list (and the form above when adding or editing)
// =====================================================================
const PAGE_SIZES = [5, 10, 25, 50];
const filterStyle =
  "h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10";

type Notice = { kind: "success" | "error"; text: string } | null;

export default function Teachers() {
  // ?add=1 in the address opens the Add Teacher form (used by the dashboard quick action)
  const [searchParams, setSearchParams] = useSearchParams();
  const isAdding = searchParams.get("add") === "1";

  const [result, setResult] = useState<TeacherListResult | null>(null);
  // Which request the shown result/error belongs to (loading = not the current one yet)
  const [settled, setSettled] = useState<{ key: string; error: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Dropdown data from the backend (designations, subjects, classes, ...)
  const [options, setOptions] = useState<TeacherFormOptions | null>(null);
  const [optionsError, setOptionsError] = useState("");
  const [optionsKey, setOptionsKey] = useState(0);

  const [editing, setEditing] = useState<ApiTeacher | null>(null);
  const [viewing, setViewing] = useState<ApiTeacher | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [credentials, setCredentials] = useState<{ name: string; value: TeacherCredentials } | null>(null);
  const [busy, setBusy] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [designationFilter, setDesignationFilter] = useState("");
  const [genderFilter, setGenderFilter] = useState<TeacherGender | "">("");
  const [statusFilter, setStatusFilter] = useState<TeacherStatus | "">("");

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const showForm = isAdding || editing !== null;

  // Wait until typing stops before searching
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      subject: subjectFilter || undefined,
      designation: designationFilter || undefined,
      gender: genderFilter || undefined,
      status: statusFilter || undefined,
    }),
    [debouncedSearch, subjectFilter, designationFilter, genderFilter, statusFilter]
  );

  // Load teachers from the backend
  const requestKey = JSON.stringify({ filters, page, pageSize, reloadKey });

  useEffect(() => {
    let active = true;

    getTeachers({ ...filters, page, limit: pageSize })
      .then((data) => {
        if (!active) return;
        setResult(data);
        setSettled({ key: requestKey, error: "" });
        // Went past the last page (e.g. after a delete): go back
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

  // Load all dropdown values (again whenever optionsKey changes)
  useEffect(() => {
    let active = true;

    getTeacherFormOptions()
      .then((data) => {
        if (!active) return;
        setOptions(data);
        setOptionsError("");
      })
      .catch((error) => {
        if (active) setOptionsError(errorMessage(error));
      });

    return () => {
      active = false;
    };
  }, [optionsKey]);

  const reloadOptions = useCallback(() => setOptionsKey((k) => k + 1), []);

  // A value added from the form shows up at once, then the list is refreshed
  const handleOptionAdded = useCallback(
    (category: OptionCategory, name: string) => {
      setOptions((prev) => {
        if (!prev) return prev;
        const add = (list: NamedOption[]) =>
          list.some((o) => o.name === name) ? list : [...list, { id: name, name }];
        switch (category) {
          case "designation":
            return { ...prev, designations: add(prev.designations) };
          case "department":
            return { ...prev, departments: add(prev.departments) };
          case "qualification":
            return { ...prev, qualifications: add(prev.qualifications) };
          case "subject":
            return prev.subjects.some((s) => s.name === name)
              ? prev
              : { ...prev, subjects: [...prev.subjects, { id: name, code: "", name }] };
        }
      });
      reloadOptions();
    },
    [reloadOptions]
  );

  const reload = () => setReloadKey((k) => k + 1);

  function openAdd() {
    setEditing(null);
    setNotice(null);
    reloadOptions();
    setSearchParams({ add: "1" });
  }

  function openEdit(t: ApiTeacher) {
    setNotice(null);
    setViewing(null);
    reloadOptions();
    setEditing(t);
  }

  function closeForm() {
    setEditing(null);
    setSearchParams({});
  }

  function handleSaved(teacher: ApiTeacher, newCredentials: TeacherCredentials | null) {
    const name = fullName(teacher);
    if (newCredentials) {
      setCredentials({ name, value: newCredentials });
      setNotice({ kind: "success", text: `${name} (${teacher.employee_id}) was added successfully` });
      setPage(1);
    } else {
      setNotice({ kind: "success", text: `${name} was updated successfully` });
    }
    closeForm();
    reload();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(t: ApiTeacher) {
    if (!window.confirm(`Delete ${fullName(t)} (${t.employee_id})? Their login will also be removed. This cannot be undone.`)) return;
    setBusy(true);
    try {
      await deleteTeacher(t.id);
      setNotice({ kind: "success", text: `${fullName(t)} was deleted` });
      reload();
    } catch (error) {
      setNotice({ kind: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function handleResetPassword(t: ApiTeacher) {
    if (!window.confirm(`Create a new password for ${fullName(t)}? The old password will stop working.`)) return;
    setBusy(true);
    try {
      const value = await resetTeacherPassword(t.id);
      setCredentials({ name: fullName(t), value });
      setViewing(null);
      setNotice(null);
    } catch (error) {
      setNotice({ kind: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function clearFilters() {
    setSearch("");
    setDebouncedSearch("");
    setSubjectFilter("");
    setDesignationFilter("");
    setGenderFilter("");
    setStatusFilter("");
    setPage(1);
  }

  // ---------- Form view ----------
  if (showForm) {
    if (!options) {
      return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-sm">
          {optionsError ? (
            <>
              <p className="text-red-600">Could not load form options: {optionsError}</p>
              <div className="flex gap-2">
                <button onClick={reloadOptions} className="rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2 font-semibold text-white">
                  Retry
                </button>
                <button onClick={closeForm} className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-700">
                  Back
                </button>
              </div>
            </>
          ) : (
            <DotsLoader block label="Loading form" />
          )}
        </div>
      );
    }

    return (
      <TeacherForm
        key={editing?.id ?? "new"}
        initial={editing}
        options={options}
        onOptionAdded={handleOptionAdded}
        onSaved={handleSaved}
        onCancel={closeForm}
      />
    );
  }

  // ---------- List view ----------
  // One loader for the whole page until the first data arrives
  // (so the cards never show 0 while the API is still loading)
  if (!result && !loadError) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading teachers" />
      </div>
    );
  }

  const teachers = result?.teachers ?? [];
  const totalItems = result?.pagination.total ?? 0;
  const totalPages = result?.pagination.totalPages ?? 1;

  const hasFilters =
    search !== "" || subjectFilter !== "" || designationFilter !== "" || genderFilter !== "" || statusFilter !== "";

  const stats = [
    { label: "Total Teachers", value: result?.stats.total ?? 0, icon: Users, tile: "bg-indigo-50 text-indigo-600" },
    { label: "Active Teachers", value: result?.stats.active ?? 0, icon: UserCheck, tile: "bg-emerald-50 text-emerald-600" },
    { label: "Male Teachers", value: result?.stats.male ?? 0, icon: User, tile: "bg-sky-50 text-sky-600" },
    { label: "Female Teachers", value: result?.stats.female ?? 0, icon: UserPlus, tile: "bg-violet-50 text-violet-600" },
  ];

  const subjectFilterOptions = options?.subjects.map((s) => s.name) ?? [];
  const designationFilterOptions = options?.designations.map((d) => d.name) ?? [];

  // Downloads all teachers matching the filters as a CSV file (opens in Excel)
  async function handleExport() {
    setBusy(true);
    try {
      const all = await getAllTeachers(filters);
      const header = [
        "Employee ID", "Name", "Username", "Gender", "Phone", "Email", "Designation", "Department",
        "Subjects", "Qualification", "Experience (years)", "Joining Date", "Employment Type",
        "Class Teacher Of", "Status",
      ];

      const rows = all.map((t) => [
        t.employee_id, fullName(t), t.login?.username ?? "", label(options?.genders, t.gender), t.phone ?? "",
        t.email ?? "", t.designation ?? "", t.department ?? "", t.subjects.join("; "),
        t.qualification ?? "", t.experience_years ?? "", t.joining_date ?? "",
        label(options?.employment_types, t.employment_type), classTeacherLabel(t), label(options?.statuses, t.status),
      ]);

      const csv = [header, ...rows]
        .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
        .join("\n");

      const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "teachers.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setNotice({ kind: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  // Prints only the teacher table (not the sidebar and header)
  async function handlePrint() {
    // Open the window first so pop-up blockers allow it
    const win = window.open("", "_blank", "width=1000,height=700");
    if (!win) {
      alert("Please allow pop-ups to print");
      return;
    }

    setBusy(true);
    try {
      const all = await getAllTeachers(filters);
      const rows = all
        .map(
          (t) => `<tr>
          <td>${escapeHtml(t.employee_id)}</td>
          <td>${escapeHtml(fullName(t))}</td>
          <td>${escapeHtml(t.subjects.join(", "))}</td>
          <td>${escapeHtml(t.designation ?? "")}</td>
          <td>${escapeHtml(t.phone ?? "")}</td>
          <td>${escapeHtml(label(options?.statuses, t.status))}</td>
        </tr>`
        )
        .join("");

      win.document.write(`<html><head><title>Teachers</title>
      <style>
        body{font-family:sans-serif;padding:16px;color:#111}
        h1{font-size:20px;margin:0 0 12px}
        table{width:100%;border-collapse:collapse;font-size:13px}
        th,td{border:1px solid #ccc;padding:6px 8px;text-align:left}
        th{background:#f3f4f6}
      </style></head><body>
      <h1>Teacher Directory (${all.length})</h1>
      <table><thead><tr>
        <th>Employee ID</th><th>Name</th><th>Subjects</th><th>Designation</th><th>Phone</th><th>Status</th>
      </tr></thead><tbody>${rows}</tbody></table></body></html>`);
      win.document.close();
      win.focus();
      win.print();
    } catch (error) {
      win.close();
      setNotice({ kind: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  const actionButton =
    "flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 text-sm font-semibold text-white disabled:opacity-60";

  return (
    <div className="min-h-screen space-y-6 bg-gray-50 p-4 sm:p-6">
      {/* ---------------- Page heading ---------------- */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-sm text-slate-500">School Management / Teachers</p>
          <h1 className="mt-1 text-3xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">Teacher Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage teacher records, qualifications, subjects, classes and logins in one place.
          </p>
        </div>
        {/* Desktop actions: all buttons in one row */}
        <div className="hidden shrink-0 items-center justify-end gap-3 lg:flex">
          <button onClick={handleExport} disabled={busy} className={`${actionButton} px-4`}>
            <Download size={18} />
            Export CSV
          </button>
          <button onClick={handlePrint} disabled={busy} className={`${actionButton} px-4`}>
            <Printer size={18} />
            Print
          </button>
          <button onClick={openAdd} className={`${actionButton} px-5`}>
            <Plus size={18} />
            Add Teacher
          </button>
        </div>

        {/* Small-screen actions: Export and Print together, Add Teacher below */}
        <div className="flex w-full flex-col items-end gap-2 lg:hidden">
          <div className="flex w-full justify-end gap-2 sm:w-auto sm:gap-3">
            <button onClick={handleExport} disabled={busy} className={`${actionButton} px-3`}>
              <Download size={18} />
              Export CSV
            </button>
            <button onClick={handlePrint} disabled={busy} className={`${actionButton} px-3`}>
              <Printer size={18} />
              Print
            </button>
          </div>
          <button onClick={openAdd} className={`${actionButton} px-5`}>
            <Plus size={18} />
            Add Teacher
          </button>
        </div>
      </div>

      {/* Login details after adding a teacher / resetting a password */}
      {credentials && (
        <CredentialsBox
          name={credentials.name}
          credentials={credentials.value}
          onClose={() => setCredentials(null)}
        />
      )}

      {/* Success / error message */}
      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
            notice.kind === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} aria-label="Dismiss" className="opacity-70 hover:opacity-100">
            <X size={18} />
          </button>
        </div>
      )}

      {/* ---------------- Stat cards ---------------- */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label: statLabel, value, icon: Icon, tile }) => (
          <div
            key={statLabel}
            className={`${statCardClass} flex items-center justify-between`}
          >
          <StatGlow tone={tile} />
            <div>
              <div className="text-[15px] text-slate-500">{statLabel}</div>
              <div className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{value}</div>
            </div>
            <div className={`${statChip(tile)} h-11 w-11`}>
              <Icon size={20} />
            </div>
          </div>
        ))}
      </div>

      {/* ---------------- Directory ---------------- */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Filter size={20} className="text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-900">Teacher Directory</h2>
            <span className="text-sm text-slate-500">({totalItems} results)</span>
          </div>

          {/* Search and filters */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[1.6fr_1fr_1fr_1fr_1fr_auto]">
            <div className="relative">
              <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Name, employee ID, phone or email"
                className={`${filterStyle} w-full pl-10`}
              />
            </div>

            <select value={subjectFilter} onChange={(e) => { setSubjectFilter(e.target.value); setPage(1); }} className={filterStyle}>
              <option value="">All Subjects</option>
              {subjectFilterOptions.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <select value={designationFilter} onChange={(e) => { setDesignationFilter(e.target.value); setPage(1); }} className={filterStyle}>
              <option value="">All Designations</option>
              {designationFilterOptions.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            <select value={genderFilter} onChange={(e) => { setGenderFilter(e.target.value as TeacherGender | ""); setPage(1); }} className={filterStyle}>
              <option value="">All Genders</option>
              {(options?.genders ?? []).map((g) => (
                <option key={g.value} value={g.value}>{g.label}</option>
              ))}
            </select>

            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value as TeacherStatus | ""); setPage(1); }} className={filterStyle}>
              <option value="">All Statuses</option>
              {(options?.statuses ?? []).map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>

            <button
              onClick={clearFilters}
              disabled={!hasFilters}
              className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
            >
              <X size={16} />
              Clear Filters
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto border-t border-slate-200">
          <table className="w-full min-w-[900px] text-left text-sm text-slate-800">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-5 py-3">Employee ID</th>
                <th className="px-5 py-3">Teacher</th>
                <th className="px-5 py-3">Subjects</th>
                <th className="px-5 py-3">Designation</th>
                <th className="px-5 py-3">Class Teacher</th>
                <th className="px-5 py-3">Phone</th>
                <th className="px-5 py-3">Joined</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {teachers.map((t) => (
                <tr key={t.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-5 py-3.5 text-slate-500">{t.employee_id}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <TeacherAvatar teacher={t} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-900">{fullName(t)}</div>
                        <div className="truncate text-xs text-slate-500">{t.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    {t.subjects.slice(0, 2).join(", ")}
                    {t.subjects.length > 2 && (
                      <span className="ml-1 text-xs text-slate-500">+{t.subjects.length - 2}</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">{t.designation ?? "-"}</td>
                  <td className="px-5 py-3.5">{classTeacherLabel(t)}</td>
                  <td className="px-5 py-3.5">{t.phone ?? "-"}</td>
                  <td className="px-5 py-3.5">{formatDate(t.joining_date)}</td>
                  <td className="px-5 py-3.5">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusColor[t.status] ?? statusColor.inactive}`}>
                      {label(options?.statuses, t.status)}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <ActionButtons
                      onView={() => setViewing(t)}
                      onEdit={() => openEdit(t)}
                      onDelete={() => handleDelete(t)}
                      showDelete={true}
                      viewTitle={`View ${fullName(t)}`}
                      editTitle={`Edit ${fullName(t)}`}
                      deleteTitle={`Delete ${fullName(t)}`}
                    />
                  </td>
                </tr>
              ))}
              {!loading && loadError && (
                <tr>
                  <td colSpan={9} className="px-5 py-12 text-center">
                    <p className="text-red-600">{loadError}</p>
                    <button onClick={reload} className="mt-3 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2 text-sm font-semibold text-white">
                      Retry
                    </button>
                  </td>
                </tr>
              )}
              {!loading && !loadError && teachers.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-5 py-12 text-center text-slate-500">
                    {hasFilters ? "No teachers match your filters." : "No teachers added yet. Click Add Teacher to start."}
                  </td>
                </tr>
              )}
              {loading && teachers.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-5 py-4">
                    <DotsLoader block label="Loading teachers" />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={Math.min(page, totalPages)}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          pageSizes={PAGE_SIZES}
          itemLabel="teachers"
        />
      </div>

      {/* ---------------- View details popup ---------------- */}
      {viewing && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setViewing(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-[640px] overflow-y-auto rounded-2xl bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-bold text-slate-900">Teacher Details</h2>
              <button
                onClick={() => setViewing(null)}
                aria-label="Close"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={22} />
              </button>
            </div>
            <div className="px-6 py-5">
              <div className="mb-5 flex items-center gap-4">
                <TeacherAvatar teacher={viewing} size="lg" />
                <div>
                  <div className="text-lg font-bold text-slate-900">{fullName(viewing)}</div>
                  <div className="text-sm text-slate-500">
                    {viewing.employee_id} · {viewing.designation ?? "-"}
                  </div>
                  <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor[viewing.status] ?? statusColor.inactive}`}>
                    {label(options?.statuses, viewing.status)}
                  </span>
                </div>
              </div>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
                {[
                  ["Login username", viewing.login?.username ?? "No login account"],
                  ["Last login", viewing.login?.last_login_at ? new Date(viewing.login.last_login_at).toLocaleString("en-IN") : "Never"],
                  ["Gender", label(options?.genders, viewing.gender)],
                  ["Date of birth", formatDate(viewing.date_of_birth)],
                  ["Blood group", viewing.blood_group || "-"],
                  ["Phone", viewing.phone || "-"],
                  ["Email", viewing.email || "-"],
                  ["Department", viewing.department || "-"],
                  ["Subjects", viewing.subjects.join(", ") || "-"],
                  ["Qualification", viewing.qualification || "-"],
                  ["Experience", viewing.experience_years != null ? `${viewing.experience_years} years` : "-"],
                  ["Joining date", formatDate(viewing.joining_date)],
                  ["Employment type", label(options?.employment_types, viewing.employment_type)],
                  ["Class teacher of", classTeacherLabel(viewing)],
                  [
                    "Address",
                    [viewing.address, viewing.city, viewing.state, viewing.postal_code].filter(Boolean).join(", ") || "-",
                  ],
                  [
                    "Emergency contact",
                    viewing.emergency_contact_name || viewing.emergency_contact_phone
                      ? `${viewing.emergency_contact_name ?? ""} ${viewing.emergency_contact_phone ?? ""}`.trim()
                      : "-",
                  ],
                ].map(([itemLabel, value]) => (
                  <div key={itemLabel}>
                    <dt className="text-xs font-semibold uppercase text-slate-500">{itemLabel}</dt>
                    <dd className="mt-0.5 font-medium text-slate-900">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 px-6 py-4">
              {viewing.login && (
                <button
                  onClick={() => handleResetPassword(viewing)}
                  disabled={busy}
                  className="mr-auto flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  <KeyRound size={16} />
                  Reset password
                </button>
              )}
              <button
                onClick={() => setViewing(null)}
                className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                onClick={() => openEdit(viewing)}
                className="h-10 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 text-sm font-semibold text-white hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30"
              >
                Edit Teacher
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
