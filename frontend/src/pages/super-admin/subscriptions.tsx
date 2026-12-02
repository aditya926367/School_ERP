import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";

import {
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Plus,
  Search,
  Eye,
  Pencil,
  X,
  School,
  Package,
  IndianRupee,
  CalendarDays,
  Info,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  RefreshCw,
  Save,
  PauseCircle,
  ArrowRight,
} from "lucide-react";

// =====================================================
// TYPES
// =====================================================

type SubscriptionStatus =
  | "Active"
  | "Pending"
  | "Expired"
  | "Suspended"
  | "Cancelled";

type PricingModel =
  | "Fixed Pricing"
  | "Per Student";

type BillingCycle =
  | "Monthly"
  | "Quarterly"
  | "Half-Yearly"
  | "Yearly";

interface SchoolOption {
  id: string;
  name: string;
  code: string;
  logo_url: string | null;
  studentCount: number;
  status: "Active" | "Inactive";
}

interface PlanOption {
  id: string;
  name: string;
  code: string;
  pricingModel: PricingModel;
  billingCycle: BillingCycle;
  price: number;
  setupFee: number;
  studentLimit: number | null;
  features: string[];
  status: "Active" | "Inactive";
}

interface SubscriptionRecord {
  id: string;
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  schoolLogoUrl: string | null;
  planId: string;
  planName: string;
  pricingModel: PricingModel;
  billingCycle: BillingCycle;
  studentCount: number;
  agreedPrice: number;
  setupFee: number;
  discount: number;
  totalAmount: number;
  startDate: string;
  endDate: string;
  status: SubscriptionStatus;
  notes: string;
  createdAt: string;
}

interface SubscriptionForm {
  schoolId: string;
  planId: string;
  pricingModel: PricingModel | "";
  billingCycle: BillingCycle | "";
  studentCount: string;
  agreedPrice: string;
  setupFee: string;
  discount: string;
  startDate: string;
  endDate: string;
  notes: string;
}

// =====================================================
// CONFIGURATION
// =====================================================

const PAGE_SIZE = 10;

const DEFAULT_SCHOOL_LOGO =
  `${import.meta.env.BASE_URL}default-school-logo.svg`;

const subscriptionStatuses: SubscriptionStatus[] = [
  "Active",
  "Pending",
  "Expired",
  "Suspended",
  "Cancelled",
];

const billingCycles: BillingCycle[] = [
  "Monthly",
  "Quarterly",
  "Half-Yearly",
  "Yearly",
];

const initialForm: SubscriptionForm = {
  schoolId: "",
  planId: "",
  pricingModel: "",
  billingCycle: "",
  studentCount: "",
  agreedPrice: "",
  setupFee: "",
  discount: "",
  startDate: "",
  endDate: "",
  notes: "",
};

// =====================================================
// STYLES
// =====================================================

const cardClass =
  "rounded-xl border border-gray-200 bg-white p-5 shadow-sm";

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#27348b] focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100";

const labelClass =
  "mb-1.5 block text-sm font-medium text-slate-700";

const errorClass =
  "mt-1 text-xs text-red-600";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e296f] disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

// =====================================================
// HELPERS
// =====================================================

function formatCurrency(
  amount?: number | null
) {
  if (
    amount === undefined ||
    amount === null ||
    !Number.isFinite(amount)
  ) {
    return "—";
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value?: string | null) {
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

function validMoney(value: string) {
  return (
    /^\d+(\.\d{1,2})?$/.test(value.trim()) &&
    Number.isFinite(Number(value)) &&
    Number(value) >= 0
  );
}

function validStudentCount(value: string) {
  return (
    /^\d+$/.test(value.trim()) &&
    Number.isSafeInteger(Number(value)) &&
    Number(value) >= 0
  );
}

// =====================================================
// LOCAL UI COMPONENTS
// =====================================================

function StatusBadge({
  status,
}: {
  status: SubscriptionStatus;
}) {
  const colors: Record<SubscriptionStatus, string> = {
    Active: "bg-emerald-50 text-emerald-700",
    Pending: "bg-amber-50 text-amber-700",
    Expired: "bg-red-50 text-red-700",
    Suspended: "bg-orange-50 text-orange-700",
    Cancelled: "bg-slate-100 text-slate-600",
  };

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${colors[status]}`}
    >
      {status}
    </span>
  );
}

function SchoolLogo({
  name,
  logo,
}: {
  name: string;
  logo: string | null;
}) {
  return (
    <img
      key={logo || "default-logo"}
      src={logo?.trim() || DEFAULT_SCHOOL_LOGO}
      alt={`${name} logo`}
      className="h-11 w-11 shrink-0 rounded-lg border border-gray-200 bg-white object-contain p-1"
      onError={(event) => {
        const image = event.currentTarget;

        if (image.dataset.fallback !== "true") {
          image.dataset.fallback = "true";
          image.src = DEFAULT_SCHOOL_LOGO;
        }
      }}
    />
  );
}

function DetailItem({
  label,
  value,
}: {
  label: string;
  value?: string | number | null;
}) {
  return (
    <div className="rounded-lg border border-gray-200 p-4">
      <p className="text-xs text-slate-500">
        {label}
      </p>

      <p className="mt-1.5 break-words text-sm font-semibold text-slate-800">
        {value === undefined ||
        value === null ||
        value === ""
          ? "—"
          : value}
      </p>
    </div>
  );
}

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function Subscriptions() {

  // ===================================================
  // SERVER DATA STATES
  // ===================================================

  // These states will receive real backend data.
  // null means data is not available yet.

  const [subscriptions] =
    useState<SubscriptionRecord[] | null>(null);

  const [schools] =
    useState<SchoolOption[] | null>(null);

  const [plans] =
    useState<PlanOption[] | null>(null);

  const records = subscriptions ?? [];

  const activeSchools = (schools ?? []).filter(
    (school) => school.status === "Active"
  );

  const activePlans = (plans ?? []).filter(
    (plan) => plan.status === "Active"
  );

  // ===================================================
  // FILTER STATES
  // ===================================================

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] =
    useState("All");

  const [planFilter, setPlanFilter] =
    useState("All");

  const [billingFilter, setBillingFilter] =
    useState("All");

  const [currentPage, setCurrentPage] =
    useState(1);

  // ===================================================
  // MODAL STATES
  // ===================================================

  const [showForm, setShowForm] =
    useState(false);

  const [editingSubscription, setEditingSubscription] =
    useState<SubscriptionRecord | null>(null);

  const [viewSubscription, setViewSubscription] =
    useState<SubscriptionRecord | null>(null);

  const [statusSubscription, setStatusSubscription] =
    useState<SubscriptionRecord | null>(null);

  const [newStatus, setNewStatus] =
    useState<SubscriptionStatus | "">("");

  // ===================================================
  // FORM STATES
  // ===================================================

  const [form, setForm] =
    useState<SubscriptionForm>(initialForm);

  const [errors, setErrors] = useState<
    Partial<Record<keyof SubscriptionForm, string>>
  >({});

  const [formMessage, setFormMessage] =
    useState("");

  // ===================================================
  // SELECTED SCHOOL AND PLAN
  // ===================================================

  const selectedSchool = (schools ?? []).find(
    (school) => school.id === form.schoolId
  );

  const selectedPlan = (plans ?? []).find(
    (plan) => plan.id === form.planId
  );

  // ===================================================
  // SUMMARY CARDS
  // ===================================================

  const stats = [
    {
      title: "Total Subscriptions",
      value: subscriptions?.length,
      description: "Registered school subscriptions",
      icon: ClipboardCheck,
      background: "bg-blue-50",
      color: "text-blue-600",
    },
    {
      title: "Active Subscriptions",
      value: subscriptions?.filter(
        (subscription) =>
          subscription.status === "Active"
      ).length,
      description: "Currently active ERP subscriptions",
      icon: CheckCircle2,
      background: "bg-emerald-50",
      color: "text-emerald-600",
    },
    {
      title: "Pending Subscriptions",
      value: subscriptions?.filter(
        (subscription) =>
          subscription.status === "Pending"
      ).length,
      description: "Awaiting activation",
      icon: Clock,
      background: "bg-amber-50",
      color: "text-amber-600",
    },
    {
      title: "Expired Subscriptions",
      value: subscriptions?.filter(
        (subscription) =>
          subscription.status === "Expired"
      ).length,
      description: "Subscriptions requiring renewal",
      icon: XCircle,
      background: "bg-red-50",
      color: "text-red-600",
    },
  ];

  // ===================================================
  // SEARCH AND FILTERS
  // ===================================================

  const filteredSubscriptions = records.filter(
    (subscription) => {

      const keyword = search.trim().toLowerCase();

      const matchesSearch = [
        subscription.schoolName,
        subscription.schoolCode,
        subscription.planName,
        subscription.billingCycle,
        subscription.pricingModel,
      ].some((value) =>
        (value ?? "").toLowerCase().includes(keyword)
      );

      const matchesStatus =
        statusFilter === "All" ||
        subscription.status === statusFilter;

      const matchesPlan =
        planFilter === "All" ||
        subscription.planId === planFilter;

      const matchesBilling =
        billingFilter === "All" ||
        subscription.billingCycle === billingFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPlan &&
        matchesBilling
      );
    }
  );

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredSubscriptions.length / PAGE_SIZE
    )
  );

  const safePage = Math.min(
    currentPage,
    totalPages
  );

  const startIndex =
    (safePage - 1) * PAGE_SIZE;

  const visibleSubscriptions =
    filteredSubscriptions.slice(
      startIndex,
      startIndex + PAGE_SIZE
    );

  const hasFilters =
    search.trim() !== "" ||
    statusFilter !== "All" ||
    planFilter !== "All" ||
    billingFilter !== "All";

  function resetFilters() {
    setSearch("");
    setStatusFilter("All");
    setPlanFilter("All");
    setBillingFilter("All");
    setCurrentPage(1);
  }

  // ===================================================
  // FORM HANDLERS
  // ===================================================

  function updateField<K extends keyof SubscriptionForm>(
    field: K,
    value: SubscriptionForm[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));

    setFormMessage("");
  }

  function openAddForm() {
    setEditingSubscription(null);
    setForm({ ...initialForm });
    setErrors({});
    setFormMessage("");
    setShowForm(true);
  }

  function openEditForm(
    subscription: SubscriptionRecord
  ) {
    setEditingSubscription(subscription);

    setForm({
      schoolId: subscription.schoolId,
      planId: subscription.planId,
      pricingModel: subscription.pricingModel,
      billingCycle: subscription.billingCycle,
      studentCount: String(subscription.studentCount),
      agreedPrice: String(subscription.agreedPrice),
      setupFee: String(subscription.setupFee),
      discount: String(subscription.discount),
      startDate: subscription.startDate.slice(0, 10),
      endDate: subscription.endDate.slice(0, 10),
      notes: subscription.notes,
    });

    setErrors({});
    setFormMessage("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingSubscription(null);
    setForm({ ...initialForm });
    setErrors({});
    setFormMessage("");
  }

  // ===================================================
  // SCHOOL SELECTION
  // ===================================================

  function handleSchoolChange(schoolId: string) {

    const school = activeSchools.find(
      (item) => item.id === schoolId
    );

    setForm((previous) => ({
      ...previous,
      schoolId,
      studentCount: school
        ? String(school.studentCount)
        : "",
    }));

    setErrors({});
    setFormMessage("");
  }

  // ===================================================
  // PLAN SELECTION
  // ===================================================

  function handlePlanChange(planId: string) {

    const plan = activePlans.find(
      (item) => item.id === planId
    );

    setForm((previous) => ({
      ...previous,
      planId,
      pricingModel: plan?.pricingModel ?? "",
      billingCycle: plan?.billingCycle ?? "",
      agreedPrice: plan ? String(plan.price) : "",
      setupFee: plan ? String(plan.setupFee) : "",
      discount: "",
    }));

    setErrors({});
    setFormMessage("");
  }

  // ===================================================
  // ESTIMATED SUBSCRIPTION CALCULATION
  // ===================================================

  // Frontend calculation is only an estimate.
  // Final financial calculation will be done by backend.

  const hasValidPrice =
    Boolean(form.pricingModel) &&
    validMoney(form.agreedPrice);

  const hasValidStudents =
    form.pricingModel !== "Per Student" ||
    validStudentCount(form.studentCount);

  const baseAmount =
    hasValidPrice && hasValidStudents
      ? form.pricingModel === "Per Student"
        ? Number(form.agreedPrice) *
          Number(form.studentCount)
        : Number(form.agreedPrice)
      : null;

  const setupAmount = form.setupFee.trim()
    ? validMoney(form.setupFee)
      ? Number(form.setupFee)
      : null
    : 0;

  const discountAmount = form.discount.trim()
    ? validMoney(form.discount)
      ? Number(form.discount)
      : null
    : 0;

  const subtotal =
    baseAmount !== null && setupAmount !== null
      ? baseAmount + setupAmount
      : null;

  const totalAmount =
    subtotal !== null &&
    discountAmount !== null &&
    discountAmount <= subtotal
      ? Math.round(
          (subtotal - discountAmount) * 100
        ) / 100
      : null;

  // ===================================================
  // FORM VALIDATION
  // ===================================================

  function validateForm() {

    const newErrors: Partial<
      Record<keyof SubscriptionForm, string>
    > = {};

    if (!form.schoolId) {
      newErrors.schoolId =
        schools === null
          ? "School records are unavailable."
          : "Select a registered school.";
    }

    if (!form.planId) {
      newErrors.planId =
        plans === null
          ? "Subscription plans are unavailable."
          : "Select a subscription plan.";
    }

    if (!form.pricingModel) {
      newErrors.pricingModel =
        "Pricing model is required.";
    }

    if (!form.billingCycle) {
      newErrors.billingCycle =
        "Billing cycle is required.";
    }

    if (!validStudentCount(form.studentCount)) {
      newErrors.studentCount =
        "Enter a valid non-negative student count.";
    }

    if (
      selectedPlan &&
      selectedPlan.studentLimit !== null &&
      validStudentCount(form.studentCount) &&
      Number(form.studentCount) >
        selectedPlan.studentLimit
    ) {
      newErrors.studentCount =
        "Student count exceeds the selected plan limit.";
    }

    if (!validMoney(form.agreedPrice)) {
      newErrors.agreedPrice =
        "Enter a valid non-negative subscription price.";
    }

    if (
      form.setupFee.trim() &&
      !validMoney(form.setupFee)
    ) {
      newErrors.setupFee =
        "Enter a valid setup fee.";
    }

    if (
      form.discount.trim() &&
      !validMoney(form.discount)
    ) {
      newErrors.discount =
        "Enter a valid discount amount.";
    }

    if (
      subtotal !== null &&
      discountAmount !== null &&
      discountAmount > subtotal
    ) {
      newErrors.discount =
        "Discount cannot exceed the subtotal.";
    }

    if (!form.startDate) {
      newErrors.startDate =
        "Select a subscription start date.";
    }

    if (!form.endDate) {
      newErrors.endDate =
        "Select a subscription expiry date.";
    }

    if (
      form.startDate &&
      form.endDate &&
      form.endDate <= form.startDate
    ) {
      newErrors.endDate =
        "Expiry date must be after the start date.";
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

    setFormMessage("");

    if (!validateForm()) return;

    // Future backend integration:
    // Create or update the subscription.
    // Backend generates the subscription ID,
    // validates pricing and checks overlapping plans.

    setFormMessage(
      "Form validation passed. Saving subscriptions requires backend integration."
    );
  }

  // ===================================================
  // STATUS MANAGEMENT
  // ===================================================

  function openStatusModal(
    subscription: SubscriptionRecord
  ) {
    setStatusSubscription(subscription);
    setNewStatus("");
  }

  function closeStatusModal() {
    setStatusSubscription(null);
    setNewStatus("");
  }

  const allowedStatusChanges: Record<
    SubscriptionStatus,
    SubscriptionStatus[]
  > = {
    Pending: ["Active", "Cancelled"],
    Active: ["Suspended", "Cancelled"],
    Suspended: ["Active", "Cancelled"],
    Expired: [],
    Cancelled: [],
  };

  // ===================================================
  // PAGE UI
  // ===================================================

  return (
    <div className="space-y-6">

      {/* ================= PAGE HEADER ================= */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Subscriptions
          </h1>

          <p className="mt-1 text-sm text-slate-500 sm:text-base">
            Assign ERP plans to schools and manage
            subscription validity and pricing.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          className={primaryButton}
        >
          <Plus size={19} />
          Create Subscription
        </button>

      </div>

      {/* ================= SUMMARY CARDS ================= */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className={`${cardClass} transition hover:shadow-md`}
            >

              <div className="flex items-center justify-between gap-3">

                <div>
                  <p className="text-sm font-medium text-slate-500">
                    {stat.title}
                  </p>

                  <h2 className="mt-2 text-2xl font-bold text-slate-900">
                    {stat.value?.toLocaleString("en-IN") ?? "—"}
                  </h2>
                </div>

                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${stat.background} ${stat.color}`}
                >
                  <Icon size={24} />
                </div>

              </div>

              <p className="mt-3 text-xs text-slate-500">
                {stat.description}
              </p>

            </div>
          );
        })}

      </div>

      {/* ================= QUICK NAVIGATION ================= */}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

        {[
          {
            title: "Subscription Plans",
            description: "Manage pricing and ERP features",
            icon: Package,
            path: "/super-admin/subscription-plans",
            color: "bg-indigo-50 text-indigo-600",
          },
          {
            title: "Payments",
            description: "Manage subscription payments",
            icon: CreditCard,
            path: "/super-admin/payments",
            color: "bg-emerald-50 text-emerald-600",
          },
          {
            title: "Renewals",
            description: "Manage subscription renewals",
            icon: RefreshCw,
            path: "/super-admin/renewals",
            color: "bg-amber-50 text-amber-600",
          },
        ].map((item) => {

          const Icon = item.icon;

          return (
            <Link
              key={item.path}
              to={item.path}
              className={`${cardClass} flex items-center gap-3 transition hover:border-[#27348b] hover:shadow-md`}
            >

              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${item.color}`}
              >
                <Icon size={22} />
              </div>

              <div className="min-w-0 flex-1">

                <h3 className="text-sm font-semibold text-slate-800">
                  {item.title}
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  {item.description}
                </p>

              </div>

              <ArrowRight
                size={18}
                className="text-slate-400"
              />

            </Link>
          );
        })}

      </div>

      {/* ================= SUBSCRIPTION DIRECTORY ================= */}

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">

        <div className="border-b border-gray-100 p-5 sm:p-6">

          <h2 className="text-lg font-bold text-slate-900">
            Subscription Directory
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            View school subscriptions, assigned plans
            and billing information.
          </p>

          {/* SEARCH AND FILTERS */}

          <div className="mt-5 flex flex-col gap-3 xl:flex-row">

            <div className="relative min-w-0 flex-1">

              <Search
                size={19}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={search}
                aria-label="Search subscriptions"
                placeholder="Search school, code or plan..."
                className={`${inputClass} pl-10`}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCurrentPage(1);
                }}
              />

            </div>

            <select
              value={planFilter}
              aria-label="Filter by subscription plan"
              className={`${inputClass} xl:w-44`}
              onChange={(event) => {
                setPlanFilter(event.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="All">
                All Plans
              </option>

              {(plans ?? []).map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name}
                </option>
              ))}
            </select>

            <select
              value={billingFilter}
              aria-label="Filter by billing cycle"
              className={`${inputClass} xl:w-44`}
              onChange={(event) => {
                setBillingFilter(event.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="All">
                All Billing Cycles
              </option>

              {billingCycles.map((cycle) => (
                <option key={cycle} value={cycle}>
                  {cycle}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              aria-label="Filter by subscription status"
              className={`${inputClass} xl:w-36`}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="All">
                All Status
              </option>

              {subscriptionStatuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className={secondaryButton}
              >
                <X size={16} />
                Reset
              </button>
            )}

          </div>

        </div>

        {/* ================= TABLE ================= */}

        <div className="overflow-x-auto">

          <table className="w-full min-w-[1400px] text-left text-sm">

            <thead className="bg-slate-50 text-slate-600">

              <tr>

                {[
                  "School",
                  "Subscription Plan",
                  "Pricing Model",
                  "Billing Cycle",
                  "Students",
                  "Total Amount",
                  "Start Date",
                  "Expiry Date",
                  "Status",
                  "Actions",
                ].map((heading) => (

                  <th
                    key={heading}
                    scope="col"
                    className="whitespace-nowrap px-5 py-4 font-semibold"
                  >
                    {heading}
                  </th>

                ))}

              </tr>

            </thead>

            <tbody className="divide-y divide-gray-100">

              {visibleSubscriptions.length > 0 ? (

                visibleSubscriptions.map((subscription) => (

                  <tr
                    key={subscription.id}
                    className="transition hover:bg-slate-50"
                  >

                    {/* SCHOOL */}

                    <td className="px-5 py-4">

                      <div className="flex min-w-[190px] items-center gap-3">

                        <SchoolLogo
                          name={subscription.schoolName}
                          logo={subscription.schoolLogoUrl}
                        />

                        <div>

                          <Link
                            to={`/super-admin/schools/${encodeURIComponent(
                              subscription.schoolId
                            )}`}
                            className="font-semibold text-slate-900 hover:text-[#27348b] hover:underline"
                          >
                            {subscription.schoolName}
                          </Link>

                          <p className="mt-1 text-xs text-slate-500">
                            {subscription.schoolCode}
                          </p>

                        </div>

                      </div>

                    </td>

                    {/* PLAN */}

                    <td className="px-5 py-4">

                      <span className="font-semibold text-slate-800">
                        {subscription.planName}
                      </span>

                    </td>

                    {/* PRICING MODEL */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      {subscription.pricingModel}
                    </td>

                    {/* BILLING CYCLE */}

                    <td className="whitespace-nowrap px-5 py-4">

                      <span className="rounded-md bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700">
                        {subscription.billingCycle}
                      </span>

                    </td>

                    {/* STUDENTS */}

                    <td className="px-5 py-4 text-slate-700">
                      {subscription.studentCount.toLocaleString("en-IN")}
                    </td>

                    {/* TOTAL AMOUNT */}

                    <td className="whitespace-nowrap px-5 py-4 font-bold text-slate-900">
                      {formatCurrency(subscription.totalAmount)}
                    </td>

                    {/* START DATE */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      {formatDate(subscription.startDate)}
                    </td>

                    {/* EXPIRY DATE */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      {formatDate(subscription.endDate)}
                    </td>

                    {/* STATUS */}

                    <td className="px-5 py-4">
                      <StatusBadge status={subscription.status} />
                    </td>

                    {/* ACTIONS */}

                    <td className="px-5 py-4">

                      <div className="flex items-center gap-2">

                        <button
                          type="button"
                          title="View Subscription"
                          aria-label="View subscription details"
                          onClick={() =>
                            setViewSubscription(subscription)
                          }
                          className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100"
                        >
                          <Eye size={17} />
                        </button>

                        <button
                          type="button"
                          title="Edit Subscription"
                          aria-label="Edit subscription"
                          disabled={
                            subscription.status === "Cancelled" ||
                            subscription.status === "Expired"
                          }
                          onClick={() =>
                            openEditForm(subscription)
                          }
                          className="rounded-lg bg-amber-50 p-2 text-amber-600 hover:bg-amber-100 disabled:opacity-40"
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          type="button"
                          title="Manage Status"
                          aria-label="Manage subscription status"
                          disabled={
                            allowedStatusChanges[
                              subscription.status
                            ].length === 0
                          }
                          onClick={() =>
                            openStatusModal(subscription)
                          }
                          className="rounded-lg bg-orange-50 p-2 text-orange-600 hover:bg-orange-100 disabled:opacity-40"
                        >
                          <PauseCircle size={17} />
                        </button>

                        <Link
                          to="/super-admin/payments"
                          title="Manage Payments"
                          aria-label="Manage payments"
                          className="rounded-lg bg-emerald-50 p-2 text-emerald-600 hover:bg-emerald-100"
                        >
                          <CreditCard size={17} />
                        </Link>

                      </div>

                    </td>

                  </tr>

                ))

              ) : (

                <tr>

                  <td colSpan={10} className="px-6 py-16">

                    <div className="flex flex-col items-center justify-center text-center">

                      <div className="mb-4 rounded-full bg-slate-100 p-5">

                        <ClipboardCheck
                          size={34}
                          className="text-slate-400"
                        />

                      </div>

                      <h3 className="font-semibold text-slate-800">

                        {subscriptions === null
                          ? "Subscription data unavailable"
                          : "No subscriptions found"}

                      </h3>

                      <p className="mt-1 text-sm text-slate-500">

                        {subscriptions === null
                          ? "Subscription records will appear after backend integration."
                          : hasFilters
                          ? "Try changing your search or filters."
                          : "Assign an ERP subscription plan to a registered school."}

                      </p>

                      {hasFilters && subscriptions !== null ? (

                        <button
                          type="button"
                          onClick={resetFilters}
                          className={`${secondaryButton} mt-5`}
                        >
                          Reset Filters
                        </button>

                      ) : (

                        <button
                          type="button"
                          onClick={openAddForm}
                          className={`${primaryButton} mt-5`}
                        >
                          <Plus size={17} />
                          Create Subscription
                        </button>

                      )}

                    </div>

                  </td>

                </tr>

              )}

            </tbody>

          </table>

        </div>

        {/* ================= PAGINATION ================= */}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 px-5 py-4">

          <p className="text-sm text-slate-500">

            {subscriptions === null
              ? "Records unavailable"
              : `Showing ${
                  filteredSubscriptions.length
                    ? startIndex + 1
                    : 0
                } to ${Math.min(
                  startIndex + PAGE_SIZE,
                  filteredSubscriptions.length
                )} of ${filteredSubscriptions.length} subscriptions`}

          </p>

          <div className="flex items-center gap-2">

            <button
              type="button"
              disabled={
                subscriptions === null ||
                safePage <= 1
              }
              onClick={() =>
                setCurrentPage(safePage - 1)
              }
              aria-label="Previous page"
              className="rounded-lg border border-gray-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft size={19} />
            </button>

            <span className="px-3 text-sm font-medium text-slate-700">
              {subscriptions === null
                ? "—"
                : `${safePage} / ${totalPages}`}
            </span>

            <button
              type="button"
              disabled={
                subscriptions === null ||
                safePage >= totalPages
              }
              onClick={() =>
                setCurrentPage(safePage + 1)
              }
              aria-label="Next page"
              className="rounded-lg border border-gray-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight size={19} />
            </button>

          </div>

        </div>

      </section>

      {/* ================================================= */}
      {/* CREATE / EDIT SUBSCRIPTION MODAL */}
      {/* ================================================= */}

      {showForm && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="subscription-form-title"
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
          >

            {/* MODAL HEADER */}

            <div className="flex items-center justify-between border-b border-gray-200 p-6">

              <div>

                <h2
                  id="subscription-form-title"
                  className="text-xl font-bold text-slate-900"
                >
                  {editingSubscription
                    ? "Edit Subscription"
                    : "Create Subscription"}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Assign an ERP plan and configure
                  school-specific subscription pricing.
                </p>

              </div>

              <button
                type="button"
                onClick={closeForm}
                aria-label="Close subscription form"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={22} />
              </button>

            </div>

            {/* FORM */}

            <form
              onSubmit={handleSubmit}
              noValidate
              className="flex min-h-0 flex-col"
            >

              <div className="space-y-6 overflow-y-auto p-6">

                {/* ================= SCHOOL ASSIGNMENT ================= */}

                <section>

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">
                    <School size={20} />
                    School Assignment
                  </h3>

                  <label
                    htmlFor="subscription-school"
                    className={labelClass}
                  >
                    Select School *
                  </label>

                  <select
                    id="subscription-school"
                    value={form.schoolId}
                    disabled={
                      schools === null ||
                      Boolean(editingSubscription)
                    }
                    required
                    className={inputClass}
                    onChange={(event) =>
                      handleSchoolChange(event.target.value)
                    }
                  >

                    <option value="">

                      {schools === null
                        ? "School records unavailable"
                        : "Select registered school"}

                    </option>

                    {activeSchools.map((school) => (

                      <option
                        key={school.id}
                        value={school.id}
                      >
                        {school.name} ({school.code})
                      </option>

                    ))}

                    {editingSubscription &&
                      !activeSchools.some(
                        (school) =>
                          school.id === editingSubscription.schoolId
                      ) && (

                        <option value={editingSubscription.schoolId}>
                          {editingSubscription.schoolName}
                        </option>

                      )}

                  </select>

                  {errors.schoolId && (
                    <p className={errorClass}>
                      {errors.schoolId}
                    </p>
                  )}

                  {selectedSchool && (

                    <div className="mt-3 flex items-center gap-3 rounded-lg border border-blue-100 bg-blue-50 p-4">

                      <SchoolLogo
                        name={selectedSchool.name}
                        logo={selectedSchool.logo_url}
                      />

                      <div>

                        <p className="font-semibold text-slate-800">
                          {selectedSchool.name}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {selectedSchool.code}
                          {" · "}
                          {selectedSchool.studentCount} students
                        </p>

                      </div>

                    </div>

                  )}

                  <Link
                    to="/super-admin/schools/create"
                    className="mt-3 inline-block text-xs font-semibold text-[#27348b] hover:underline"
                  >
                    Register New School
                  </Link>

                </section>

                {/* ================= PLAN SELECTION ================= */}

                <section className="border-t border-gray-100 pt-6">

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">
                    <Package size={20} />
                    Subscription Plan
                  </h3>

                  <label
                    htmlFor="subscription-plan"
                    className={labelClass}
                  >
                    Select Plan *
                  </label>

                  <select
                    id="subscription-plan"
                    value={form.planId}
                    disabled={
                      plans === null ||
                      Boolean(editingSubscription)
                    }
                    required
                    className={inputClass}
                    onChange={(event) =>
                      handlePlanChange(event.target.value)
                    }
                  >

                    <option value="">
                      {plans === null
                        ? "Subscription plans unavailable"
                        : "Select a subscription plan"}
                    </option>

                    {activePlans.map((plan) => (

                      <option key={plan.id} value={plan.id}>
                        {plan.name} ({plan.billingCycle})
                      </option>

                    ))}

                    {editingSubscription &&
                      !activePlans.some(
                        (plan) =>
                          plan.id === editingSubscription.planId
                      ) && (

                        <option value={editingSubscription.planId}>
                          {editingSubscription.planName}
                        </option>

                      )}

                  </select>

                  {errors.planId && (
                    <p className={errorClass}>
                      {errors.planId}
                    </p>
                  )}

                  <Link
                    to="/super-admin/subscription-plans"
                    className="mt-3 inline-block text-xs font-semibold text-[#27348b] hover:underline"
                  >
                    Manage Subscription Plans
                  </Link>

                  {selectedPlan && (

                    <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50 p-4">

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

                        <div>
                          <p className="text-xs text-slate-500">
                            Standard Price
                          </p>

                          <p className="mt-1 font-bold text-[#27348b]">
                            {formatCurrency(selectedPlan.price)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-slate-500">
                            Pricing Model
                          </p>

                          <p className="mt-1 font-semibold text-slate-800">
                            {selectedPlan.pricingModel}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-slate-500">
                            Student Limit
                          </p>

                          <p className="mt-1 font-semibold text-slate-800">
                            {selectedPlan.studentLimit === null
                              ? "Unlimited"
                              : selectedPlan.studentLimit}
                          </p>
                        </div>

                      </div>

                    </div>

                  )}

                </section>

                {/* ================= PRICING INFORMATION ================= */}

                <section className="border-t border-gray-100 pt-6">

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">
                    <IndianRupee size={20} />
                    Pricing Information
                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                    {/* PRICING MODEL */}

                    <div>

                      <label
                        htmlFor="pricing-model"
                        className={labelClass}
                      >
                        Pricing Model
                      </label>

                      <input
                        id="pricing-model"
                        value={form.pricingModel}
                        placeholder="Select subscription plan"
                        readOnly
                        className={`${inputClass} bg-slate-50`}
                      />

                      {errors.pricingModel && (
                        <p className={errorClass}>
                          {errors.pricingModel}
                        </p>
                      )}

                    </div>

                    {/* BILLING CYCLE */}

                    <div>

                      <label
                        htmlFor="billing-cycle"
                        className={labelClass}
                      >
                        Billing Cycle
                      </label>

                      <input
                        id="billing-cycle"
                        value={form.billingCycle}
                        placeholder="Select subscription plan"
                        readOnly
                        className={`${inputClass} bg-slate-50`}
                      />

                      {errors.billingCycle && (
                        <p className={errorClass}>
                          {errors.billingCycle}
                        </p>
                      )}

                    </div>

                    {/* STUDENT COUNT */}

                    <div>

                      <label
                        htmlFor="student-count"
                        className={labelClass}
                      >
                        Billable Student Count *
                      </label>

                      <input
                        id="student-count"
                        type="number"
                        min="0"
                        step="1"
                        required
                        value={form.studentCount}
                        placeholder="Enter student count"
                        className={inputClass}
                        onChange={(event) =>
                          updateField(
                            "studentCount",
                            event.target.value
                          )
                        }
                      />

                      {errors.studentCount && (
                        <p className={errorClass}>
                          {errors.studentCount}
                        </p>
                      )}

                    </div>

                    {/* AGREED PRICE */}

                    <div>

                      <label
                        htmlFor="agreed-price"
                        className={labelClass}
                      >
                        {form.pricingModel === "Per Student"
                          ? "Agreed Price Per Student (₹) *"
                          : "Agreed Subscription Price (₹) *"}
                      </label>

                      <input
                        id="agreed-price"
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={form.agreedPrice}
                        placeholder="Enter negotiated price"
                        className={inputClass}
                        onChange={(event) =>
                          updateField(
                            "agreedPrice",
                            event.target.value
                          )
                        }
                      />

                      {errors.agreedPrice && (
                        <p className={errorClass}>
                          {errors.agreedPrice}
                        </p>
                      )}

                    </div>

                    {/* SETUP FEE */}

                    <div>

                      <label
                        htmlFor="setup-fee"
                        className={labelClass}
                      >
                        One-Time Setup Fee (₹)
                      </label>

                      <input
                        id="setup-fee"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.setupFee}
                        placeholder="Enter setup fee"
                        className={inputClass}
                        onChange={(event) =>
                          updateField(
                            "setupFee",
                            event.target.value
                          )
                        }
                      />

                      {errors.setupFee && (
                        <p className={errorClass}>
                          {errors.setupFee}
                        </p>
                      )}

                    </div>

                    {/* DISCOUNT */}

                    <div>

                      <label
                        htmlFor="discount"
                        className={labelClass}
                      >
                        Discount Amount (₹)
                      </label>

                      <input
                        id="discount"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.discount}
                        placeholder="Enter discount amount"
                        className={inputClass}
                        onChange={(event) =>
                          updateField(
                            "discount",
                            event.target.value
                          )
                        }
                      />

                      {errors.discount && (
                        <p className={errorClass}>
                          {errors.discount}
                        </p>
                      )}

                    </div>

                  </div>

                  <div className="mt-4 flex items-start gap-3 rounded-lg bg-blue-50 p-4">

                    <Info
                      size={19}
                      className="shrink-0 text-blue-600"
                    />

                    <p className="text-xs leading-relaxed text-blue-800">
                      The agreed subscription price is specific
                      to this school. Changes to the standard
                      subscription plan should not automatically
                      modify previously agreed prices.
                    </p>

                  </div>

                </section>

                {/* ================= SUBSCRIPTION VALIDITY ================= */}

                <section className="border-t border-gray-100 pt-6">

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">
                    <CalendarDays size={20} />
                    Subscription Validity
                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                    <div>

                      <label
                        htmlFor="start-date"
                        className={labelClass}
                      >
                        Start Date *
                      </label>

                      <input
                        id="start-date"
                        type="date"
                        required
                        value={form.startDate}
                        className={inputClass}
                        onChange={(event) =>
                          updateField(
                            "startDate",
                            event.target.value
                          )
                        }
                      />

                      {errors.startDate && (
                        <p className={errorClass}>
                          {errors.startDate}
                        </p>
                      )}

                    </div>

                    <div>

                      <label
                        htmlFor="end-date"
                        className={labelClass}
                      >
                        Expiry Date *
                      </label>

                      <input
                        id="end-date"
                        type="date"
                        required
                        min={form.startDate || undefined}
                        value={form.endDate}
                        className={inputClass}
                        onChange={(event) =>
                          updateField(
                            "endDate",
                            event.target.value
                          )
                        }
                      />

                      {errors.endDate && (
                        <p className={errorClass}>
                          {errors.endDate}
                        </p>
                      )}

                    </div>

                  </div>

                </section>

                {/* ================= NOTES ================= */}

                <section>

                  <label
                    htmlFor="subscription-notes"
                    className={labelClass}
                  >
                    Additional Notes
                  </label>

                  <textarea
                    id="subscription-notes"
                    rows={3}
                    value={form.notes}
                    placeholder="Enter agreed terms or additional notes"
                    className={inputClass}
                    onChange={(event) =>
                      updateField(
                        "notes",
                        event.target.value
                      )
                    }
                  />

                </section>

                {/* ================= BILLING SUMMARY ================= */}

                <section className="rounded-xl border border-indigo-100 bg-indigo-50 p-5">

                  <h3 className="mb-5 flex items-center gap-2 font-bold text-[#27348b]">
                    <IndianRupee size={20} />
                    Estimated Billing Summary
                  </h3>

                  <div className="space-y-4">

                    <div className="flex items-center justify-between gap-3">

                      <span className="text-sm text-slate-600">
                        Subscription Amount / Cycle
                      </span>

                      <span className="font-semibold text-slate-800">
                        {formatCurrency(baseAmount)}
                      </span>

                    </div>

                    <div className="flex items-center justify-between gap-3">

                      <span className="text-sm text-slate-600">
                        Setup Fee
                      </span>

                      <span className="font-semibold text-slate-800">
                        {form.setupFee.trim()
                          ? formatCurrency(setupAmount)
                          : "—"}
                      </span>

                    </div>

                    <div className="flex items-center justify-between gap-3">

                      <span className="text-sm text-slate-600">
                        Discount
                      </span>

                      <span className="font-semibold text-emerald-600">
                        {form.discount.trim()
                          ? formatCurrency(discountAmount)
                          : "—"}
                      </span>

                    </div>

                    <div className="border-t border-indigo-200 pt-4">

                      <div className="flex items-center justify-between gap-3">

                        <span className="font-bold text-slate-800">
                          Estimated Initial Amount
                        </span>

                        <span className="text-2xl font-bold text-[#27348b]">
                          {formatCurrency(totalAmount)}
                        </span>

                      </div>

                      <p className="mt-2 text-right text-xs text-slate-500">
                        {form.billingCycle || "Billing cycle not selected"}
                      </p>

                    </div>

                  </div>

                  <p className="mt-4 text-xs leading-relaxed text-slate-500">
                    This estimate covers one billing cycle,
                    setup fee and discount. Taxes and final
                    invoice amounts will be handled by the backend.
                  </p>

                </section>

                {/* VALIDATION MESSAGE */}

                {formMessage && (

                  <div
                    role="status"
                    className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800"
                  >

                    <Info size={19} className="shrink-0" />

                    {formMessage}

                  </div>

                )}

              </div>

              {/* ================= MODAL FOOTER ================= */}

              <div className="flex flex-wrap justify-end gap-3 border-t border-gray-200 bg-slate-50 p-5">

                <button
                  type="button"
                  onClick={closeForm}
                  className={secondaryButton}
                >
                  Cancel
                </button>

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
                  <Save size={17} />

                  {editingSubscription
                    ? "Save Changes"
                    : "Create Subscription"}

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {/* ================================================= */}
      {/* VIEW SUBSCRIPTION DETAILS MODAL */}
      {/* ================================================= */}

      {viewSubscription && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Subscription details"
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white shadow-xl"
          >

            <div className="flex items-center justify-between border-b border-gray-200 p-6">

              <h2 className="text-xl font-bold text-slate-900">
                Subscription Details
              </h2>

              <button
                type="button"
                onClick={() => setViewSubscription(null)}
                aria-label="Close subscription details"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={22} />
              </button>

            </div>

            <div className="space-y-6 p-6">

              {/* SCHOOL PROFILE */}

              <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-5">

                <SchoolLogo
                  name={viewSubscription.schoolName}
                  logo={viewSubscription.schoolLogoUrl}
                />

                <div className="min-w-0 flex-1">

                  <Link
                    to={`/super-admin/schools/${encodeURIComponent(
                      viewSubscription.schoolId
                    )}`}
                    className="break-words text-lg font-bold text-slate-900 hover:text-[#27348b]"
                  >
                    {viewSubscription.schoolName}
                  </Link>

                  <p className="mt-1 text-sm text-slate-500">
                    {viewSubscription.schoolCode}
                  </p>

                </div>

                <StatusBadge
                  status={viewSubscription.status}
                />

              </div>

              {/* SUBSCRIPTION INFORMATION */}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                <DetailItem
                  label="Subscription Plan"
                  value={viewSubscription.planName}
                />

                <DetailItem
                  label="Pricing Model"
                  value={viewSubscription.pricingModel}
                />

                <DetailItem
                  label="Billing Cycle"
                  value={viewSubscription.billingCycle}
                />

                <DetailItem
                  label="Billable Students"
                  value={viewSubscription.studentCount}
                />

                <DetailItem
                  label="Start Date"
                  value={formatDate(viewSubscription.startDate)}
                />

                <DetailItem
                  label="Expiry Date"
                  value={formatDate(viewSubscription.endDate)}
                />

                <DetailItem
                  label="Agreed Price"
                  value={formatCurrency(
                    viewSubscription.agreedPrice
                  )}
                />

                <DetailItem
                  label="Setup Fee"
                  value={formatCurrency(
                    viewSubscription.setupFee
                  )}
                />

                <DetailItem
                  label="Discount"
                  value={formatCurrency(
                    viewSubscription.discount
                  )}
                />

                <DetailItem
                  label="Created On"
                  value={formatDate(
                    viewSubscription.createdAt
                  )}
                />

              </div>

              {/* TOTAL AMOUNT */}

              <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-5">

                <p className="text-sm font-medium text-indigo-700">
                  Subscription Amount
                </p>

                <h3 className="mt-2 text-3xl font-bold text-[#27348b]">
                  {formatCurrency(
                    viewSubscription.totalAmount
                  )}
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  {viewSubscription.billingCycle}
                </p>

              </div>

              {viewSubscription.notes && (

                <div className="rounded-lg border border-gray-200 p-4">

                  <h3 className="font-semibold text-slate-800">
                    Additional Notes
                  </h3>

                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                    {viewSubscription.notes}
                  </p>

                </div>

              )}

            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-gray-200 p-5">

              <Link
                to="/super-admin/payments"
                className={secondaryButton}
              >
                <CreditCard size={17} />
                Payments
              </Link>

              <Link
                to="/super-admin/renewals"
                className={secondaryButton}
              >
                <RefreshCw size={17} />
                Renewals
              </Link>

              <button
                type="button"
                onClick={() => setViewSubscription(null)}
                className={primaryButton}
              >
                Close
              </button>

            </div>

          </div>

        </div>

      )}

      {/* ================================================= */}
      {/* MANAGE SUBSCRIPTION STATUS MODAL */}
      {/* ================================================= */}

      {statusSubscription && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Manage subscription status"
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
          >

            <div className="flex items-start justify-between">

              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                <PauseCircle size={25} />
              </div>

              <button
                type="button"
                onClick={closeStatusModal}
                aria-label="Close status modal"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={21} />
              </button>

            </div>

            <h2 className="mt-4 text-lg font-bold text-slate-900">
              Manage Subscription Status
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Update the subscription status for{" "}
              <strong>{statusSubscription.schoolName}</strong>.
            </p>

            <div className="mt-5 flex items-center justify-between rounded-lg bg-slate-50 p-4">

              <span className="text-sm text-slate-600">
                Current Status
              </span>

              <StatusBadge
                status={statusSubscription.status}
              />

            </div>

            <div className="mt-5">

              <label
                htmlFor="new-subscription-status"
                className={labelClass}
              >
                New Status *
              </label>

              <select
                id="new-subscription-status"
                value={newStatus}
                className={inputClass}
                onChange={(event) =>
                  setNewStatus(
                    event.target.value as SubscriptionStatus | ""
                  )
                }
              >

                <option value="">
                  Select new status
                </option>

                {allowedStatusChanges[
                  statusSubscription.status
                ].map((status) => (

                  <option key={status} value={status}>
                    {status}
                  </option>

                ))}

              </select>

            </div>

            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">

              Subscription status changes require
              backend integration. Existing academic
              and financial records must be preserved.

            </div>

            <div className="mt-6 flex justify-end gap-3">

              <button
                type="button"
                onClick={closeStatusModal}
                className={secondaryButton}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled
                title="Available after backend integration"
                className={primaryButton}
              >
                Update Status
              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  );
}