// ======================================================================
// ADD STAFF feature (non-teaching staff: accountant, librarian, driver...)
// All files of this feature:
//   Frontend page : frontend/src/pages/admin/addStaff.tsx      (route /admin/add-staff)
//   Frontend API  : frontend/api/addStaffApi.ts
//   Backend route : backend/src/routes/addStaff.routes.ts (API /api/admin/add-staff)
//   Controller    : backend/src/controllers/admin/addStaff.controller.ts
//   Service       : backend/src/services/addStaff.service.ts
//   Validation    : backend/src/validations/addStaff.validation.ts
// ======================================================================

// src/pages/admin/addStaff.tsx
// Admin > Staff: non-teaching staff (accountant, librarian, driver, peon, ...).
// List, add, edit, view, reset password, delete.
//
// Data is saved in the backend (/api/admin/add-staff):
//   staff               -> staff record (staff_type "non_teaching", ID S001...)
//   users + user_roles  -> login account, only for roles with a dashboard
//                          (Accountant -> accountant dashboard, Librarian -> library dashboard)
//   file_assets         -> photo (optional)

import DotsLoader from "../../components/common/DotsLoader";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import Pagination from "../../components/common/Pagination";
import ActionButtons from "../../components/common/ActionButtons";
import CameraCapture from "../../components/common/cameraCapture";
import {
  addStaffRole,
  createStaff,
  deleteStaff,
  fetchStaffPhoto,
  getAllStaff,
  getStaffFormOptions,
  getStaffList,
  resetStaffPassword,
  updateStaff,
} from "../../../api/admin/addStaffApi";
import type {
  ApiStaff,
  Option,
  StaffCredentials,
  StaffFormOptions,
  StaffGender,
  StaffInput,
  StaffListResult,
  StaffRole,
  StaffStatus,
} from "../../../api/admin/addStaffApi";
import {
  Camera,
  Copy,
  Download,
  Filter,
  KeyRound,
  Plus,
  Search,
  User,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";
import { statCardClass, statChip } from "../../components/admin/statCardStyles";
import { StatGlow } from "../../components/admin/StatGlow";

// Display label for a value, e.g. "on_leave" -> "On Leave"
const label = <T extends string>(list: Option<T>[] | undefined, value: T | null | undefined) =>
  list?.find((o) => o.value === value)?.label ?? value ?? "-";

// =====================================================================
// Form state
// =====================================================================
type PhotoState =
  | { kind: "keep" }
  | { kind: "new"; dataUrl: string }
  | { kind: "remove" };

type FormState = {
  staffRole: StaffRole | "";
  firstName: string;
  lastName: string;
  gender: StaffGender | "";
  dob: string;
  bloodGroup: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  emergencyPhone: string;
  department: string;
  qualification: string;
  joiningDate: string;
  status: StaffStatus | "";
};

function emptyForm(options: StaffFormOptions, role: StaffRole | ""): FormState {
  return {
    staffRole: role,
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
    department: "",
    qualification: "",
    joiningDate: "",
    status: options.statuses[0]?.value ?? "",
  };
}

function formFromStaff(s: ApiStaff): FormState {
  return {
    staffRole: s.staff_role,
    firstName: s.first_name,
    lastName: s.last_name,
    gender: s.gender ?? "",
    dob: s.date_of_birth ?? "",
    bloodGroup: s.blood_group ?? "",
    phone: s.phone ?? "",
    email: s.email ?? "",
    address: s.address ?? "",
    city: s.city ?? "",
    state: s.state ?? "",
    pincode: s.postal_code ?? "",
    emergencyPhone: s.emergency_contact_phone ?? "",
    department: s.department ?? "",
    qualification: s.qualification ?? "",
    joiningDate: s.joining_date ?? "",
    status: s.status,
  };
}

function toInput(form: FormState): StaffInput {
  const orNull = (v: string) => (v.trim() === "" ? null : v.trim());
  return {
    first_name: form.firstName.trim(),
    last_name: orNull(form.lastName),
    gender: form.gender as StaffGender,
    date_of_birth: form.dob,
    blood_group: orNull(form.bloodGroup),
    phone: form.phone.trim(),
    email: orNull(form.email.toLowerCase()),
    address: orNull(form.address),
    city: orNull(form.city),
    state: orNull(form.state),
    postal_code: orNull(form.pincode),
    emergency_contact_phone: orNull(form.emergencyPhone),
    department: orNull(form.department),
    qualification: orNull(form.qualification),
    joining_date: form.joiningDate,
    status: form.status as StaffStatus,
  };
}

// =====================================================================
// Helpers
// =====================================================================
function fullName(s: { first_name: string; last_name: string }): string {
  return `${s.first_name} ${s.last_name}`.trim();
}

function initials(s: { first_name: string; last_name: string }): string {
  return (s.first_name.charAt(0) + s.last_name.charAt(0)).toUpperCase();
}

// Role name shown in the table, e.g. "Accountant", "Driver"
function jobTitle(s: ApiStaff): string {
  return s.staff_role_label;
}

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

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function getSchoolCode(): string {
  try {
    const user = JSON.parse(localStorage.getItem("logged_in_user") || "{}");
    return user.schoolCode || "-";
  } catch {
    return "-";
  }
}

// Only these two roles have a dashboard (and so a login)
const DASHBOARD_NAME: Record<string, string | undefined> = {
  accountant: "Accountant dashboard",
  librarian: "Library dashboard",
};

const statusColor: Record<StaffStatus, string> = {
  active: "bg-emerald-100 text-emerald-700",
  inactive: "bg-slate-200 text-slate-600",
  on_leave: "bg-yellow-100 text-yellow-700",
};

const inputStyle =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10";

function Field({
  label: fieldLabel,
  required,
  error,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-[13px] font-semibold text-slate-700">
        {fieldLabel}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {children}
      {error ? (
        <p className="mt-1 text-xs font-medium text-red-600">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>
      )}
    </div>
  );
}

// =====================================================================
// Photo (loaded with the login token, cached per photo id)
// =====================================================================
const photoCache = new Map<string, Promise<string | null>>();

function loadPhotoUrl(staffId: string, photoId: string): Promise<string | null> {
  let cached = photoCache.get(photoId);
  if (!cached) {
    cached = fetchStaffPhoto(staffId)
      .then((blob) => (blob ? URL.createObjectURL(blob) : null))
      .catch(() => null);
    photoCache.set(photoId, cached);
  }
  return cached;
}

function StaffAvatar({ staff, size }: { staff: ApiStaff; size: "sm" | "lg" }) {
  const [loaded, setLoaded] = useState<{ photoId: string; url: string | null } | null>(null);
  const box = size === "sm" ? "h-10 w-10 text-sm" : "h-16 w-16 text-xl";

  useEffect(() => {
    const photoId = staff.photo_id;
    if (!photoId) return;

    let active = true;
    loadPhotoUrl(staff.id, photoId).then((u) => {
      if (active) setLoaded({ photoId, url: u });
    });
    return () => {
      active = false;
    };
  }, [staff.id, staff.photo_id]);

  const url = loaded && loaded.photoId === staff.photo_id ? loaded.url : null;

  if (url) {
    return <img src={url} alt={fullName(staff)} className={`${box} shrink-0 rounded-full object-cover`} />;
  }

  return (
    <div className={`flex ${box} shrink-0 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700`}>
      {initials(staff)}
    </div>
  );
}

// =====================================================================
// Login details box (shown once after adding / resetting password)
// =====================================================================
function CredentialsBox({
  name,
  dashboard,
  credentials,
  onClose,
}: {
  name: string;
  dashboard: string | null;
  credentials: StaffCredentials;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const schoolCode = getSchoolCode();
  const text =
    `School code: ${schoolCode}\nUsername: ${credentials.username}` +
    (credentials.password ? `\nPassword: ${credentials.password}` : "");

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
          <p className="font-semibold">
            Login details for {name}
            {dashboard ? ` (${dashboard})` : ""}
          </p>
          <p>
            School code: <span className="font-mono font-semibold">{schoolCode}</span>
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
            Share these with the staff member now. The password is shown only once and is stored encrypted.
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

// =====================================================================
// Add / Edit form (a full page)
// =====================================================================
type FormProps = {
  initial: ApiStaff | null;
  presetRole: StaffRole | "";
  options: StaffFormOptions;
  onRoleAdded: (name: string) => void;
  onSaved: (staff: ApiStaff, credentials: StaffCredentials | null) => void;
  onCancel: () => void;
};

const ADD_NEW_ROLE = "__add_new_role__";

// "+ Add new role" input: saves the role in the school's list in the database
function AddRoleInline({
  onAdded,
  onCancel,
}: {
  onAdded: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    const value = name.trim();
    if (!value) {
      setError("Enter a role name");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const saved = await addStaffRole(value);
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
          onChange={(e) => {
            setName(e.target.value);
            // Typing clears the old error (e.g. "Enter a role name")
            if (error) setError("");
          }}
          onKeyDown={(e) => {
            // Enter adds the role instead of submitting the whole form
            if (e.key === "Enter") {
              e.preventDefault();
              void save();
            }
            if (e.key === "Escape") onCancel();
          }}
          placeholder="New role, e.g. Driver"
          maxLength={100}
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

function StaffForm({ initial, presetRole, options, onRoleAdded, onSaved, onCancel }: FormProps) {
  const isEdit = initial !== null;
  const [form, setForm] = useState<FormState>(
    initial ? formFromStaff(initial) : emptyForm(options, presetRole)
  );
  const [photo, setPhoto] = useState<PhotoState>({ kind: "keep" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [cameraOpen, setCameraOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [addingRole, setAddingRole] = useState(false);

  const roleOption = options.staff_roles.find((r) => r.value === form.staffRole);
  const loginRoles = options.staff_roles.filter((r) => r.has_dashboard);
  const schoolRoles = options.staff_roles.filter((r) => !r.has_dashboard);
  // Edit: keep showing the saved role even if it was later removed from the list
  const savedRoleMissing = isEdit && form.staffRole !== "" && !roleOption;
  // Edit: a login exists only if it was created; Add: decided by the role
  const getsLogin = isEdit ? Boolean(initial?.login) : Boolean(roleOption?.has_dashboard);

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

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};

    if (!form.staffRole) e.staffRole = "Select a staff role";

    if (!form.firstName.trim()) e.firstName = "First name is required";

    if (!form.dob) e.dob = "Date of birth is required";
    else if (ageFrom(form.dob) < 18) e.dob = "Staff member must be at least 18 years old";

    if (!/^\d{10}$/.test(form.phone)) e.phone = "Phone number must be 10 digits";

    const email = form.email.trim();
    if (email && !/^\S+@\S+\.\S+$/.test(email)) e.email = "Enter a valid email address";
    else if (!email && getsLogin) e.email = "Email is required for staff who get a login";

    if (form.pincode && !/^\d{6}$/.test(form.pincode)) e.pincode = "PIN code must be 6 digits";
    if (form.emergencyPhone && !/^\d{10}$/.test(form.emergencyPhone))
      e.emergencyPhone = "Emergency contact number must be 10 digits";

    if (!form.gender) e.gender = "Select a gender";
    if (!form.status) e.status = "Select a status";

    if (!form.joiningDate) e.joiningDate = "Joining date is required";
    else if (form.joiningDate > todayIso()) e.joiningDate = "Joining date cannot be in the future";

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

    const input: StaffInput = toInput(form);
    if (photo.kind === "new") input.photo = photo.dataUrl;
    if (photo.kind === "remove") input.photo = null;

    setSaving(true);
    try {
      if (initial) {
        const saved = await updateStaff(initial.id, input);
        onSaved(saved, null);
      } else {
        const { staff, credentials } = await createStaff({
          ...input,
          staff_role: form.staffRole as StaffRole,
        });
        onSaved(staff, credentials);
      }
    } catch (error) {
      const message = errorMessage(error);
      const lower = message.toLowerCase();
      const field = lower.includes("email")
        ? "email"
        : lower.includes("phone number")
          ? "phone"
          : lower.includes("staff role")
            ? "staffRole"
            : null;

      setErrors(field ? { [field]: message, form: message } : { form: message });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  }

  const fieldErrorCount = Object.keys(errors).filter((k) => k !== "form").length;
  const previewUrl = photo.kind === "new" ? photo.dataUrl : null;
  const hasSavedPhoto = photo.kind === "keep" && Boolean(initial?.photo_id);
  const saveLabel = saving ? "Saving..." : isEdit ? "Save Changes" : "Save Staff";

  const buttons = (
    <>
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
    </>
  );

  return (
    <form onSubmit={handleSubmit} className="min-h-screen space-y-6 bg-gray-50 p-4 sm:p-6" noValidate>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm text-slate-500">
            School Management / Staff / {isEdit ? "Edit Staff" : "Add Staff"}
          </p>
          <h1 className="mt-1 text-3xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">{isEdit ? "Edit Staff" : "Add Staff"}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Fields marked with <span className="text-red-500">*</span> are required.
          </p>
        </div>
        <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
          {buttons}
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

      {/* ---------------- Role ---------------- */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-bold text-slate-900">Staff Role</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Field
            label="Role"
            required
            error={errors.staffRole}
            hint={isEdit ? "The role cannot be changed after the staff member is added." : undefined}
          >
            <select
              value={form.staffRole}
              disabled={isEdit}
              onChange={(e) => {
                if (e.target.value === ADD_NEW_ROLE) {
                  setAddingRole(true);
                  return;
                }
                set("staffRole", e.target.value as StaffRole);
              }}
              className={`${inputStyle} ${isEdit ? "bg-slate-100 text-slate-500" : ""}`}
            >
              <option value="">Select role</option>
              {savedRoleMissing && (
                <option value={form.staffRole}>{initial?.staff_role_label ?? form.staffRole}</option>
              )}
              <optgroup label="With dashboard login">
                {loginRoles.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </optgroup>
              <optgroup label="Other staff (this school's roles)">
                {schoolRoles.map((r) => (
                  <option key={r.id ?? r.value} value={r.value}>{r.label}</option>
                ))}
                <option value={ADD_NEW_ROLE}>+ Add new role...</option>
              </optgroup>
            </select>
            {addingRole && (
              <AddRoleInline
                onCancel={() => setAddingRole(false)}
                onAdded={(name) => {
                  setAddingRole(false);
                  onRoleAdded(name);
                  set("staffRole", name);
                }}
              />
            )}
            {!isEdit && !addingRole && schoolRoles.length === 0 && (
              <p className="mt-1 text-xs text-slate-400">
                No other roles yet. Choose "+ Add new role..." to add Driver, Peon, Cook, etc.
              </p>
            )}
          </Field>
          <Field label="Employee ID">
            <input
              value={initial ? initial.employee_id : "Generated on save (S001, S002...)"}
              disabled
              className={`${inputStyle} bg-slate-100 text-slate-500`}
            />
          </Field>
        </div>

        {form.staffRole && (
          <p
            className={`mt-4 rounded-lg px-3 py-2 text-xs ${
              getsLogin ? "bg-indigo-50 text-indigo-800" : "bg-slate-50 text-slate-500"
            }`}
          >
            {isEdit
              ? initial?.login
                ? `This staff member logs in with username ${initial.login.username}.`
                : "This role has no dashboard, so there is no login account."
              : getsLogin
                ? `A login account is created automatically for the ${
                    DASHBOARD_NAME[form.staffRole as StaffRole] ?? "dashboard"
                  }: username = Employee ID, with a generated password shown once after saving.`
                : "This role has no dashboard in the system, so only the staff record is saved (no login account)."}
          </p>
        )}
      </section>

      {/* ---------------- Personal information ---------------- */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-bold text-slate-900">Personal Information</h2>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[200px_1fr]">
          <div className="flex flex-col items-center gap-3">
            <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-slate-300 bg-slate-50 text-slate-400">
              {previewUrl ? (
                <img src={previewUrl} alt="Staff" className="h-full w-full object-cover" />
              ) : hasSavedPhoto && initial ? (
                <div className="scale-[2]">
                  <StaffAvatar staff={initial} size="lg" />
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
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Field label="First name" required error={errors.firstName}>
              <input value={form.firstName} onChange={(e) => set("firstName", e.target.value)} placeholder="e.g. Ramesh" className={inputStyle} />
            </Field>
            <Field label="Last name">
              <input value={form.lastName} onChange={(e) => set("lastName", e.target.value)} placeholder="e.g. Kumar" className={inputStyle} />
            </Field>
            <Field label="Gender" required error={errors.gender}>
              <select value={form.gender} onChange={(e) => set("gender", e.target.value as StaffGender)} className={inputStyle}>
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
          <Field label="Email address" required={getsLogin} error={errors.email}>
            <input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="name@example.com" className={inputStyle} />
          </Field>
          <div className="sm:col-span-2 xl:col-span-3">
            <Field label="Address">
              <input value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="House no., street, area" className={inputStyle} />
            </Field>
          </div>
          <Field label="State" error={errors.state}>
            <select value={form.state} onChange={(e) => set("state", e.target.value)} className={inputStyle}>
              <option value="">Select state</option>
              {options.states.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="City">
            <input value={form.city} onChange={(e) => set("city", e.target.value)} className={inputStyle} />
          </Field>
          <Field label="PIN code" error={errors.pincode}>
            <input value={form.pincode} maxLength={6} inputMode="numeric" onChange={(e) => set("pincode", e.target.value.replace(/\D/g, ""))} className={inputStyle} />
          </Field>
          <Field label="Emergency contact number" error={errors.emergencyPhone}>
            <input value={form.emergencyPhone} maxLength={10} inputMode="numeric" onChange={(e) => set("emergencyPhone", e.target.value.replace(/\D/g, ""))} placeholder="10 digit mobile number" className={inputStyle} />
          </Field>
        </div>
      </section>

      {/* ---------------- Employment details ---------------- */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-bold text-slate-900">Employment Details</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Field label="Department">
            <input value={form.department} onChange={(e) => set("department", e.target.value)} maxLength={100} placeholder="e.g. Administration, Transport" className={inputStyle} />
          </Field>
          <Field label="Qualification">
            <input value={form.qualification} onChange={(e) => set("qualification", e.target.value)} maxLength={200} placeholder="e.g. B.Com, 10th pass" className={inputStyle} />
          </Field>
          <Field label="Joining date" required error={errors.joiningDate}>
            <input type="date" value={form.joiningDate} max={todayIso()} onChange={(e) => set("joiningDate", e.target.value)} className={inputStyle} />
          </Field>
          <Field label="Status" required error={errors.status}>
            <select value={form.status} onChange={(e) => set("status", e.target.value as StaffStatus)} className={inputStyle}>
              {options.statuses.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </Field>
        </div>
      </section>

      <div className="flex flex-col-reverse justify-end gap-2 pb-2 sm:flex-row sm:gap-3">{buttons}</div>
    </form>
  );
}

// =====================================================================
// Page: staff list (and the form when adding or editing)
// =====================================================================
const PAGE_SIZES = [5, 10, 25, 50];
const filterStyle =
  "h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10";

type Notice = { kind: "success" | "error"; text: string } | null;

export default function AddStaff() {
  // ?add=1 opens the Add Staff form; ?add=1&role=accountant pre-selects a role
  const [searchParams, setSearchParams] = useSearchParams();
  const isAdding = searchParams.get("add") === "1";
  const presetRole = (searchParams.get("role") ?? "") as StaffRole | "";

  const [result, setResult] = useState<StaffListResult | null>(null);
  const [settled, setSettled] = useState<{ key: string; error: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [options, setOptions] = useState<StaffFormOptions | null>(null);
  const [optionsError, setOptionsError] = useState("");
  const [optionsKey, setOptionsKey] = useState(0);

  const [editing, setEditing] = useState<ApiStaff | null>(null);
  const [viewing, setViewing] = useState<ApiStaff | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [credentials, setCredentials] = useState<{
    name: string;
    dashboard: string | null;
    value: StaffCredentials;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<StaffRole | "">("");
  const [genderFilter, setGenderFilter] = useState<StaffGender | "">("");
  const [statusFilter, setStatusFilter] = useState<StaffStatus | "">("");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const showForm = isAdding || editing !== null;

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      staff_role: roleFilter || undefined,
      gender: genderFilter || undefined,
      status: statusFilter || undefined,
    }),
    [debouncedSearch, roleFilter, genderFilter, statusFilter]
  );

  const requestKey = JSON.stringify({ filters, page, pageSize, reloadKey });

  useEffect(() => {
    let active = true;

    getStaffList({ ...filters, page, limit: pageSize })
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

  useEffect(() => {
    let active = true;

    getStaffFormOptions()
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

  const reload = () => setReloadKey((k) => k + 1);

  // A role added from the form shows up at once, then the list is refreshed
  // from the database
  function handleRoleAdded(name: string) {
    setOptions((prev) => {
      if (!prev || prev.staff_roles.some((r) => r.value.toLowerCase() === name.toLowerCase())) return prev;
      return {
        ...prev,
        staff_roles: [...prev.staff_roles, { id: null, value: name, label: name, has_dashboard: false }],
      };
    });
    setOptionsKey((k) => k + 1);
  }

  function openAdd() {
    setEditing(null);
    setNotice(null);
    setSearchParams({ add: "1" });
  }

  function openEdit(s: ApiStaff) {
    setNotice(null);
    setViewing(null);
    setEditing(s);
  }

  function closeForm() {
    setEditing(null);
    setSearchParams({});
  }

  function handleSaved(staff: ApiStaff, newCredentials: StaffCredentials | null) {
    const name = fullName(staff);
    if (!editing) {
      if (newCredentials) {
        setCredentials({
          name,
          dashboard: DASHBOARD_NAME[staff.staff_role] ?? null,
          value: newCredentials,
        });
      }
      setNotice({ kind: "success", text: `${name} (${staff.employee_id}, ${jobTitle(staff)}) was added successfully` });
      setPage(1);
    } else {
      setNotice({ kind: "success", text: `${name} was updated successfully` });
    }
    closeForm();
    reload();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(s: ApiStaff) {
    const loginNote = s.login ? " Their login will also be removed." : "";
    if (!window.confirm(`Delete ${fullName(s)} (${s.employee_id})?${loginNote} This cannot be undone.`)) return;
    setBusy(true);
    try {
      await deleteStaff(s.id);
      setNotice({ kind: "success", text: `${fullName(s)} was deleted` });
      reload();
    } catch (error) {
      setNotice({ kind: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function handleResetPassword(s: ApiStaff) {
    if (!window.confirm(`Create a new password for ${fullName(s)}? The old password will stop working.`)) return;
    setBusy(true);
    try {
      const value = await resetStaffPassword(s.id);
      setCredentials({ name: fullName(s), dashboard: DASHBOARD_NAME[s.staff_role] ?? null, value });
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
    setRoleFilter("");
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
                <button onClick={() => setOptionsKey((k) => k + 1)} className="rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2 font-semibold text-white">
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

    const validPreset = options.staff_roles.some((r) => r.value === presetRole) ? presetRole : "";

    return (
      <StaffForm
        key={editing?.id ?? `new-${validPreset}`}
        initial={editing}
        presetRole={validPreset}
        options={options}
        onRoleAdded={handleRoleAdded}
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
        <DotsLoader block size="lg" label="Loading staff" />
      </div>
    );
  }

  const staffList = result?.staff ?? [];
  const totalItems = result?.pagination.total ?? 0;
  const totalPages = result?.pagination.totalPages ?? 1;

  const hasFilters = search !== "" || roleFilter !== "" || genderFilter !== "" || statusFilter !== "";

  const stats = [
    { label: "Total Staff", value: result?.stats.total ?? 0, icon: Users, tile: "bg-indigo-50 text-indigo-600" },
    { label: "Active Staff", value: result?.stats.active ?? 0, icon: UserCheck, tile: "bg-emerald-50 text-emerald-600" },
    { label: "With Dashboard Login", value: result?.stats.with_login ?? 0, icon: KeyRound, tile: "bg-sky-50 text-sky-600" },
    { label: "Inactive Staff", value: result?.stats.inactive ?? 0, icon: UserX, tile: "bg-slate-100 text-slate-600" },
  ];

  async function handleExport() {
    setBusy(true);
    try {
      const all = await getAllStaff(filters);
      const header = [
        "Employee ID", "Name", "Role", "Username", "Gender", "Phone", "Email",
        "Department", "Qualification", "Joining Date", "Status",
      ];
      const rows = all.map((s) => [
        s.employee_id, fullName(s), jobTitle(s), s.login?.username ?? "", label(options?.genders, s.gender),
        s.phone ?? "", s.email ?? "", s.department ?? "", s.qualification ?? "", s.joining_date ?? "",
        label(options?.statuses, s.status),
      ]);
      const csv = [header, ...rows]
        .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
        .join("\n");

      const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "staff.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setNotice({ kind: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  const actionButton =
    "flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 text-sm font-semibold text-white disabled:opacity-60";

  return (
    <div className="min-h-screen space-y-6 bg-gray-50 p-4 sm:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-sm text-slate-500">School Management / Staff</p>
          <h1 className="mt-1 text-3xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">Staff Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Add accountants, librarians, drivers and other non-teaching staff. Accountants and
            librarians get a login for their dashboard.
          </p>
        </div>
        <div className="flex shrink-0 items-center justify-end gap-3">
          <button onClick={handleExport} disabled={busy} className={`${actionButton} px-4`}>
            <Download size={18} />
            Export CSV
          </button>
          <button onClick={openAdd} className={`${actionButton} px-5`}>
            <Plus size={18} />
            Add Staff
          </button>
        </div>
      </div>

      {credentials && (
        <CredentialsBox
          name={credentials.name}
          dashboard={credentials.dashboard}
          credentials={credentials.value}
          onClose={() => setCredentials(null)}
        />
      )}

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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label: statLabel, value, icon: Icon, tile }) => (
          <div key={statLabel} className={`${statCardClass} flex items-center justify-between`}><StatGlow tone={tile} />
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

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Filter size={20} className="text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-900">Staff Directory</h2>
            <span className="text-sm text-slate-500">({totalItems} results)</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[1.6fr_1fr_1fr_1fr_auto]">
            <div className="relative">
              <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Name, employee ID, phone, email or job"
                className={`${filterStyle} w-full pl-10`}
              />
            </div>

            <select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value as StaffRole | ""); setPage(1); }} className={filterStyle}>
              <option value="">All Roles</option>
              {(options?.staff_roles ?? []).map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>

            <select value={genderFilter} onChange={(e) => { setGenderFilter(e.target.value as StaffGender | ""); setPage(1); }} className={filterStyle}>
              <option value="">All Genders</option>
              {(options?.genders ?? []).map((g) => (
                <option key={g.value} value={g.value}>{g.label}</option>
              ))}
            </select>

            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value as StaffStatus | ""); setPage(1); }} className={filterStyle}>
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

        <div className="overflow-x-auto border-t border-slate-200">
          <table className="w-full min-w-[900px] text-left text-sm text-slate-800">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-5 py-3">Employee ID</th>
                <th className="px-5 py-3">Staff Member</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Login</th>
                <th className="px-5 py-3">Phone</th>
                <th className="px-5 py-3">Joined</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {staffList.map((s) => (
                <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-5 py-3.5 text-slate-500">{s.employee_id}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <StaffAvatar staff={s} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-900">{fullName(s)}</div>
                        <div className="truncate text-xs text-slate-500">{s.email ?? "-"}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">{jobTitle(s)}</td>
                  <td className="px-5 py-3.5">
                    {s.login ? (
                      <span className="font-mono text-xs">{s.login.username}</span>
                    ) : (
                      <span className="text-xs text-slate-400">No login</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">{s.phone ?? "-"}</td>
                  <td className="px-5 py-3.5">{formatDate(s.joining_date)}</td>
                  <td className="px-5 py-3.5">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusColor[s.status] ?? statusColor.inactive}`}>
                      {label(options?.statuses, s.status)}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <ActionButtons
                      onView={() => setViewing(s)}
                      onEdit={() => openEdit(s)}
                      onDelete={() => handleDelete(s)}
                      showDelete={true}
                      viewTitle={`View ${fullName(s)}`}
                      editTitle={`Edit ${fullName(s)}`}
                      deleteTitle={`Delete ${fullName(s)}`}
                    />
                  </td>
                </tr>
              ))}
              {!loading && loadError && (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center">
                    <p className="text-red-600">{loadError}</p>
                    <button onClick={reload} className="mt-3 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2 text-sm font-semibold text-white">
                      Retry
                    </button>
                  </td>
                </tr>
              )}
              {!loading && !loadError && staffList.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-slate-500">
                    {hasFilters ? "No staff match your filters." : "No staff added yet. Click Add Staff to start."}
                  </td>
                </tr>
              )}
              {loading && staffList.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-4">
                    <DotsLoader block label="Loading staff" />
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
          itemLabel="staff"
        />
      </div>

      {viewing && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4" onClick={() => setViewing(null)}>
          <div
            className="max-h-[90vh] w-full max-w-[640px] overflow-y-auto rounded-2xl bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-bold text-slate-900">Staff Details</h2>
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
                <StaffAvatar staff={viewing} size="lg" />
                <div>
                  <div className="text-lg font-bold text-slate-900">{fullName(viewing)}</div>
                  <div className="text-sm text-slate-500">
                    {viewing.employee_id} · {jobTitle(viewing)}
                  </div>
                  <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor[viewing.status] ?? statusColor.inactive}`}>
                    {label(options?.statuses, viewing.status)}
                  </span>
                </div>
              </div>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
                {[
                  ["Login username", viewing.login?.username ?? "No login account"],
                  ["Dashboard", DASHBOARD_NAME[viewing.staff_role] ?? "-"],
                  ["Last login", viewing.login?.last_login_at ? new Date(viewing.login.last_login_at).toLocaleString("en-IN") : viewing.login ? "Never" : "-"],
                  ["Gender", label(options?.genders, viewing.gender)],
                  ["Date of birth", formatDate(viewing.date_of_birth)],
                  ["Blood group", viewing.blood_group || "-"],
                  ["Phone", viewing.phone || "-"],
                  ["Email", viewing.email || "-"],
                  ["Department", viewing.department || "-"],
                  ["Qualification", viewing.qualification || "-"],
                  ["Joining date", formatDate(viewing.joining_date)],
                  [
                    "Address",
                    [viewing.address, viewing.city, viewing.state, viewing.postal_code].filter(Boolean).join(", ") || "-",
                  ],
                  [
                    "Emergency contact number",
                    viewing.emergency_contact_phone || "-",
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
                Edit Staff
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
