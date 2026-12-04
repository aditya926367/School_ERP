import { getPreviewOrganizations } from "../utils/organizationPreviewStore";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  School,
  MapPin,
  CalendarDays,
  UserRound,
  Settings,
  Save,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import PageHeader from "../../../components/common/PageHeader";

import {
  SCHOOL_BOARD_OPTIONS,
  SCHOOL_TYPE_OPTIONS,
  SCHOOL_STATUS_OPTIONS,
} from "../constants/schoolOptions";
import {
  emptyCreateSchoolForm,
} from "../types/schoolForm.types";
import type {
  CreateSchoolForm,
} from "../types/schoolForm.types";
import type {
  SchoolRecord,
} from "../types/school.types";
import {
  createPreviewSchool,
  getPreviewSchools,
} from "../utils/schoolPreviewStore";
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
function suggestSchoolCode() {
  const next = Math.max(
    0,
    ...getPreviewSchools().map(item =>
      /^SCH\d+$/i.test(item.code)
        ? Number(item.code.slice(3))
        : 0
    )
  ) + 1;
  return `SCH${String(next).padStart(3, "0")}`;
}
export default function CreateSchool() {
  const navigate = useNavigate();
  const [form, setForm] = useState<CreateSchoolForm>(
    () => ({
      ...emptyCreateSchoolForm,
      schoolCode: suggestSchoolCode(),
    })
  );
  const [error, setError] = useState("");
  const activeOrganizations = getPreviewOrganizations().filter(
    item => item.status === "Active"
  );
  function updateField<K extends keyof CreateSchoolForm>(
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
            const value = key === "schoolCode"
              ? event.target.value.toUpperCase()
              : event.target.value;
            updateField(key, value);
          }}
        />
      </Field>
    );
  }
  // ========================================
  // FORM VALIDATION AND PREVIEW CREATION
  // ========================================
  function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    const cleaned = Object.fromEntries(
      Object.entries(form).map(([key, value]) => [
        key,
        value.trim(),
      ])
    ) as unknown as CreateSchoolForm;
    const requiredFields = Object.entries(cleaned)
      .filter(([key]) => key !== "website");
    if (requiredFields.some(([, value]) => !value)) {
      setError("Please complete all required fields.");
      return;
    }
    if (
      !activeOrganizations.some(
        item => item.id === cleaned.organizationId
      )
    ) {
      setError("Select an active organization.");
      return;
    }
    if (!/^[A-Z0-9-]{3,20}$/.test(cleaned.schoolCode)) {
      setError(
        "School code must contain 3-20 letters, numbers or hyphens."
      );
      return;
    }
    const duplicate = getPreviewSchools().some(
      item =>
        item.code.toLowerCase() ===
        cleaned.schoolCode.toLowerCase()
    );
    if (duplicate) {
      setError("This school code already exists.");
      return;
    }
    if (
      !/^[6-9]\d{9}$/.test(cleaned.phone) ||
      !/^[6-9]\d{9}$/.test(cleaned.adminPhone)
    ) {
      setError("Enter valid 10-digit mobile numbers.");
      return;
    }
    if (!/^[1-9]\d{5}$/.test(cleaned.pinCode)) {
      setError("Enter a valid 6-digit PIN code.");
      return;
    }
    if (!/^\d{4}-\d{4}$/.test(cleaned.academicYear)) {
      setError("Academic year must use YYYY-YYYY format.");
      return;
    }
    const [startYear, endYear] =
      cleaned.academicYear.split("-").map(Number);
    if (
      endYear !== startYear + 1 ||
      Number(cleaned.startDate.slice(0, 4)) !== startYear ||
      Number(cleaned.endDate.slice(0, 4)) !== endYear
    ) {
      setError(
        "Academic dates must match the selected academic year."
      );
      return;
    }
    if (cleaned.endDate <= cleaned.startDate) {
      setError(
        "Academic end date must be after the start date."
      );
      return;
    }
    if (
      !/^[a-zA-Z0-9._-]{4,40}$/.test(
        cleaned.adminUsername
      )
    ) {
      setError(
        "Admin username must contain 4-40 letters, numbers, dots, underscores or hyphens."
      );
      return;
    }
    const record: SchoolRecord = {
      id: crypto.randomUUID(),
      code: cleaned.schoolCode,
      name: cleaned.schoolName,
      organizationId: cleaned.organizationId,
      board: cleaned.board,
      city: cleaned.city,
      state: cleaned.state,
      address: cleaned.address,
      email: cleaned.email,
      phone: cleaned.phone,
      studentCount: 0,
      status: cleaned.status,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    try {
      createPreviewSchool(record, {
        schoolType: cleaned.schoolType,
        website: cleaned.website,
        pinCode: cleaned.pinCode,
        academicYear: cleaned.academicYear,
        startDate: cleaned.startDate,
        endDate: cleaned.endDate,
      });
      navigate(`${BASE}/schools`, {
        state: {
          previewMessage:
            "School created successfully in preview. No admin account has been created.",
        },
      });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to save school preview."
      );
    }
  }
  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <PageHeader
        title="Create School"
        description="Register a new school on the ERP platform."
        actions={
          <button
            type="button"
            onClick={() => navigate(`${BASE}/schools`)}
            className={secondaryButton}
          >
            <ArrowLeft size={17} />
            Back to Schools
          </button>
        }
      />
      <p className="text-xs text-gray-500">
        Frontend preview only. Use fictional information.
        No database record or login account will be created.
      </p>
      <form
        onSubmit={handleSubmit}
        className="space-y-6"
      >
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
              Only active demonstration organizations are available.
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
            {renderInput(
              "schoolCode",
              "School Code",
              "Enter unique school code",
              true,
              "text",
              20
            )}
            <Field label="Board" required>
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
                {SCHOOL_BOARD_OPTIONS.map(item => (
                  <option key={item} value={item}>
                    {item}
                  </option>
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
                {SCHOOL_TYPE_OPTIONS.map(item => (
                  <option key={item} value={item}>
                    {item}
                  </option>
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
              "Enter 10-digit mobile number",
              true,
              "tel",
              10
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
        <FormSection
          title="Academic Configuration"
          description="Configure the initial academic session."
          icon={CalendarDays}
        >
          <div className="grid grid-cols-1 gap-5
            sm:grid-cols-3">
            {renderInput(
              "academicYear",
              "Academic Year",
              "2026-2027",
              true,
              "text",
              9
            )}
            {renderInput(
              "startDate",
              "Start Date",
              "",
              true,
              "date"
            )}
            {renderInput(
              "endDate",
              "End Date",
              "",
              true,
              "date"
            )}
          </div>
        </FormSection>
        {/* Initial School Administrator */}
        <FormSection
          title="Initial School Admin"
          description="Preview the information needed for the initial administrator."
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
            {renderInput(
              "adminPhone",
              "Mobile Number",
              "Enter mobile number",
              true,
              "tel",
              10
            )}
          </div>
          <p className="mt-4 rounded-lg border
            border-gray-200 bg-gray-50 p-3
            text-xs text-gray-600">
            Administrator information is validated in this
            form only. It is not saved, and no credentials
            or user accounts are generated.
          </p>
        </FormSection>
        {/* School Status */}
        <FormSection
          title="School Status"
          description="Set the initial school status in preview."
          icon={Settings}
        >
          <div className="max-w-sm">
            <Field label="Status" required>
              <select
                value={form.status}
                className={inputClass}
                onChange={event =>
                  updateField(
                    "status",
                    event.target.value === "Inactive"
                      ? "Inactive"
                      : "Active"
                  )
                }
              >
                {SCHOOL_STATUS_OPTIONS.map(item => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </FormSection>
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
            onClick={() => navigate(`${BASE}/schools`)}
            className={secondaryButton}
          >
            Cancel
          </button>
          <button
            type="submit"
            className={primaryButton}
          >
            <Save size={17} />
            Create School
          </button>
        </div>
      </form>
    </div>
  );
}