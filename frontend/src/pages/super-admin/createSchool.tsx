import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";

import {
  ArrowLeft,
  ArrowRight,
  School,
  Building2,
  MapPin,
  Phone,
  Image,
  Info,
  CheckCircle2,
  AlertCircle,
  Save,
  RotateCcw,
  ClipboardList,
} from "lucide-react";

// =====================================================
// TYPES
// =====================================================

interface Organization {
  id: string;
  name: string;
  status: "Active" | "Inactive";
}

interface SchoolForm {
  organizationId: string;
  name: string;
  code: string;
  board: string;
  affiliationNumber: string;
  schoolType: string;
  contactPerson: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
}

// =====================================================
// CONFIGURATION
// =====================================================

const DEFAULT_SCHOOL_LOGO =
  `${import.meta.env.BASE_URL}default-school-logo.svg`;

const boards = [
  "CBSE",
  "CISCE (ICSE / ISC)",
  "State Board",
  "International Baccalaureate (IB)",
  "Cambridge International",
  "Other",
];

const schoolTypes = [
  "Pre-Primary School",
  "Primary School",
  "Middle School",
  "Secondary School",
  "Senior Secondary School",
  "Other",
];

const states = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

// =====================================================
// EMPTY FORM
// =====================================================

const initialForm: SchoolForm = {
  organizationId: "",
  name: "",
  code: "",
  board: "",
  affiliationNumber: "",
  schoolType: "",
  contactPerson: "",
  email: "",
  phone: "",
  website: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
};

// =====================================================
// STYLES
// =====================================================

const cardClass =
  "rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6";

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#27348b] focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100";

const labelClass =
  "mb-1.5 block text-sm font-medium text-slate-700";

const errorClass =
  "mt-1.5 text-xs text-red-600";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e296f] disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50";

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function CreateSchool() {

  // ===================================================
  // DATA STATES
  // ===================================================

  // Future backend response will populate organizations.
  // null means organization records are unavailable.

  const [organizations] =
    useState<Organization[] | null>(null);

  const availableOrganizations =
    (organizations ?? []).filter(
      (organization) =>
        organization.status === "Active"
    );

  // ===================================================
  // FORM STATES
  // ===================================================

  const [form, setForm] =
    useState<SchoolForm>(initialForm);

  const [errors, setErrors] = useState<
    Partial<Record<keyof SchoolForm, string>>
  >({});

  const [validationMessage, setValidationMessage] =
    useState("");

  const [validationPassed, setValidationPassed] =
    useState(false);

  const [showResetConfirmation, setShowResetConfirmation] =
    useState(false);

  // ===================================================
  // UPDATE FORM FIELD
  // ===================================================

  function updateField<K extends keyof SchoolForm>(
    field: K,
    value: SchoolForm[K]
  ) {

    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));

    setValidationMessage("");

    setValidationPassed(false);
  }

  // ===================================================
  // FORM VALIDATION
  // ===================================================

  function validateForm() {

    const newErrors: Partial<
      Record<keyof SchoolForm, string>
    > = {};

    // Organization

    if (!form.organizationId) {

      newErrors.organizationId =
        organizations === null
          ? "Organization data is unavailable."
          : "Select an organization.";

    }

    // School information

    if (!form.name.trim()) {

      newErrors.name =
        "School name is required.";

    }

    if (!form.code.trim()) {

      newErrors.code =
        "School code is required.";

    } else if (
      !/^[A-Z0-9_-]{3,30}$/.test(form.code.trim())
    ) {

      newErrors.code =
        "Use 3–30 letters, numbers, hyphens or underscores.";

    }

    if (!form.board) {

      newErrors.board =
        "Select an education board.";

    }

    if (!form.schoolType) {

      newErrors.schoolType =
        "Select a school type.";

    }

    // Contact information

    if (!form.contactPerson.trim()) {

      newErrors.contactPerson =
        "Contact person is required.";

    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        form.email.trim()
      )
    ) {

      newErrors.email =
        "Enter a valid email address.";

    }

    if (!/^[6-9]\d{9}$/.test(form.phone.trim())) {

      newErrors.phone =
        "Enter a valid 10-digit Indian mobile number.";

    }

    // Optional website validation

    if (form.website.trim()) {

      try {

        const website = new URL(form.website.trim());

        if (
          website.protocol !== "https:" &&
          website.protocol !== "http:"
        ) {
          throw new Error("Invalid website");
        }

      } catch {

        newErrors.website =
          "Enter a valid website URL including https://.";

      }

    }

    // Address information

    if (!form.address.trim()) {

      newErrors.address =
        "School address is required.";

    }

    if (!form.city.trim()) {

      newErrors.city =
        "City is required.";

    }

    if (!form.state) {

      newErrors.state =
        "Select a state or union territory.";

    }

    if (!/^[1-9]\d{5}$/.test(form.pincode.trim())) {

      newErrors.pincode =
        "Enter a valid 6-digit PIN code.";

    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  }

  // ===================================================
  // SUBMIT HANDLER
  // ===================================================

  function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    const isValid = validateForm();

    setValidationPassed(isValid);

    if (!isValid) {

      setValidationMessage(
        "Please review and correct the highlighted fields."
      );

      return;

    }

    // Future backend integration:
    // Send the validated school form to the server.
    // School ID and database records will be created
    // by the backend.

    setValidationMessage(
      "Form validation passed. School registration requires backend integration."
    );
  }

  // ===================================================
  // RESET FORM
  // ===================================================

  function resetForm() {

    setForm({ ...initialForm });

    setErrors({});

    setValidationPassed(false);

    setValidationMessage("");

    setShowResetConfirmation(false);
  }

  // ===================================================
  // FORM PROGRESS
  // ===================================================

  const requiredFields: (keyof SchoolForm)[] = [
    "organizationId",
    "name",
    "code",
    "board",
    "schoolType",
    "contactPerson",
    "email",
    "phone",
    "address",
    "city",
    "state",
    "pincode",
  ];

  const completedFields = requiredFields.filter(
    (field) => form[field].trim() !== ""
  ).length;

  const completionPercentage = Math.round(
    (completedFields / requiredFields.length) * 100
  );

  // ===================================================
  // SELECTED ORGANIZATION
  // ===================================================

  const selectedOrganization =
    availableOrganizations.find(
      (organization) =>
        organization.id === form.organizationId
    );

  // ===================================================
  // PAGE UI
  // ===================================================

  return (

    <div className="space-y-6">

      {/* ================= BREADCRUMB ================= */}

      <div className="flex flex-wrap items-center gap-2 text-sm">

        <Link
          to="/super-admin/schools"
          className="font-medium text-[#27348b] hover:underline"
        >
          Schools
        </Link>

        <ArrowRight
          size={15}
          className="text-slate-400"
        />

        <span className="text-slate-500">
          Create School
        </span>

      </div>

      {/* ================= PAGE HEADER ================= */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div>

          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">

            Create School

          </h1>

          <p className="mt-1 text-sm text-slate-500 sm:text-base">

            Register a new client school on the ERP platform.

          </p>

        </div>

        <Link
          to="/super-admin/schools"
          className={secondaryButton}
        >

          <ArrowLeft size={18} />

          Back to Schools

        </Link>

      </div>

      {/* ================= FORM LAYOUT ================= */}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-6"
      >

        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">

          {/* ================= LEFT SIDE ================= */}

          <div className="space-y-6 xl:col-span-2">

            {/* ================= ORGANIZATION ================= */}

            <section className={cardClass}>

              <div className="mb-5 flex items-center gap-3">

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#27348b]">

                  <Building2 size={23} />

                </div>

                <div>

                  <h2 className="text-lg font-bold text-slate-900">

                    Organization

                  </h2>

                  <p className="text-sm text-slate-500">

                    Assign the school to its owner or education group.

                  </p>

                </div>

              </div>

              <label
                htmlFor="organization"
                className={labelClass}
              >

                Select Organization *

              </label>

              <select
                id="organization"
                value={form.organizationId}
                disabled={organizations === null}
                required
                className={inputClass}
                onChange={(event) =>
                  updateField(
                    "organizationId",
                    event.target.value
                  )
                }
              >

                <option value="">

                  {organizations === null
                    ? "Organization data unavailable"
                    : "Select an organization"}

                </option>

                {availableOrganizations.map(
                  (organization) => (

                    <option
                      key={organization.id}
                      value={organization.id}
                    >

                      {organization.name}

                    </option>

                  )
                )}

              </select>

              {errors.organizationId && (

                <p className={errorClass}>

                  {errors.organizationId}

                </p>

              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-100 bg-blue-50 p-3">

                <div className="flex items-center gap-2">

                  <Info
                    size={17}
                    className="shrink-0 text-blue-600"
                  />

                  <p className="text-xs text-blue-800">

                    An organization must exist before
                    a school can be registered.

                  </p>

                </div>

                <Link
                  to="/super-admin/organizations"
                  className="text-xs font-semibold text-[#27348b] hover:underline"
                >

                  Manage Organizations

                </Link>

              </div>

            </section>

            {/* ================= SCHOOL INFORMATION ================= */}

            <section className={cardClass}>

              <div className="mb-6 flex items-center gap-3">

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">

                  <School size={23} />

                </div>

                <div>

                  <h2 className="text-lg font-bold text-slate-900">

                    School Information

                  </h2>

                  <p className="text-sm text-slate-500">

                    Enter the official details of the school.

                  </p>

                </div>

              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                {/* SCHOOL NAME */}

                <div className="sm:col-span-2">

                  <label
                    htmlFor="school-name"
                    className={labelClass}
                  >

                    School Name *

                  </label>

                  <input
                    id="school-name"
                    type="text"
                    value={form.name}
                    required
                    placeholder="Enter official school name"
                    className={inputClass}
                    onChange={(event) =>
                      updateField(
                        "name",
                        event.target.value
                      )
                    }
                  />

                  {errors.name && (

                    <p className={errorClass}>

                      {errors.name}

                    </p>

                  )}

                </div>

                {/* SCHOOL CODE */}

                <div>

                  <label
                    htmlFor="school-code"
                    className={labelClass}
                  >

                    School Code *

                  </label>

                  <input
                    id="school-code"
                    type="text"
                    value={form.code}
                    maxLength={30}
                    required
                    placeholder="Enter unique school code"
                    className={inputClass}
                    onChange={(event) =>
                      updateField(
                        "code",
                        event.target.value.toUpperCase()
                      )
                    }
                  />

                  {errors.code ? (

                    <p className={errorClass}>

                      {errors.code}

                    </p>

                  ) : (

                    <p className="mt-1.5 text-xs text-slate-500">

                      Unique identification code for the school.

                    </p>

                  )}

                </div>

                {/* EDUCATION BOARD */}

                <div>

                  <label
                    htmlFor="school-board"
                    className={labelClass}
                  >

                    Education Board *

                  </label>

                  <select
                    id="school-board"
                    value={form.board}
                    required
                    className={inputClass}
                    onChange={(event) =>
                      updateField(
                        "board",
                        event.target.value
                      )
                    }
                  >

                    <option value="">

                      Select board

                    </option>

                    {boards.map((board) => (

                      <option
                        key={board}
                        value={board}
                      >

                        {board}

                      </option>

                    ))}

                  </select>

                  {errors.board && (

                    <p className={errorClass}>

                      {errors.board}

                    </p>

                  )}

                </div>

                {/* AFFILIATION NUMBER */}

                <div>

                  <label
                    htmlFor="affiliation-number"
                    className={labelClass}
                  >

                    Affiliation Number

                  </label>

                  <input
                    id="affiliation-number"
                    type="text"
                    value={form.affiliationNumber}
                    placeholder="Enter affiliation number"
                    className={inputClass}
                    onChange={(event) =>
                      updateField(
                        "affiliationNumber",
                        event.target.value
                      )
                    }
                  />

                </div>

                {/* SCHOOL TYPE */}

                <div>

                  <label
                    htmlFor="school-type"
                    className={labelClass}
                  >

                    School Type *

                  </label>

                  <select
                    id="school-type"
                    value={form.schoolType}
                    required
                    className={inputClass}
                    onChange={(event) =>
                      updateField(
                        "schoolType",
                        event.target.value
                      )
                    }
                  >

                    <option value="">

                      Select school type

                    </option>

                    {schoolTypes.map((type) => (

                      <option
                        key={type}
                        value={type}
                      >

                        {type}

                      </option>

                    ))}

                  </select>

                  {errors.schoolType && (

                    <p className={errorClass}>

                      {errors.schoolType}

                    </p>

                  )}

                </div>

              </div>

            </section>

            {/* ================= CONTACT INFORMATION ================= */}

            <section className={cardClass}>

              <div className="mb-6 flex items-center gap-3">

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">

                  <Phone size={22} />

                </div>

                <div>

                  <h2 className="text-lg font-bold text-slate-900">

                    Contact Information

                  </h2>

                  <p className="text-sm text-slate-500">

                    Official school contact details.

                  </p>

                </div>

              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                {/* CONTACT PERSON */}

                <div>

                  <label
                    htmlFor="contact-person"
                    className={labelClass}
                  >

                    Contact Person *

                  </label>

                  <input
                    id="contact-person"
                    type="text"
                    value={form.contactPerson}
                    required
                    placeholder="Enter contact person name"
                    className={inputClass}
                    onChange={(event) =>
                      updateField(
                        "contactPerson",
                        event.target.value
                      )
                    }
                  />

                  {errors.contactPerson && (

                    <p className={errorClass}>

                      {errors.contactPerson}

                    </p>

                  )}

                </div>

                {/* EMAIL */}

                <div>

                  <label
                    htmlFor="school-email"
                    className={labelClass}
                  >

                    School Email *

                  </label>

                  <input
                    id="school-email"
                    type="email"
                    value={form.email}
                    required
                    placeholder="Enter official email"
                    className={inputClass}
                    onChange={(event) =>
                      updateField(
                        "email",
                        event.target.value
                      )
                    }
                  />

                  {errors.email && (

                    <p className={errorClass}>

                      {errors.email}

                    </p>

                  )}

                </div>

                {/* PHONE */}

                <div>

                  <label
                    htmlFor="school-phone"
                    className={labelClass}
                  >

                    Contact Number *

                  </label>

                  <div className="flex">

                    <span className="flex items-center rounded-l-lg border border-r-0 border-gray-300 bg-slate-50 px-3 text-sm text-slate-600">

                      +91

                    </span>

                    <input
                      id="school-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={form.phone}
                      required
                      placeholder="Enter mobile number"
                      className="min-w-0 flex-1 rounded-r-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-[#27348b]"
                      onChange={(event) =>
                        updateField(
                          "phone",
                          event.target.value.replace(
                            /\D/g,
                            ""
                          )
                        )
                      }
                    />

                  </div>

                  {errors.phone && (

                    <p className={errorClass}>

                      {errors.phone}

                    </p>

                  )}

                </div>

                {/* WEBSITE */}

                <div>

                  <label
                    htmlFor="school-website"
                    className={labelClass}
                  >

                    School Website

                  </label>

                  <input
                    id="school-website"
                    type="url"
                    value={form.website}
                    placeholder="https://"
                    className={inputClass}
                    onChange={(event) =>
                      updateField(
                        "website",
                        event.target.value
                      )
                    }
                  />

                  {errors.website && (

                    <p className={errorClass}>

                      {errors.website}

                    </p>

                  )}

                </div>

              </div>

            </section>

            {/* ================= ADDRESS INFORMATION ================= */}

            <section className={cardClass}>

              <div className="mb-6 flex items-center gap-3">

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">

                  <MapPin size={23} />

                </div>

                <div>

                  <h2 className="text-lg font-bold text-slate-900">

                    Address Information

                  </h2>

                  <p className="text-sm text-slate-500">

                    Enter the registered school address.

                  </p>

                </div>

              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                {/* ADDRESS */}

                <div className="sm:col-span-2">

                  <label
                    htmlFor="school-address"
                    className={labelClass}
                  >

                    Complete Address *

                  </label>

                  <textarea
                    id="school-address"
                    rows={3}
                    value={form.address}
                    required
                    placeholder="Enter complete school address"
                    className={inputClass}
                    onChange={(event) =>
                      updateField(
                        "address",
                        event.target.value
                      )
                    }
                  />

                  {errors.address && (

                    <p className={errorClass}>

                      {errors.address}

                    </p>

                  )}

                </div>

                {/* CITY */}

                <div>

                  <label
                    htmlFor="school-city"
                    className={labelClass}
                  >

                    City *

                  </label>

                  <input
                    id="school-city"
                    type="text"
                    value={form.city}
                    required
                    placeholder="Enter city"
                    className={inputClass}
                    onChange={(event) =>
                      updateField(
                        "city",
                        event.target.value
                      )
                    }
                  />

                  {errors.city && (

                    <p className={errorClass}>

                      {errors.city}

                    </p>

                  )}

                </div>

                {/* STATE */}

                <div>

                  <label
                    htmlFor="school-state"
                    className={labelClass}
                  >

                    State / Union Territory *

                  </label>

                  <select
                    id="school-state"
                    value={form.state}
                    required
                    className={inputClass}
                    onChange={(event) =>
                      updateField(
                        "state",
                        event.target.value
                      )
                    }
                  >

                    <option value="">

                      Select state

                    </option>

                    {states.map((state) => (

                      <option
                        key={state}
                        value={state}
                      >

                        {state}

                      </option>

                    ))}

                  </select>

                  {errors.state && (

                    <p className={errorClass}>

                      {errors.state}

                    </p>

                  )}

                </div>

                {/* PIN CODE */}

                <div>

                  <label
                    htmlFor="school-pincode"
                    className={labelClass}
                  >

                    PIN Code *

                  </label>

                  <input
                    id="school-pincode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={form.pincode}
                    required
                    placeholder="Enter 6-digit PIN code"
                    className={inputClass}
                    onChange={(event) =>
                      updateField(
                        "pincode",
                        event.target.value.replace(
                          /\D/g,
                          ""
                        )
                      )
                    }
                  />

                  {errors.pincode && (

                    <p className={errorClass}>

                      {errors.pincode}

                    </p>

                  )}

                </div>

              </div>

            </section>

          </div>

          {/* ================= RIGHT SIDE ================= */}

          <aside className="space-y-6">

            {/* ================= SCHOOL BRANDING ================= */}

            <section className={cardClass}>

              <div className="flex items-center gap-2">

                <Image
                  size={20}
                  className="text-[#27348b]"
                />

                <h2 className="font-bold text-slate-900">

                  School Branding

                </h2>

              </div>

              <div className="mt-6 flex flex-col items-center text-center">

                <div className="rounded-2xl border border-gray-200 bg-slate-50 p-3">

                  <img
                    src={DEFAULT_SCHOOL_LOGO}
                    alt="Default school logo"
                    className="h-24 w-24 rounded-xl object-contain"
                  />

                </div>

                <h3 className="mt-4 break-words font-semibold text-slate-900">

                  {form.name.trim() ||
                    "School Name"}

                </h3>

                <p className="mt-1 text-sm text-slate-500">

                  {[form.city, form.state]
                    .filter(Boolean)
                    .join(", ") ||
                    "School Location"}

                </p>

                <span className="mt-3 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">

                  Default School Logo

                </span>

              </div>

              <div className="mt-5 rounded-lg bg-slate-50 p-4">

                <div className="flex items-start gap-2">

                  <Info
                    size={17}
                    className="mt-0.5 shrink-0 text-[#27348b]"
                  />

                  <p className="text-xs leading-relaxed text-slate-600">

                    The default logo will be displayed
                    automatically. The School Admin can
                    upload or replace it from the School
                    Profile settings.

                  </p>

                </div>

              </div>

            </section>

            {/* ================= REGISTRATION PROGRESS ================= */}

            <section className={cardClass}>

              <div className="flex items-center justify-between gap-3">

                <h2 className="font-bold text-slate-900">

                  Form Completion

                </h2>

                <span className="text-lg font-bold text-[#27348b]">

                  {completionPercentage}%

                </span>

              </div>

              <div
                role="progressbar"
                aria-label="Required fields completed"
                aria-valuenow={completionPercentage}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"
              >

                <div
                  className="h-full rounded-full bg-[#27348b] transition-all duration-300"
                  style={{
                    width: `${completionPercentage}%`,
                  }}
                />

              </div>

              <p className="mt-3 text-xs text-slate-500">

                {completedFields} of{" "}

                {requiredFields.length} required fields filled.

              </p>

              <p className="mt-1 text-xs text-slate-400">

                Fields marked with * are mandatory.

              </p>

            </section>

            {/* ================= SCHOOL SUMMARY ================= */}

            <section className={cardClass}>

              <div className="flex items-center gap-2">

                <ClipboardList
                  size={20}
                  className="text-[#27348b]"
                />

                <h2 className="font-bold text-slate-900">

                  Registration Summary

                </h2>

              </div>

              <div className="mt-5 space-y-4">

                {[
                  {
                    label: "Organization",
                    value:
                      selectedOrganization?.name,
                  },
                  {
                    label: "School Name",
                    value: form.name,
                  },
                  {
                    label: "School Code",
                    value: form.code,
                  },
                  {
                    label: "Education Board",
                    value: form.board,
                  },
                  {
                    label: "School Type",
                    value: form.schoolType,
                  },
                  {
                    label: "Location",
                    value: [
                      form.city,
                      form.state,
                    ]
                      .filter(Boolean)
                      .join(", "),
                  },
                ].map((item) => (

                  <div
                    key={item.label}
                    className="border-b border-gray-100 pb-3 last:border-b-0 last:pb-0"
                  >

                    <p className="text-xs text-slate-500">

                      {item.label}

                    </p>

                    <p className="mt-1 break-words text-sm font-semibold text-slate-800">

                      {item.value || "—"}

                    </p>

                  </div>

                ))}

              </div>

            </section>

            {/* ================= NEXT STEPS ================= */}

            <section className={cardClass}>

              <h2 className="font-bold text-slate-900">

                After School Registration

              </h2>

              <div className="mt-4 space-y-4">

                {[
                  "Create the School Admin account",
                  "Assign an ERP subscription plan",
                  "Configure subscription and billing",
                  "Provide school login credentials",
                  "School Admin completes school branding",
                ].map((step) => (

                  <div
                    key={step}
                    className="flex items-start gap-3"
                  >

                    <CheckCircle2
                      size={17}
                      className="mt-0.5 shrink-0 text-slate-400"
                    />

                    <p className="text-sm text-slate-600">

                      {step}

                    </p>

                  </div>

                ))}

              </div>

            </section>

          </aside>

        </div>

        {/* ================= VALIDATION MESSAGE ================= */}

        {validationMessage && (

          <div
            role="status"
            className={`flex items-start gap-3 rounded-lg border p-4 text-sm ${
              validationPassed
                ? "border-blue-200 bg-blue-50 text-blue-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >

            {validationPassed ? (

              <Info
                size={20}
                className="shrink-0"
              />

            ) : (

              <AlertCircle
                size={20}
                className="shrink-0"
              />

            )}

            <p>{validationMessage}</p>

          </div>

        )}

        {/* ================= FORM ACTIONS ================= */}

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">

          <button
            type="button"
            onClick={() =>
              setShowResetConfirmation(true)
            }
            className={secondaryButton}
          >

            <RotateCcw size={17} />

            Reset Form

          </button>

          <div className="flex flex-wrap items-center gap-3">

            <Link
              to="/super-admin/schools"
              className={secondaryButton}
            >

              Cancel

            </Link>

            <button
              type="submit"
              className={secondaryButton}
            >

              <CheckCircle2 size={17} />

              Validate Form

            </button>

            <button
              type="button"
              disabled
              title="Available after backend integration"
              className={primaryButton}
            >

              <Save size={18} />

              Create School

            </button>

          </div>

        </div>

      </form>

      {/* ================= RESET CONFIRMATION ================= */}

      {showResetConfirmation && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Reset registration form"
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
          >

            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">

              <RotateCcw size={25} />

            </div>

            <h2 className="text-lg font-bold text-slate-900">

              Reset School Form?

            </h2>

            <p className="mt-3 text-sm leading-relaxed text-slate-600">

              All entered school information will be
              cleared. This action cannot be undone.

            </p>

            <div className="mt-6 flex justify-end gap-3">

              <button
                type="button"
                onClick={() =>
                  setShowResetConfirmation(false)
                }
                className={secondaryButton}
              >

                Cancel

              </button>

              <button
                type="button"
                onClick={resetForm}
                className={primaryButton}
              >

                Reset Form

              </button>

            </div>

          </div>

        </div>

      )}

    </div>

  );
}