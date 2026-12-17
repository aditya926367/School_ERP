import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  School,
  MapPin,

  UserRound,

  Save,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import PageHeader from "../../../components/common/PageHeader";

import {
  createSchool,
  getSchoolFormOptions,
  getNextSchoolCode,
} from "../../../../api/super-admin/school.api";
import type {
  CreateSchoolPayload,
  CreateSchoolResponse,
} from "../types/school-api.types";
import DotsLoader from "../../../components/common/DotsLoader";
type SchoolFormOptions =
  Awaited<ReturnType<typeof getSchoolFormOptions>>;
const emptyCreateSchoolForm = {
  organizationId: "",
  schoolName: "",
  legalName: "",
  schoolType: "",
  board: "",
  affiliationNumber: "",
  contactPerson: "",
  email: "",
  phone: "",
  website: "",
  address: "",
  city: "",
  state: "",
  pinCode: "",
  adminName: "",
  adminUsername: "",
  adminEmail: "",
  adminPassword: "",
  confirmPassword: "",
};
type CreateSchoolForm = typeof emptyCreateSchoolForm;
const BASE = "/super-admin";
const primaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#202b75]";
const secondaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50";
const inputClass =
  "mt-1.5 min-h-10 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
interface FormSectionProps {
  title: string;
  description?: string;
  icon: LucideIcon;
  children: ReactNode;
}
function FormSection({
  title,
  description,
  icon: Icon,
  children,
}: FormSectionProps) {
  return (
    <section className="rounded-xl border
      border-gray-200 bg-white shadow-sm">
      <div className="flex items-center gap-3
        border-b border-gray-200 px-5 py-4">
        <div className="flex h-10 w-10 shrink-0
          items-center justify-center rounded-lg
          bg-blue-50">
          <Icon size={21} className="text-blue-600" />
        </div>
        <div>
          <h2 className="text-base font-semibold
            text-gray-900">
            {title}
          </h2>
          {description && (
            <p className="mt-1 text-xs text-gray-500">
              {description}
            </p>
          )}
        </div>
      </div>
      <div className="p-5 sm:p-6">
        {children}
      </div>
    </section>
  );
}
interface FieldProps {
  label: string;
  required?: boolean;
  children: ReactNode;
}
function Field({
  label,
  required = false,
  children,
}: FieldProps) {
  return (
    <label className="block min-w-0 text-sm
      font-medium text-gray-700">
      {label}
      {required && (
        <span className="text-red-600"> *</span>
      )}
      {children}
    </label>
  );
}
export default function CreateSchool() {
  const navigate = useNavigate();
  const [form, setForm] =
    useState<CreateSchoolForm>({
      ...emptyCreateSchoolForm,
    });
  const [error, setError] = useState("");
  const [nextSchoolCode, setNextSchoolCode] =
    useState("");
  const [optionsError, setOptionsError] = useState("");
  const [codeLoading, setCodeLoading] = useState(true);
  const [codeError, setCodeError] = useState("");
  const [codeRefreshKey, setCodeRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const submissionLock = useRef(false);
  const [created, setCreated] =
    useState<CreateSchoolResponse | null>(null);
  const [options, setOptions] =
    useState<SchoolFormOptions>({
      organizations: [],
      schoolTypes: [],
      educationBoards: [],
    });
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setOptionsError("");
    getSchoolFormOptions(controller.signal)
      .then(data => {
        if (controller.signal.aborted) return;
        setOptions(data);
        if (data.organizations.length === 0) {
          setOptionsError(
            "Create an active organization before registering a school."
          );
        } else if (
          data.schoolTypes.length === 0 ||
          data.educationBoards.length === 0
        ) {
          setOptionsError(
            "Required school master data is unavailable."
          );
        }
      })
      .catch(cause => {
        if (!controller.signal.aborted) {
          setOptionsError(
            cause instanceof Error
              ? cause.message
              : "Unable to load school form options."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [refreshKey]);
  useEffect(() => {
    const controller = new AbortController();
    setCodeLoading(true);
    setCodeError("");
    setNextSchoolCode("");
    getNextSchoolCode(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setNextSchoolCode(data.school_code);
        }
      })
      .catch(cause => {
        if (!controller.signal.aborted) {
          setCodeError(
            cause instanceof Error
              ? cause.message
              : "School code preview unavailable."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCodeLoading(false);
        }
      });
    return () => controller.abort();
  }, [codeRefreshKey]);
  const activeOrganizations = options.organizations;function updateField<K extends keyof CreateSchoolForm>(
    key: K,
    value: CreateSchoolForm[K]
  ) {
    setForm(previous => ({
      ...previous,
      [key]: value,
    }));
    setError("");
  }
  function renderInput(
    key: keyof CreateSchoolForm,
    label: string,
    placeholder: string,
    required = true,
    type = "text",
    maxLength = 180
  ) {
    return (
      <Field label={label} required={required}>
        <input
          type={type}
          required={required}
          value={form[key]}
          placeholder={placeholder}
          maxLength={maxLength}
          className={inputClass}
          onChange={event => {
            updateField(key, event.target.value);
          }}
        />
      </Field>
    );
  }
  // ========================================
  // FORM VALIDATION AND SCHOOL CREATION
  // ========================================
  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    if (
      submissionLock.current ||
      saving ||
      loading ||
      optionsError ||
      created
    ) return;
    setError("");
    const requiredFields = [
      form.organizationId,
      form.schoolName,
      form.schoolType,
      form.board,
      form.contactPerson,
      form.email,
      form.phone,
      form.address,
      form.city,
      form.state,
      form.pinCode,
      form.adminName,
      form.adminUsername,
      form.adminEmail,
    ];
    if (requiredFields.some(value => !value.trim())) {
      setError("Please complete all required fields.");
      return;
    }
    if (!activeOrganizations.some(
      item => item.id === form.organizationId
    )) {
      setError("Select an active organization.");
      return;
    }
    if (!options.schoolTypes.some(
      item => item.id === form.schoolType
    )) {
      setError("Select a valid school type.");
      return;
    }
    if (!options.educationBoards.some(
      item => item.id === form.board
    )) {
      setError("Select a valid education board.");
      return;
    }
    const phone = form.phone.trim();
    const phoneDigits = phone.replace(/\D/g, "").length;
    if (
      !/^\+?[0-9 ()-]+$/.test(phone) ||
      phone.length > 30 ||
      phoneDigits < 10 ||
      phoneDigits > 15
    ) {
      setError(
        "Enter a valid contact number (10-15 digits, landline or mobile)."
      );
      return;
    }
    if (!/^[1-9]\d{5}$/.test(form.pinCode.trim())) {
      setError("Enter a valid 6-digit PIN code.");
      return;
    }
    if (!/^[a-zA-Z0-9._-]{3,100}$/.test(
      form.adminUsername.trim()
    )) {
      setError("Enter a valid administrator username.");
      return;
    }
    if (
      form.adminPassword.length < 12 ||
      new TextEncoder().encode(
        form.adminPassword
      ).length > 72
    ) {
      setError(
        "Password must contain at least 12 characters and no more than 72 bytes."
      );
      return;
    }
    if (
      form.adminPassword !== form.confirmPassword
    ) {
      setError("Passwords do not match.");
      return;
    }
    const payload: CreateSchoolPayload = {
      organization_id: form.organizationId,
      name: form.schoolName.trim(),
      legal_name:
        form.legalName.trim() || null,
      school_type_id: form.schoolType,
      education_board_id: form.board,
      affiliation_number:
        form.affiliationNumber.trim() || null,
      contact_person: form.contactPerson.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      website:
        form.website.trim() || null,
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      postal_code: form.pinCode.trim(),
      admin: {
        full_name: form.adminName.trim(),
        username:
          form.adminUsername.trim(),
        email:
          form.adminEmail.trim().toLowerCase(),
        password: form.adminPassword,
      },
    };
    submissionLock.current = true;
    setSaving(true);
    try {
      const result = await createSchool(payload);
      setCreated(result);
      setForm({
        ...emptyCreateSchoolForm,
      });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to create school."
      );
      setCodeRefreshKey(value => value + 1);
    } finally {
      setForm(previous => ({
        ...previous,
        adminPassword: "",
        confirmPassword: "",
      }));
      submissionLock.current = false;
      setSaving(false);
    }
  }  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <PageHeader
        title="Create School"
        description="Register a new school on the ERP platform."
        actions={
          <button
            type="button"
            disabled={saving} onClick={() => navigate(`${BASE}/schools`)}
            className={secondaryButton}
          >
            <ArrowLeft size={17} />
            Back to Schools
          </button>
        }
      />
      <p className="text-xs text-gray-500">
        Register a school and its initial administrator in the platform database.
      </p>
      {loading && (
        <p className="text-sm text-gray-500">
          <DotsLoader size="sm" label="Loading organizations and master data..." />
        </p>
      )}
      {optionsError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-white p-4 text-sm text-red-700">
          {optionsError}
          <button
            type="button"
            className="ml-3 underline"
            onClick={() => setRefreshKey(value => value + 1)}
          >
            Retry
          </button>
          <button
            type="button"
            className="ml-3 underline"
            onClick={() => navigate(`${BASE}/organizations`)}
          >
            Manage Organizations
          </button>
        </div>
      )}
      {created && (
        <section className="rounded-xl border border-green-200 bg-white p-6 space-y-3">
          <h2 className="font-semibold text-green-700">
            School created successfully
          </h2>
          <p>School: {created.school.name}</p>
          <p>School Code: {created.school.school_code}</p>
          <p>Administrator: {created.administrator.full_name}</p>
          <p>Username: {created.administrator.username}</p>
          <p>Roles initialized: {created.roles_initialized}</p>
          <p className="text-sm text-gray-500">
            Use the school code, administrator username and
            password to access the School ERP login.
          </p>
          <button
            type="button"
            className={primaryButton}
            disabled={saving} onClick={() => navigate(`${BASE}/schools`)}
          >
            Back to Schools
          </button>
        </section>
      )}
      <p className="hidden">
      </p>
      {!created && (
      <form
        onSubmit={handleSubmit}
        className="space-y-6"
      >
        <fieldset disabled={saving} className="space-y-6 min-w-0">
        {/* Organization Details */}
        <FormSection
          title="Organization Details"
          description="Select the owner organization for this school."
          icon={Building2}
        >
          <div className="max-w-xl">
            <Field label="Organization" required>
              <select
                required
                value={form.organizationId}
                className={inputClass}
                onChange={event =>
                  updateField(
                    "organizationId",
                    event.target.value
                  )
                }
              >
                <option value="" disabled>
                  Select Organization
                </option>
                {activeOrganizations.map(item => (
                  <option
                    key={item.id}
                    value={item.id}
                  >
                    {item.name}
                  </option>
                ))}
              </select>
            </Field>
            <p className="mt-2 text-xs text-gray-500">
              Only active organizations from the database are available.
            </p>
          </div>
        </FormSection>
        {/* School Information */}
        <FormSection
          title="School Information"
          description="Basic identification and contact information."
          icon={School}
        >
          <div className="grid grid-cols-1 gap-5
            sm:grid-cols-2">
            {renderInput(
              "schoolName",
              "School Name",
              "Enter school name"
            )}
            <Field label="School Code">
              <input
                readOnly
                value={nextSchoolCode || (
                  codeLoading ? "Generating..." : "Unavailable"
                )}
                className={`${inputClass} bg-gray-50 text-gray-500`}
              />
              <span className="mt-1 block text-xs text-gray-500">
                Next available code. Final code is assigned when saved.
              </span>
              {codeError && (
                <span className="mt-2 block text-xs text-amber-600">
                  {codeError}
                  <button
                    type="button"
                    className="ml-2 underline"
                    disabled={codeLoading || saving}
                    onClick={() =>
                      setCodeRefreshKey(value => value + 1)
                    }
                  >
                    Retry
                  </button>
                </span>
              )}
            </Field>
            {renderInput(
              "legalName",
              "Legal Name",
              "Enter registered legal name",
              false
            )}
            {renderInput(
              "affiliationNumber",
              "Affiliation Number",
              "Enter affiliation number",
              false,
              "text",
              100
            )}
            {renderInput(
              "contactPerson",
              "Contact Person",
              "Enter contact person name"
            )}<Field label="Board" required>
              <select
                required
                value={form.board}
                className={inputClass}
                onChange={event =>
                  updateField("board", event.target.value)
                }
              >
                <option value="" disabled>
                  Select Board
                </option>
                {options.educationBoards.map(item => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </Field>
            <Field label="School Type" required>
              <select
                required
                value={form.schoolType}
                className={inputClass}
                onChange={event =>
                  updateField(
                    "schoolType",
                    event.target.value
                  )
                }
              >
                <option value="" disabled>
                  Select School Type
                </option>
                {options.schoolTypes.map(item => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </Field>
            {renderInput(
              "email",
              "School Email",
              "school@example.com",
              true,
              "email"
            )}
            {renderInput(
              "phone",
              "Contact Number",
              "Mobile or landline number",
              true,
              "tel",
              30
            )}
            {renderInput(
              "website",
              "Website",
              "https://example.com",
              false,
              "url",
              250
            )}
          </div>
        </FormSection>
        {/* Address Details */}
        <FormSection
          title="Address Details"
          icon={MapPin}
        >
          <div className="space-y-5">
            <Field label="School Address" required>
              <textarea
                required
                rows={3}
                maxLength={500}
                value={form.address}
                placeholder="Enter complete school address"
                className={inputClass}
                onChange={event =>
                  updateField(
                    "address",
                    event.target.value
                  )
                }
              />
            </Field>
            <div className="grid grid-cols-1 gap-5
              sm:grid-cols-3">
              {renderInput(
                "city",
                "City",
                "Enter city"
              )}
              {renderInput(
                "state",
                "State",
                "Enter state"
              )}
              {renderInput(
                "pinCode",
                "PIN Code",
                "Enter PIN code",
                true,
                "text",
                6
              )}
            </div>
          </div>
        </FormSection>
        {/* Academic Configuration */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 text-sm text-gray-600">
          <p className="font-semibold text-gray-900">
            Academic Configuration
          </p>
          <p className="mt-2">
            The academic year, classes, sections and subjects
            can be configured after the school has been registered.
          </p>
        </div>
        {/* Initial School Administrator */}
        <FormSection
          title="Initial School Admin"
          description="Create the initial administrator login for this school."
          icon={UserRound}
        >
          <div className="grid grid-cols-1 gap-5
            sm:grid-cols-2">
            {renderInput(
              "adminName",
              "Full Name",
              "Enter administrator name"
            )}
            {renderInput(
              "adminUsername",
              "Username",
              "Enter username",
              true,
              "text",
              40
            )}
            {renderInput(
              "adminEmail",
              "Email Address",
              "admin@example.com",
              true,
              "email"
            )}
            <Field label="Administrator Password" required>
              <input
                type="password"
                required
                minLength={12}
                maxLength={72}
                autoComplete="new-password"
                value={form.adminPassword}
                className={inputClass}
                placeholder="Minimum 12 characters"
                onChange={event =>
                  updateField(
                    "adminPassword",
                    event.target.value
                  )
                }
              />
            </Field>
            <Field label="Confirm Password" required>
              <input
                type="password"
                required
                minLength={12}
                maxLength={72}
                autoComplete="new-password"
                value={form.confirmPassword}
                className={inputClass}
                placeholder="Confirm administrator password"
                onChange={event =>
                  updateField(
                    "confirmPassword",
                    event.target.value
                  )
                }
              />
            </Field>
          </div>
          <p className="mt-4 rounded-lg border
            border-gray-200 bg-gray-50 p-3
            text-xs text-gray-600">
            The administrator account is created securely with the school. Passwords are hashed by the backend.
          </p>
        </FormSection>
        {/* School Status */}
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm font-semibold text-gray-900">
            Initial School Status
          </p>
          <p className="mt-2 text-sm text-green-700">
            Active
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Status can be managed after school registration.
          </p>
        </div>
        {/* Validation Feedback */}
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200
              bg-white px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}
        {/* Form Actions */}
        <div className="flex flex-wrap justify-end
          gap-3 rounded-xl border border-gray-200
          bg-white p-4 shadow-sm">
          <button
            type="button"
            disabled={saving} onClick={() => navigate(`${BASE}/schools`)}
            className={secondaryButton}
          >
            Cancel
          </button>
          <button
            type="submit" disabled={saving || loading || !!optionsError || !!created}
            className={primaryButton}
          >
            {saving ? <DotsLoader size="sm" tone="inherit" label="Creating..." /> : <><Save size={17} /> Create School</>}
          </button>
        </div>
      </fieldset></form>)}
    </div>
  );
}