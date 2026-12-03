import { useState } from "react";
import type { FormEvent } from "react";

import {
  Link,
  useParams,
  useSearchParams,
} from "react-router-dom";

import {
  ArrowLeft,
  ArrowRight,
  School,
  Building2,
  Users,
  GraduationCap,
  ShieldCheck,
  MapPin,
  Mail,
  Phone,
  Globe,
  Pencil,
  X,
  Save,
  ClipboardList,
  CreditCard,
  CalendarDays,
  IndianRupee,
  Info,
  UserRound,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

// =====================================================
// TYPES
// =====================================================

type SchoolStatus = "Active" | "Inactive";

interface SchoolProfile {
  id: string;
  name: string;
  code: string;
  organizationId: string;
  organizationName: string;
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
  logo_url: string | null;
  status: SchoolStatus;
  createdAt: string;
}

interface SchoolStatistics {
  totalStudents: number;
  totalTeachers: number;
  totalAdmins: number;
}

interface Subscription {
  id: string;
  planName: string;
  billingCycle: string;
  startDate: string;
  endDate: string;
  renewalDate: string;
  amount: number;
  status: string;
}

interface PaymentSummary {
  totalAmount: number;
  totalPaid: number;
  outstandingAmount: number;
  lastPaymentDate: string | null;
}

interface SchoolAdmin {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: "Active" | "Inactive";
}

interface SchoolDetailsData {
  school: SchoolProfile;
  statistics: SchoolStatistics;
  subscription: Subscription | null;
  paymentSummary: PaymentSummary | null;
  administrators: SchoolAdmin[];
}

interface SchoolEditForm {
  name: string;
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

type Tab =
  | "overview"
  | "subscription"
  | "payments"
  | "administrators";

// =====================================================
// CONFIGURATION
// =====================================================

const DEFAULT_SCHOOL_LOGO =
  `${import.meta.env.BASE_URL}default-school-logo.svg`;

const tabs: {
  id: Tab;
  label: string;
}[] = [
  { id: "overview", label: "Overview" },
  { id: "subscription", label: "Subscription" },
  { id: "payments", label: "Payments" },
  { id: "administrators", label: "School Admins" },
];

const initialForm: SchoolEditForm = {
  name: "",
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

const editableFields: {
  key: keyof SchoolEditForm;
  label: string;
  type?: string;
  required?: boolean;
}[] = [
  {
    key: "name",
    label: "School Name",
    required: true,
  },
  {
    key: "board",
    label: "Education Board",
    required: true,
  },
  {
    key: "affiliationNumber",
    label: "Affiliation Number",
  },
  {
    key: "schoolType",
    label: "School Type",
    required: true,
  },
  {
    key: "contactPerson",
    label: "Contact Person",
    required: true,
  },
  {
    key: "email",
    label: "Email Address",
    type: "email",
    required: true,
  },
  {
    key: "phone",
    label: "Contact Number",
    type: "tel",
    required: true,
  },
  {
    key: "website",
    label: "Website",
    type: "url",
  },
  {
    key: "city",
    label: "City",
    required: true,
  },
  {
    key: "state",
    label: "State",
    required: true,
  },
  {
    key: "pincode",
    label: "PIN Code",
    required: true,
  },
];

// =====================================================
// STYLES
// =====================================================

const cardClass =
  "rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6";

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#27348b] focus:ring-2 focus:ring-blue-100";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e296f] disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

// =====================================================
// LOCAL UI COMPONENTS
// =====================================================

function DetailItem({
  label,
  value,
}: {
  label: string;
  value?: string | number | null;
}) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500">
        {label}
      </p>

      <p className="mt-1.5 break-words text-sm font-semibold text-slate-800">
        {value === null ||
        value === undefined ||
        value === ""
          ? "—"
          : value}
      </p>
    </div>
  );
}

function StatusBadge({
  status,
}: {
  status?: string;
}) {
  const color =
    status === "Active" ||
    status === "Paid"
      ? "bg-emerald-50 text-emerald-700"
      : status === "Inactive" ||
        status === "Expired"
      ? "bg-red-50 text-red-700"
      : "bg-slate-100 text-slate-600";

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${color}`}
    >
      {status || "Unavailable"}
    </span>
  );
}

function formatCurrency(
  amount?: number | null
) {
  if (amount === null || amount === undefined) {
    return "—";
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(
  value?: string | null
) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function SchoolDetails() {

  // ================= ROUTE PARAMETERS =================

  const { id } = useParams<{ id: string }>();

  const [searchParams, setSearchParams] =
    useSearchParams();

  const isEditing =
    searchParams.get("mode") === "edit";

  // ================= SERVER DATA =================

  // Future backend API response will populate this state.
  // No dummy school information is stored here.

  const [details] =
    useState<SchoolDetailsData | null>(null);

  const school = details?.school;

  const statistics = details?.statistics;

  const subscription = details?.subscription;

  const paymentSummary = details?.paymentSummary;

  const administrators =
    details?.administrators ?? [];

  // ================= UI STATE =================

  const [activeTab, setActiveTab] =
    useState<Tab>("overview");

 const [form, setForm] =
  useState<Partial<SchoolEditForm>>({});

  const [errors, setErrors] = useState<
    Partial<Record<keyof SchoolEditForm, string>>
  >({});

  const [formMessage, setFormMessage] =
    useState("");

  // ================= SUMMARY CARDS =================

  const stats = [
    {
      title: "Total Students",
      value: statistics?.totalStudents,
      icon: GraduationCap,
      background: "bg-blue-50",
      color: "text-blue-600",
    },
    {
      title: "Total Teachers",
      value: statistics?.totalTeachers,
      icon: Users,
      background: "bg-purple-50",
      color: "text-purple-600",
    },
    {
      title: "School Administrators",
      value: statistics?.totalAdmins,
      icon: ShieldCheck,
      background: "bg-emerald-50",
      color: "text-emerald-600",
    },
    {
      title: "Subscription Status",
      value: details
        ? subscription?.status || "Not Assigned"
        : undefined,
      icon: ClipboardList,
      background: "bg-amber-50",
      color: "text-amber-600",
    },
  ];

  // ================= EDIT MODE =================

  function openEditForm() {
    if (!school) return;

    setForm({
      name: school.name,
      board: school.board,
      affiliationNumber: school.affiliationNumber,
      schoolType: school.schoolType,
      contactPerson: school.contactPerson,
      email: school.email,
      phone: school.phone,
      website: school.website,
      address: school.address,
      city: school.city,
      state: school.state,
      pincode: school.pincode,
    });

    setErrors({});
    setFormMessage("");

    const params = new URLSearchParams(searchParams);

    params.set("mode", "edit");

    setSearchParams(params);
  }

  function closeEditForm() {
  const params = new URLSearchParams(searchParams);

  params.delete("mode");

  setSearchParams(params, {
    replace: true,
  });

  setForm({});
  setErrors({});
  setFormMessage("");
}

  function updateField(
    key: keyof SchoolEditForm,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [key]: undefined,
    }));

    setFormMessage("");
  }

  // Supports direct navigation using ?mode=edit.
  // Once real school data is available, the existing
  // values will be used as the initial editable values.

  const editValues: SchoolEditForm = school
    ? {
        name: school.name,
        board: school.board,
        affiliationNumber: school.affiliationNumber,
        schoolType: school.schoolType,
        contactPerson: school.contactPerson,
        email: school.email,
        phone: school.phone,
        website: school.website,
        address: school.address,
        city: school.city,
        state: school.state,
        pincode: school.pincode,
        ...form,
      }
    : { ...initialForm, ...form };

  // ================= VALIDATION =================

  function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!school) return;

    const newErrors: Partial<
      Record<keyof SchoolEditForm, string>
    > = {};

    editableFields.forEach((field) => {
      if (
        field.required &&
        !editValues[field.key].trim()
      ) {
        newErrors[field.key] =
          `${field.label} is required.`;
      }
    });

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        editValues.email.trim()
      )
    ) {
      newErrors.email =
        "Enter a valid email address.";
    }

    if (
      !/^[6-9]\d{9}$/.test(
        editValues.phone.trim()
      )
    ) {
      newErrors.phone =
        "Enter a valid 10-digit mobile number.";
    }

    if (!editValues.address.trim()) {
      newErrors.address =
        "Address is required.";
    }

    if (
      !/^[1-9]\d{5}$/.test(
        editValues.pincode.trim()
      )
    ) {
      newErrors.pincode =
        "Enter a valid 6-digit PIN code.";
    }

    if (editValues.website.trim()) {
      try {
        const url = new URL(editValues.website);

        if (
          url.protocol !== "http:" &&
          url.protocol !== "https:"
        ) {
          throw new Error("Invalid URL");
        }
      } catch {
        newErrors.website =
          "Enter a valid website URL.";
      }
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      setFormMessage(
        "Please correct the highlighted fields."
      );

      return;
    }

    setFormMessage(
      "Form validation passed. Saving changes requires backend integration."
    );
  }

  // =====================================================
  // PAGE UI
  // =====================================================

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
          School Details
        </span>

      </div>

      {/* ================= PAGE HEADER ================= */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            School Details
          </h1>

          <p className="mt-1 text-sm text-slate-500 sm:text-base">
            View school information, subscription,
            payments and administrator accounts.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">

          <Link
            to="/super-admin/schools"
            className={secondaryButton}
          >
            <ArrowLeft size={18} />
            Back to Schools
          </Link>

          <button
            type="button"
            disabled={!school}
            onClick={openEditForm}
            className={primaryButton}
          >
            <Pencil size={17} />
            Edit School
          </button>

        </div>

      </div>

      {/* ================= DATA NOTICE ================= */}

      {!details && (
        <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4">

          <Info
            size={20}
            className="mt-0.5 shrink-0 text-blue-600"
          />

          <div>
            <p className="text-sm font-semibold text-blue-900">
              School information unavailable
            </p>

            <p className="mt-1 text-xs leading-relaxed text-blue-700">
              School information will be displayed
              after backend integration.
            </p>
          </div>

        </div>
      )}

      {/* ================= SCHOOL PROFILE HEADER ================= */}

      <section className={cardClass}>

        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">

          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">

            {/* SCHOOL LOGO */}

            <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl border border-gray-200 bg-slate-50 p-3">

              <img
                key={school?.logo_url || "default-logo"}
                src={
                  school?.logo_url?.trim() ||
                  DEFAULT_SCHOOL_LOGO
                }
                alt={
                  school?.name
                    ? `${school.name} logo`
                    : "Default school logo"
                }
                className="h-full w-full object-contain"
                onError={(event) => {
                  const image = event.currentTarget;

                  if (
                    image.dataset.fallback !== "true"
                  ) {
                    image.dataset.fallback = "true";
                    image.src = DEFAULT_SCHOOL_LOGO;
                  }
                }}
              />

            </div>

            {/* SCHOOL IDENTITY */}

            <div>

              <div className="flex flex-wrap items-center gap-3">

                <h2 className="text-2xl font-bold text-slate-900">

                  {school?.name || "School Profile"}

                </h2>

                <StatusBadge status={school?.status} />

              </div>

              <div className="mt-3 space-y-2">

                <div className="flex items-center gap-2 text-sm text-slate-600">

                  <School
                    size={17}
                    className="text-[#27348b]"
                  />

                  School Code: {school?.code || "—"}

                </div>

                <div className="flex items-center gap-2 text-sm text-slate-600">

                  <Building2
                    size={17}
                    className="text-[#27348b]"
                  />

                  {school?.organizationName || "—"}

                </div>

                <div className="flex items-center gap-2 text-sm text-slate-600">

                  <MapPin
                    size={17}
                    className="text-[#27348b]"
                  />

                  {[
                    school?.city,
                    school?.state,
                  ]
                    .filter(Boolean)
                    .join(", ") || "—"}

                </div>

              </div>

            </div>

          </div>

          <div className="space-y-3 rounded-xl border border-gray-200 bg-slate-50 p-4 md:min-w-56">

            <DetailItem
              label="Registered On"
              value={formatDate(school?.createdAt)}
            />

            <DetailItem
              label="School ID"
              value={school?.id || id}
            />

            <DetailItem
              label="Education Board"
              value={school?.board}
            />

          </div>

        </div>

      </section>

      {/* ================= SUMMARY CARDS ================= */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {stats.map((stat) => {

          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className={cardClass}
            >

              <div className="flex items-center justify-between gap-3">

                <div>
                  <p className="text-sm font-medium text-slate-500">
                    {stat.title}
                  </p>

                  <h2 className="mt-2 text-2xl font-bold text-slate-900">

                    {stat.value?.toLocaleString("en-IN") ??
                      "—"}

                  </h2>
                </div>

                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${stat.background} ${stat.color}`}
                >
                  <Icon size={24} />
                </div>

              </div>

            </div>
          );
        })}

      </div>

      {/* ================= TABS ================= */}

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white px-4 shadow-sm">

        <div
          role="tablist"
          aria-label="School details sections"
          className="flex min-w-max gap-6"
        >

          {tabs.map((tab) => (

            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap border-b-2 px-2 py-4 text-sm font-semibold transition ${
                activeTab === tab.id
                  ? "border-[#27348b] text-[#27348b]"
                  : "border-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>

          ))}

        </div>

      </div>

      {/* ================================================= */}
      {/* OVERVIEW TAB */}
      {/* ================================================= */}

      {activeTab === "overview" && (

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">

          {/* SCHOOL INFORMATION */}

          <section className={cardClass}>

            <div className="mb-6 flex items-center gap-3">

              <div className="rounded-lg bg-blue-50 p-3 text-[#27348b]">
                <School size={23} />
              </div>

              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  School Information
                </h2>

                <p className="text-sm text-slate-500">
                  Official school registration details.
                </p>
              </div>

            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

              <DetailItem
                label="School Name"
                value={school?.name}
              />

              <DetailItem
                label="School Code"
                value={school?.code}
              />

              <DetailItem
                label="Organization"
                value={school?.organizationName}
              />

              <DetailItem
                label="Education Board"
                value={school?.board}
              />

              <DetailItem
                label="Affiliation Number"
                value={school?.affiliationNumber}
              />

              <DetailItem
                label="School Type"
                value={school?.schoolType}
              />

              <DetailItem
                label="Registration Date"
                value={formatDate(school?.createdAt)}
              />

              <DetailItem
                label="School Status"
                value={school?.status}
              />

            </div>

          </section>

          {/* CONTACT INFORMATION */}

          <section className={cardClass}>

            <div className="mb-6 flex items-center gap-3">

              <div className="rounded-lg bg-emerald-50 p-3 text-emerald-600">
                <Phone size={23} />
              </div>

              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Contact Information
                </h2>

                <p className="text-sm text-slate-500">
                  Official contact and communication details.
                </p>
              </div>

            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

              <div className="flex items-start gap-3">

                <UserRound
                  size={19}
                  className="mt-1 shrink-0 text-slate-400"
                />

                <DetailItem
                  label="Contact Person"
                  value={school?.contactPerson}
                />

              </div>

              <div className="flex items-start gap-3">

                <Mail
                  size={19}
                  className="mt-1 shrink-0 text-slate-400"
                />

                <DetailItem
                  label="Email Address"
                  value={school?.email}
                />

              </div>

              <div className="flex items-start gap-3">

                <Phone
                  size={19}
                  className="mt-1 shrink-0 text-slate-400"
                />

                <DetailItem
                  label="Contact Number"
                  value={school?.phone}
                />

              </div>

              <div className="flex items-start gap-3">

                <Globe
                  size={19}
                  className="mt-1 shrink-0 text-slate-400"
                />

                <DetailItem
                  label="School Website"
                  value={school?.website}
                />

              </div>

            </div>

          </section>

          {/* ADDRESS INFORMATION */}

          <section className={cardClass}>

            <div className="mb-6 flex items-center gap-3">

              <div className="rounded-lg bg-amber-50 p-3 text-amber-600">
                <MapPin size={23} />
              </div>

              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Address Information
                </h2>

                <p className="text-sm text-slate-500">
                  Registered school location.
                </p>
              </div>

            </div>

            <div className="space-y-5">

              <DetailItem
                label="Complete Address"
                value={school?.address}
              />

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">

                <DetailItem
                  label="City"
                  value={school?.city}
                />

                <DetailItem
                  label="State"
                  value={school?.state}
                />

                <DetailItem
                  label="PIN Code"
                  value={school?.pincode}
                />

              </div>

            </div>

          </section>

          {/* SCHOOL BRANDING */}

          <section className={cardClass}>

            <div className="mb-6 flex items-center gap-3">

              <div className="rounded-lg bg-indigo-50 p-3 text-indigo-600">
                <School size={23} />
              </div>

              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  School Branding
                </h2>

                <p className="text-sm text-slate-500">
                  School logo and visual identity.
                </p>
              </div>

            </div>

            <div className="flex flex-wrap items-center gap-5">

              <img
                key={school?.logo_url || "branding-default"}
                src={
                  school?.logo_url?.trim() ||
                  DEFAULT_SCHOOL_LOGO
                }
                alt="School branding logo"
                className="h-20 w-20 rounded-xl border border-gray-200 object-contain p-2"
                onError={(event) => {
                  const image = event.currentTarget;

                  if (
                    image.dataset.fallback !== "true"
                  ) {
                    image.dataset.fallback = "true";
                    image.src = DEFAULT_SCHOOL_LOGO;
                  }
                }}
              />

              <div>

                <p className="font-semibold text-slate-800">

                  {!school
                    ? "Default Logo Preview"
                    : school.logo_url?.trim()
                    ? "Custom School Logo"
                    : "Default School Logo"}

                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Managed by School Admin
                </p>

              </div>

            </div>

            <div className="mt-5 flex items-start gap-2 rounded-lg bg-slate-50 p-3">

              <Info
                size={17}
                className="mt-0.5 shrink-0 text-[#27348b]"
              />

              <p className="text-xs leading-relaxed text-slate-600">

                Only the School Admin can upload,
                replace or remove the school's logo
                from School Profile settings.

              </p>

            </div>

          </section>

        </div>

      )}

      {/* ================================================= */}
      {/* SUBSCRIPTION TAB */}
      {/* ================================================= */}

      {activeTab === "subscription" && (

        <section className={cardClass}>

          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">

            <div className="flex items-center gap-3">

              <div className="rounded-lg bg-indigo-50 p-3 text-indigo-600">
                <ClipboardList size={24} />
              </div>

              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Current Subscription
                </h2>

                <p className="text-sm text-slate-500">
                  ERP plan, validity and billing information.
                </p>
              </div>

            </div>

            <Link
              to="/super-admin/subscriptions"
              className={primaryButton}
            >
              Manage Subscription
              <ArrowRight size={17} />
            </Link>

          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">

            <div className="rounded-xl border border-gray-200 p-4">

              <ClipboardList
                size={21}
                className="mb-3 text-[#27348b]"
              />

              <DetailItem
                label="Subscription Plan"
                value={subscription?.planName}
              />

            </div>

            <div className="rounded-xl border border-gray-200 p-4">

              <IndianRupee
                size={21}
                className="mb-3 text-emerald-600"
              />

              <DetailItem
                label="Subscription Amount"
                value={formatCurrency(subscription?.amount)}
              />

            </div>

            <div className="rounded-xl border border-gray-200 p-4">

              <CalendarDays
                size={21}
                className="mb-3 text-amber-600"
              />

              <DetailItem
                label="Billing Cycle"
                value={subscription?.billingCycle}
              />

            </div>

            <DetailItem
              label="Start Date"
              value={formatDate(subscription?.startDate)}
            />

            <DetailItem
              label="Expiry Date"
              value={formatDate(subscription?.endDate)}
            />

            <DetailItem
              label="Renewal Date"
              value={formatDate(subscription?.renewalDate)}
            />

            <div>
              <p className="mb-2 text-xs font-medium text-slate-500">
                Subscription Status
              </p>

              <StatusBadge
                status={subscription?.status}
              />
            </div>

          </div>

          {!subscription && (

            <div className="mt-6 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">

              {!details
                ? "Subscription information is unavailable."
                : "No subscription has been assigned to this school."}

            </div>

          )}

          <div className="mt-6 flex flex-wrap gap-3 border-t border-gray-100 pt-5">

            <Link
              to="/super-admin/subscription-plans"
              className={secondaryButton}
            >
              View Subscription Plans
            </Link>

            <Link
              to="/super-admin/renewals"
              className={secondaryButton}
            >
              Manage Renewals
            </Link>

          </div>

        </section>

      )}

      {/* ================================================= */}
      {/* PAYMENTS TAB */}
      {/* ================================================= */}

      {activeTab === "payments" && (

        <div className="space-y-6">

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

            {[
              {
                label: "Total Billable Amount",
                value: paymentSummary?.totalAmount,
                color: "text-blue-700",
                background: "bg-blue-50",
              },
              {
                label: "Total Paid",
                value: paymentSummary?.totalPaid,
                color: "text-emerald-700",
                background: "bg-emerald-50",
              },
              {
                label: "Outstanding Amount",
                value: paymentSummary?.outstandingAmount,
                color: "text-orange-700",
                background: "bg-orange-50",
              },
            ].map((item) => (

              <div
                key={item.label}
                className={`rounded-xl border border-gray-200 p-5 ${item.background}`}
              >

                <p className={`text-sm font-medium ${item.color}`}>
                  {item.label}
                </p>

                <h3 className={`mt-3 text-2xl font-bold ${item.color}`}>
                  {formatCurrency(item.value)}
                </h3>

              </div>

            ))}

          </div>

          <section className={cardClass}>

            <div className="flex flex-wrap items-center justify-between gap-4">

              <div className="flex items-center gap-3">

                <div className="rounded-lg bg-blue-50 p-3 text-[#27348b]">
                  <CreditCard size={23} />
                </div>

                <div>

                  <h2 className="text-lg font-bold text-slate-900">
                    Payment Overview
                  </h2>

                  <p className="text-sm text-slate-500">
                    ERP subscription payments received
                    from this school.
                  </p>

                </div>

              </div>

              <Link
                to="/super-admin/payments"
                className={primaryButton}
              >
                Manage Payments
                <ArrowRight size={17} />
              </Link>

            </div>

            <div className="mt-6 rounded-lg border border-gray-200 p-4">

              <DetailItem
                label="Last Payment Date"
                value={formatDate(
                  paymentSummary?.lastPaymentDate
                )}
              />

            </div>

            {!paymentSummary && (

              <div className="mt-5 py-8 text-center">

                <CreditCard
                  size={36}
                  className="mx-auto mb-3 text-slate-400"
                />

                <p className="font-semibold text-slate-700">

                  {!details
                    ? "Payment information unavailable"
                    : "No payment information found"}

                </p>

              </div>

            )}

          </section>

        </div>

      )}

      {/* ================================================= */}
      {/* SCHOOL ADMINISTRATORS TAB */}
      {/* ================================================= */}

      {activeTab === "administrators" && (

        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">

          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 p-5">

            <div>

              <h2 className="text-lg font-bold text-slate-900">
                Assigned School Administrators
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Administrator accounts associated with this school.
              </p>

            </div>

            <Link
              to="/super-admin/school-admins"
              className={primaryButton}
            >
              <ShieldCheck size={18} />
              Manage School Admins
            </Link>

          </div>

          <div className="overflow-x-auto">

            <table className="w-full min-w-[700px] text-left text-sm">

              <thead className="bg-slate-50 text-slate-600">

                <tr>
                  {[
                    "Administrator",
                    "Email",
                    "Phone",
                    "Status",
                  ].map((heading) => (

                    <th
                      key={heading}
                      className="px-5 py-4 font-semibold"
                    >
                      {heading}
                    </th>

                  ))}
                </tr>

              </thead>

              <tbody className="divide-y divide-gray-100">

                {administrators.length > 0 ? (

                  administrators.map((admin) => (

                    <tr key={admin.id}>

                      <td className="px-5 py-4">

                        <div className="flex items-center gap-3">

                          <div className="rounded-lg bg-blue-50 p-2 text-[#27348b]">
                            <UserRound size={20} />
                          </div>

                          <span className="font-semibold text-slate-800">
                            {admin.name}
                          </span>

                        </div>

                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {admin.email}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {admin.phone}
                      </td>

                      <td className="px-5 py-4">
                        <StatusBadge status={admin.status} />
                      </td>

                    </tr>

                  ))

                ) : (

                  <tr>

                    <td
                      colSpan={4}
                      className="px-5 py-14 text-center"
                    >

                      <ShieldCheck
                        size={36}
                        className="mx-auto mb-3 text-slate-400"
                      />

                      <p className="font-semibold text-slate-700">

                        {!details
                          ? "Administrator information unavailable"
                          : "No administrators assigned"}

                      </p>

                    </td>

                  </tr>

                )}

              </tbody>

            </table>

          </div>

        </section>

      )}

      {/* ================================================= */}
      {/* EDIT SCHOOL MODAL */}
      {/* ================================================= */}

      {isEditing && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-school-title"
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
          >

            {/* MODAL HEADER */}

            <div className="flex items-center justify-between border-b border-gray-200 p-5">

              <div>

                <h2
                  id="edit-school-title"
                  className="text-xl font-bold text-slate-900"
                >
                  Edit School
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Update registered school information.
                </p>

              </div>

              <button
                type="button"
                onClick={closeEditForm}
                aria-label="Close edit form"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={22} />
              </button>

            </div>

            {/* MODAL BODY */}

            <form
              onSubmit={handleSubmit}
              noValidate
              className="flex min-h-0 flex-col"
            >

              <div className="space-y-5 overflow-y-auto p-6">

                {!school && (

                  <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">

                    <Info
                      size={19}
                      className="shrink-0"
                    />

                    School information must be loaded
                    before editing is available.

                  </div>

                )}

                {/* READ-ONLY INFORMATION */}

                <div className="grid grid-cols-1 gap-4 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">

                  <DetailItem
                    label="School Code"
                    value={school?.code}
                  />

                  <DetailItem
                    label="Organization"
                    value={school?.organizationName}
                  />

                </div>

                {/* EDITABLE FIELDS */}

                <fieldset
                  disabled={!school}
                  className="grid grid-cols-1 gap-5 sm:grid-cols-2 disabled:opacity-60"
                >

                  {editableFields.map((field) => (

                    <div key={field.key}>

                      <label
                        htmlFor={`edit-${field.key}`}
                        className="mb-1.5 block text-sm font-medium text-slate-700"
                      >

                        {field.label}

                        {field.required && (
                          <span className="text-red-500">
                            {" "}*
                          </span>
                        )}

                      </label>

                      <input
                        id={`edit-${field.key}`}
                        type={field.type || "text"}
                        value={editValues[field.key]}
                        required={field.required}
                        maxLength={
                          field.key === "phone"
                            ? 10
                            : field.key === "pincode"
                            ? 6
                            : undefined
                        }
                        className={inputClass}
                        onChange={(event) => {

                          const value =
                            field.key === "phone" ||
                            field.key === "pincode"
                              ? event.target.value.replace(/\D/g, "")
                              : event.target.value;

                          updateField(
                            field.key,
                            value
                          );

                        }}
                      />

                      {errors[field.key] && (

                        <p className="mt-1 text-xs text-red-600">

                          {errors[field.key]}

                        </p>

                      )}

                    </div>

                  ))}

                  <div className="sm:col-span-2">

                    <label
                      htmlFor="edit-address"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Complete Address *
                    </label>

                    <textarea
                      id="edit-address"
                      rows={3}
                      value={editValues.address}
                      className={inputClass}
                      required
                      onChange={(event) =>
                        updateField(
                          "address",
                          event.target.value
                        )
                      }
                    />

                    {errors.address && (

                      <p className="mt-1 text-xs text-red-600">
                        {errors.address}
                      </p>

                    )}

                  </div>

                </fieldset>

                {/* LOGO NOTICE */}

                <div className="rounded-lg bg-slate-50 p-4 text-xs text-slate-600">

                  School logo is managed by the
                  School Admin. Logo changes are
                  not available from this panel.

                </div>

                {/* VALIDATION MESSAGE */}

                {formMessage && (

                  <div
                    role="status"
                    className={`flex items-start gap-2 rounded-lg p-3 text-sm ${
                      Object.values(errors).some(Boolean)
                        ? "bg-red-50 text-red-700"
                        : "bg-blue-50 text-blue-700"
                    }`}
                  >

                    {Object.values(errors).some(Boolean) ? (

                      <AlertCircle
                        size={19}
                        className="shrink-0"
                      />

                    ) : (

                      <Info
                        size={19}
                        className="shrink-0"
                      />

                    )}

                    {formMessage}

                  </div>

                )}

              </div>

              {/* MODAL FOOTER */}

              <div className="flex flex-wrap justify-end gap-3 border-t border-gray-200 bg-slate-50 p-5">

                <button
                  type="button"
                  onClick={closeEditForm}
                  className={secondaryButton}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={!school}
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
                  <Save size={17} />
                  Save Changes
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  );
}