import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";

import {
  RefreshCw,
  CalendarDays,
  Clock,
  AlertCircle,
  CheckCircle2,
  Search,
  Eye,
  X,
  School,
  IndianRupee,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  History,
  Info,
  Save,
} from "lucide-react";

// =====================================================
// TYPES
// =====================================================

type RenewalStatus =
  | "Upcoming"
  | "Due Today"
  | "Expired"
  | "Pending"
  | "Renewed";

type BillingCycle =
  | "Monthly"
  | "Quarterly"
  | "Half-Yearly"
  | "Yearly";

type PricingModel =
  | "Fixed Pricing"
  | "Per Student";

interface RenewalRecord {
  id: string;
  subscriptionId: string;
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  schoolLogoUrl: string | null;
  planName: string;
  pricingModel: PricingModel;
  billingCycle: BillingCycle;
  studentCount: number;
  agreedPrice: number;
  startDate: string;
  expiryDate: string;
  renewalAmount: number;
  status: RenewalStatus;
}

interface RenewalHistoryRecord {
  id: string;
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  schoolLogoUrl: string | null;
  planName: string;
  previousExpiryDate: string;
  newStartDate: string;
  newExpiryDate: string;
  amount: number;
  renewedOn: string;
  renewedBy: string;
  notes: string;
}

interface RenewalSummary {
  upcomingRenewals: number;
  dueToday: number;
  expiredSubscriptions: number;
  renewedThisMonth: number;
  expectedRenewalRevenue: number;
}

interface RenewalForm {
  billingCycle: BillingCycle;
  studentCount: string;
  agreedPrice: string;
  discount: string;
  startDate: string;
  endDate: string;
  notes: string;
}

type ActiveTab = "renewals" | "history";

// =====================================================
// CONFIGURATION
// =====================================================

const PAGE_SIZE = 10;

const DEFAULT_SCHOOL_LOGO =
  `${import.meta.env.BASE_URL}default-school-logo.svg`;

const billingCycles: BillingCycle[] = [
  "Monthly",
  "Quarterly",
  "Half-Yearly",
  "Yearly",
];

const renewalStatuses: RenewalStatus[] = [
  "Upcoming",
  "Due Today",
  "Expired",
  "Pending",
  "Renewed",
];

const initialForm: RenewalForm = {
  billingCycle: "Yearly",
  studentCount: "",
  agreedPrice: "",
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
// HELPER FUNCTIONS
// =====================================================

function formatCurrency(amount?: number | null) {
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
    timeZone: "Asia/Kolkata",
  });
}

function getToday() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find(
    (part) => part.type === "year"
  )?.value;

  const month = parts.find(
    (part) => part.type === "month"
  )?.value;

  const day = parts.find(
    (part) => part.type === "day"
  )?.value;

  return `${year}-${month}-${day}`;
}

function getRemainingDays(expiryDate: string) {
  const expiry = Date.parse(
    `${expiryDate.slice(0, 10)}T00:00:00Z`
  );

  const today = Date.parse(
    `${getToday()}T00:00:00Z`
  );

  if (!Number.isFinite(expiry)) {
    return null;
  }

  return Math.round(
    (expiry - today) / 86400000
  );
}

function addDays(value: string, days: number) {
  const date = new Date(
    `${value.slice(0, 10)}T00:00:00Z`
  );

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  date.setUTCDate(
    date.getUTCDate() + days
  );

  return date.toISOString().slice(0, 10);
}

// Calculate inclusive expiry date.
// Example: 01 Jan to 31 Jan for a monthly cycle.

function calculateExpiryDate(
  startDate: string,
  billingCycle: BillingCycle
) {
  if (!startDate) return "";

  const months: Record<BillingCycle, number> = {
    Monthly: 1,
    Quarterly: 3,
    "Half-Yearly": 6,
    Yearly: 12,
  };

  const date = new Date(
    `${startDate}T00:00:00Z`
  );

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const originalDay = date.getUTCDate();

  date.setUTCDate(1);

  date.setUTCMonth(
    date.getUTCMonth() + months[billingCycle]
  );

  const lastDay = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth() + 1,
      0
    )
  ).getUTCDate();

  date.setUTCDate(
    Math.min(originalDay, lastDay)
  );

  date.setUTCDate(
    date.getUTCDate() - 1
  );

  return date.toISOString().slice(0, 10);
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
  status: RenewalStatus;
}) {
  const colors: Record<RenewalStatus, string> = {
    Upcoming: "bg-blue-50 text-blue-700",
    "Due Today": "bg-amber-50 text-amber-700",
    Expired: "bg-red-50 text-red-700",
    Pending: "bg-orange-50 text-orange-700",
    Renewed: "bg-emerald-50 text-emerald-700",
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

        if (
          image.dataset.fallback !== "true"
        ) {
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

function RemainingDays({
  expiryDate,
}: {
  expiryDate: string;
}) {
  const days = getRemainingDays(expiryDate);

  if (days === null) {
    return <span>—</span>;
  }

  if (days < 0) {
    return (
      <span className="rounded-md bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700">
        {Math.abs(days)} days overdue
      </span>
    );
  }

  if (days === 0) {
    return (
      <span className="rounded-md bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700">
        Expires Today
      </span>
    );
  }

  return (
    <span
      className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${
        days <= 7
          ? "bg-orange-50 text-orange-700"
          : days <= 30
          ? "bg-amber-50 text-amber-700"
          : "bg-emerald-50 text-emerald-700"
      }`}
    >
      {days} days remaining
    </span>
  );
}

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function Renewals() {

  // ===================================================
  // SERVER DATA STATES
  // ===================================================

  // Future backend response will populate these states.
  // null means data is unavailable.

  const [renewals] =
    useState<RenewalRecord[] | null>(null);

  const [renewalHistory] =
    useState<RenewalHistoryRecord[] | null>(null);

  const [summary] =
    useState<RenewalSummary | null>(null);

  const records = renewals ?? [];

  const historyRecords = renewalHistory ?? [];

  // ===================================================
  // UI STATES
  // ===================================================

  const [activeTab, setActiveTab] =
    useState<ActiveTab>("renewals");

  const [search, setSearch] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState("All");

  const [periodFilter, setPeriodFilter] =
    useState("All");

  const [currentPage, setCurrentPage] =
    useState(1);

  // ===================================================
  // MODAL STATES
  // ===================================================

  const [selectedRenewal, setSelectedRenewal] =
    useState<RenewalRecord | null>(null);

  const [viewRenewal, setViewRenewal] =
    useState<RenewalRecord | null>(null);

  const [viewHistory, setViewHistory] =
    useState<RenewalHistoryRecord | null>(null);

  // ===================================================
  // FORM STATES
  // ===================================================

  const [form, setForm] =
    useState<RenewalForm>(initialForm);

  const [errors, setErrors] = useState<
    Partial<Record<keyof RenewalForm, string>>
  >({});

  const [formMessage, setFormMessage] =
    useState("");

  // ===================================================
  // SUMMARY CARDS
  // ===================================================

  const stats = [
    {
      title: "Upcoming Renewals",
      value: summary?.upcomingRenewals,
      description: "Subscriptions approaching expiry",
      icon: CalendarDays,
      background: "bg-blue-50",
      color: "text-blue-600",
    },
    {
      title: "Due Today",
      value: summary?.dueToday,
      description: "Subscriptions expiring today",
      icon: Clock,
      background: "bg-amber-50",
      color: "text-amber-600",
    },
    {
      title: "Expired Subscriptions",
      value: summary?.expiredSubscriptions,
      description: "Subscriptions requiring attention",
      icon: AlertCircle,
      background: "bg-red-50",
      color: "text-red-600",
    },
    {
      title: "Renewed This Month",
      value: summary?.renewedThisMonth,
      description: "Completed subscription renewals",
      icon: CheckCircle2,
      background: "bg-emerald-50",
      color: "text-emerald-600",
    },
  ];

  // ===================================================
  // SEARCH AND FILTERS
  // ===================================================

  const keyword = search.trim().toLowerCase();

  const filteredRenewals = records.filter(
    (renewal) => {

      const matchesSearch = [
        renewal.schoolName,
        renewal.schoolCode,
        renewal.planName,
        renewal.billingCycle,
      ].some((value) =>
        (value ?? "")
          .toLowerCase()
          .includes(keyword)
      );

      const matchesStatus =
        statusFilter === "All" ||
        renewal.status === statusFilter;

      const days = getRemainingDays(
        renewal.expiryDate
      );

      let matchesPeriod = true;

      if (periodFilter === "7") {
        matchesPeriod =
          days !== null &&
          days >= 0 &&
          days <= 7;
      }

      if (periodFilter === "15") {
        matchesPeriod =
          days !== null &&
          days >= 0 &&
          days <= 15;
      }

      if (periodFilter === "30") {
        matchesPeriod =
          days !== null &&
          days >= 0 &&
          days <= 30;
      }

      if (periodFilter === "Expired") {
        matchesPeriod =
          days !== null && days < 0;
      }

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPeriod
      );
    }
  );

  const filteredHistory = historyRecords.filter(
    (record) =>
      [
        record.schoolName,
        record.schoolCode,
        record.planName,
        record.renewedBy,
      ].some((value) =>
        (value ?? "")
          .toLowerCase()
          .includes(keyword)
      )
  );

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalRecords =
    activeTab === "renewals"
      ? filteredRenewals.length
      : filteredHistory.length;

  const dataUnavailable =
    activeTab === "renewals"
      ? renewals === null
      : renewalHistory === null;

  const totalPages = Math.max(
    1,
    Math.ceil(totalRecords / PAGE_SIZE)
  );

  const safePage = Math.min(
    currentPage,
    totalPages
  );

  const startIndex =
    (safePage - 1) * PAGE_SIZE;

  const visibleRenewals =
    filteredRenewals.slice(
      startIndex,
      startIndex + PAGE_SIZE
    );

  const visibleHistory =
    filteredHistory.slice(
      startIndex,
      startIndex + PAGE_SIZE
    );

  function resetFilters() {
    setSearch("");
    setStatusFilter("All");
    setPeriodFilter("All");
    setCurrentPage(1);
  }

  function changeTab(tab: ActiveTab) {
    setActiveTab(tab);
    resetFilters();
  }

  const hasFilters =
    search.trim() !== "" ||
    statusFilter !== "All" ||
    periodFilter !== "All";

  // ===================================================
  // RENEWAL FORM HANDLERS
  // ===================================================

  function openRenewalForm(
    renewal: RenewalRecord
  ) {

    // Early renewal begins after existing expiry.
    // Expired subscriptions begin from today.

    const nextDate = addDays(
      renewal.expiryDate,
      1
    );

    const startDate =
      nextDate > getToday()
        ? nextDate
        : getToday();

    setSelectedRenewal(renewal);

    setForm({
      billingCycle: renewal.billingCycle,
      studentCount: String(
        renewal.studentCount
      ),
      agreedPrice: String(
        renewal.agreedPrice
      ),
      discount: "",
      startDate,
      endDate: calculateExpiryDate(
        startDate,
        renewal.billingCycle
      ),
      notes: "",
    });

    setErrors({});
    setFormMessage("");
  }

  function closeRenewalForm() {
    setSelectedRenewal(null);
    setForm({ ...initialForm });
    setErrors({});
    setFormMessage("");
  }

  function updateField<K extends keyof RenewalForm>(
    field: K,
    value: RenewalForm[K]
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

  function handleBillingCycleChange(
    cycle: BillingCycle
  ) {
    setForm((previous) => ({
      ...previous,
      billingCycle: cycle,

      // Require newly agreed pricing when
      // the billing cycle is changed.
      agreedPrice:
        previous.billingCycle === cycle
          ? previous.agreedPrice
          : "",

      endDate: calculateExpiryDate(
        previous.startDate,
        cycle
      ),
    }));

    setErrors({});
    setFormMessage("");
  }

  function handleStartDateChange(
    startDate: string
  ) {
    setForm((previous) => ({
      ...previous,
      startDate,
      endDate: calculateExpiryDate(
        startDate,
        previous.billingCycle
      ),
    }));

    setErrors({});
    setFormMessage("");
  }

  // ===================================================
  // RENEWAL AMOUNT CALCULATION
  // ===================================================

  const baseAmount =
    selectedRenewal &&
    validMoney(form.agreedPrice) &&
    validStudentCount(form.studentCount)
      ? selectedRenewal.pricingModel ===
        "Per Student"
        ? Number(form.agreedPrice) *
          Number(form.studentCount)
        : Number(form.agreedPrice)
      : null;

  const discountAmount =
    form.discount.trim() === ""
      ? 0
      : validMoney(form.discount)
      ? Number(form.discount)
      : null;

  const finalAmount =
    baseAmount !== null &&
    Number.isFinite(baseAmount) &&
    discountAmount !== null &&
    discountAmount <= baseAmount
      ? Math.round(
          (baseAmount - discountAmount) * 100
        ) / 100
      : null;

  // ===================================================
  // FORM VALIDATION
  // ===================================================

  function validateForm() {

    const newErrors: Partial<
      Record<keyof RenewalForm, string>
    > = {};

    if (!validStudentCount(form.studentCount)) {
      newErrors.studentCount =
        "Enter a valid student count.";
    }

    if (!validMoney(form.agreedPrice)) {
      newErrors.agreedPrice =
        "Enter a valid agreed renewal price.";
    }

    if (
      form.discount.trim() &&
      !validMoney(form.discount)
    ) {
      newErrors.discount =
        "Enter a valid discount amount.";
    }

    if (
      baseAmount !== null &&
      discountAmount !== null &&
      discountAmount > baseAmount
    ) {
      newErrors.discount =
        "Discount cannot exceed the renewal amount.";
    }

    if (!form.startDate) {
      newErrors.startDate =
        "Select a renewal start date.";
    }

    if (
      selectedRenewal &&
      form.startDate &&
      form.startDate <=
        selectedRenewal.expiryDate.slice(0, 10)
    ) {
      newErrors.startDate =
        "Renewal must start after the existing expiry date.";
    }

    if (
      form.startDate &&
      form.startDate < getToday()
    ) {
      newErrors.startDate =
        "Renewal start date cannot be in the past.";
    }

    if (!form.endDate) {
      newErrors.endDate =
        "Renewal expiry date is required.";
    }

    if (
      form.startDate &&
      form.endDate &&
      form.endDate < form.startDate
    ) {
      newErrors.endDate =
        "Expiry date cannot be before the start date.";
    }

    if (
      form.startDate &&
      form.endDate !== calculateExpiryDate(
        form.startDate,
        form.billingCycle
      )
    ) {
      newErrors.endDate =
        "Expiry date does not match the billing cycle.";
    }

    if (
      finalAmount === null &&
      Object.keys(newErrors).length === 0
    ) {
      newErrors.agreedPrice =
        "Unable to calculate a valid renewal amount.";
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

    if (!selectedRenewal) return;

    if (!validateForm()) return;

    // Future backend integration:
    // Renew the selected subscription.
    // Create renewal history and invoice.
    // Preserve previous subscription records.

    setFormMessage(
      "Form validation passed. Completing the renewal requires backend integration."
    );
  }

  // ===================================================
  // PAGE UI
  // ===================================================

  return (
    <div className="space-y-6">

      {/* ================= PAGE HEADER ================= */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div>

          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Renewals
          </h1>

          <p className="mt-1 text-sm text-slate-500 sm:text-base">
            Monitor subscription expiry and manage
            school ERP renewals.
          </p>

        </div>

        <Link
          to="/super-admin/subscriptions"
          className={primaryButton}
        >
          <RefreshCw size={18} />
          Manage Subscriptions
        </Link>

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
                    {stat.value?.toLocaleString(
                      "en-IN"
                    ) ?? "—"}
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

      {/* ================= EXPECTED REVENUE ================= */}

      <section className="rounded-xl border border-indigo-100 bg-indigo-50 p-5 sm:p-6">

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

          <div className="flex items-center gap-4">

            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white text-[#27348b] shadow-sm">
              <IndianRupee size={28} />
            </div>

            <div>

              <p className="text-sm font-medium text-indigo-700">
                Expected Renewal Revenue
              </p>

              <h2 className="mt-1 text-2xl font-bold text-[#27348b]">
                {formatCurrency(
                  summary?.expectedRenewalRevenue
                )}
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Estimated revenue from upcoming renewals.
              </p>

            </div>

          </div>

          <Link
            to="/super-admin/payments"
            className={secondaryButton}
          >
            <CreditCard size={17} />
            Manage Payments
            <ArrowRight size={16} />
          </Link>

        </div>

      </section>

      {/* ================= TABS ================= */}

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white px-4 shadow-sm">

        <div className="flex min-w-max gap-6">

          <button
            type="button"
            onClick={() => changeTab("renewals")}
            className={`flex items-center gap-2 border-b-2 px-2 py-4 text-sm font-semibold ${
              activeTab === "renewals"
                ? "border-[#27348b] text-[#27348b]"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            <RefreshCw size={18} />
            Upcoming & Expired
          </button>

          <button
            type="button"
            onClick={() => changeTab("history")}
            className={`flex items-center gap-2 border-b-2 px-2 py-4 text-sm font-semibold ${
              activeTab === "history"
                ? "border-[#27348b] text-[#27348b]"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            <History size={18} />
            Renewal History
          </button>

        </div>

      </div>

      {/* ================= DIRECTORY ================= */}

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">

        {/* DIRECTORY HEADER */}

        <div className="border-b border-gray-100 p-5 sm:p-6">

          <h2 className="text-lg font-bold text-slate-900">

            {activeTab === "renewals"
              ? "Subscription Renewal Directory"
              : "Renewal History"}

          </h2>

          <p className="mt-1 text-sm text-slate-500">

            {activeTab === "renewals"
              ? "Track upcoming and expired school subscriptions."
              : "View previously completed subscription renewals."}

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
                aria-label="Search renewals"
                placeholder="Search school name, code or plan..."
                className={`${inputClass} pl-10`}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCurrentPage(1);
                }}
              />

            </div>

            {activeTab === "renewals" && (

              <>

                <select
                  value={periodFilter}
                  aria-label="Filter by renewal period"
                  className={`${inputClass} xl:w-48`}
                  onChange={(event) => {
                    setPeriodFilter(
                      event.target.value
                    );
                    setCurrentPage(1);
                  }}
                >

                  <option value="All">
                    All Periods
                  </option>

                  <option value="7">
                    Next 7 Days
                  </option>

                  <option value="15">
                    Next 15 Days
                  </option>

                  <option value="30">
                    Next 30 Days
                  </option>

                  <option value="Expired">
                    Overdue Renewals
                  </option>

                </select>

                <select
                  value={statusFilter}
                  aria-label="Filter by renewal status"
                  className={`${inputClass} xl:w-40`}
                  onChange={(event) => {
                    setStatusFilter(
                      event.target.value
                    );
                    setCurrentPage(1);
                  }}
                >

                  <option value="All">
                    All Status
                  </option>

                  {renewalStatuses.map((status) => (

                    <option
                      key={status}
                      value={status}
                    >
                      {status}
                    </option>

                  ))}

                </select>

              </>

            )}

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

        {/* ================================================= */}
        {/* UPCOMING AND EXPIRED RENEWALS TABLE */}
        {/* ================================================= */}

        {activeTab === "renewals" && (

          <div className="overflow-x-auto">

            <table className="w-full min-w-[1250px] text-left text-sm">

              <thead className="bg-slate-50 text-slate-600">

                <tr>

                  {[
                    "School",
                    "Subscription Plan",
                    "Billing Cycle",
                    "Expiry Date",
                    "Remaining Days",
                    "Renewal Amount",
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

                {visibleRenewals.length > 0 ? (

                  visibleRenewals.map((renewal) => (

                    <tr
                      key={renewal.id}
                      className="transition hover:bg-slate-50"
                    >

                      {/* SCHOOL */}

                      <td className="px-5 py-4">

                        <div className="flex min-w-[190px] items-center gap-3">

                          <SchoolLogo
                            name={renewal.schoolName}
                            logo={renewal.schoolLogoUrl}
                          />

                          <div>

                            <Link
                              to={`/super-admin/schools/${encodeURIComponent(
                                renewal.schoolId
                              )}`}
                              className="font-semibold text-slate-900 hover:text-[#27348b] hover:underline"
                            >
                              {renewal.schoolName}
                            </Link>

                            <p className="mt-1 text-xs text-slate-500">
                              {renewal.schoolCode}
                            </p>

                          </div>

                        </div>

                      </td>

                      {/* PLAN */}

                      <td className="px-5 py-4 font-semibold text-slate-800">
                        {renewal.planName}
                      </td>

                      {/* BILLING CYCLE */}

                      <td className="whitespace-nowrap px-5 py-4">

                        <span className="rounded-md bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700">
                          {renewal.billingCycle}
                        </span>

                      </td>

                      {/* EXPIRY DATE */}

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {formatDate(
                          renewal.expiryDate
                        )}
                      </td>

                      {/* REMAINING DAYS */}

                      <td className="whitespace-nowrap px-5 py-4">

                        <RemainingDays
                          expiryDate={
                            renewal.expiryDate
                          }
                        />

                      </td>

                      {/* RENEWAL AMOUNT */}

                      <td className="whitespace-nowrap px-5 py-4 font-bold text-slate-900">

                        {formatCurrency(
                          renewal.renewalAmount
                        )}

                      </td>

                      {/* STATUS */}

                      <td className="px-5 py-4">

                        <StatusBadge
                          status={renewal.status}
                        />

                      </td>

                      {/* ACTIONS */}

                      <td className="px-5 py-4">

                        <div className="flex items-center gap-2">

                          <button
                            type="button"
                            title="View Renewal Details"
                            aria-label="View renewal details"
                            onClick={() =>
                              setViewRenewal(renewal)
                            }
                            className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100"
                          >
                            <Eye size={17} />
                          </button>

                          <button
                            type="button"
                            title="Renew Subscription"
                            disabled={
                              renewal.status ===
                                "Renewed" ||
                              renewal.status ===
                                "Pending"
                            }
                            onClick={() =>
                              openRenewalForm(renewal)
                            }
                            className="inline-flex items-center gap-2 rounded-lg bg-[#27348b] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1e296f] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <RefreshCw size={15} />
                            Renew
                          </button>

                        </div>

                      </td>

                    </tr>

                  ))

                ) : (

                  <tr>

                    <td
                      colSpan={8}
                      className="px-6 py-16"
                    >

                      <div className="flex flex-col items-center justify-center text-center">

                        <div className="mb-4 rounded-full bg-slate-100 p-5">

                          <RefreshCw
                            size={34}
                            className="text-slate-400"
                          />

                        </div>

                        <h3 className="font-semibold text-slate-800">

                          {renewals === null
                            ? "Renewal data unavailable"
                            : "No renewals found"}

                        </h3>

                        <p className="mt-1 text-sm text-slate-500">

                          {renewals === null
                            ? "Renewal records will appear after backend integration."
                            : hasFilters
                            ? "Try changing your search or filters."
                            : "No subscriptions currently match the renewal criteria."}

                        </p>

                        <Link
                          to="/super-admin/subscriptions"
                          className={`${primaryButton} mt-5`}
                        >
                          Manage Subscriptions
                        </Link>

                      </div>

                    </td>

                  </tr>

                )}

              </tbody>

            </table>

          </div>

        )}

        {/* ================================================= */}
        {/* RENEWAL HISTORY TABLE */}
        {/* ================================================= */}

        {activeTab === "history" && (

          <div className="overflow-x-auto">

            <table className="w-full min-w-[1200px] text-left text-sm">

              <thead className="bg-slate-50 text-slate-600">

                <tr>

                  {[
                    "School",
                    "Plan",
                    "Previous Expiry",
                    "New Start Date",
                    "New Expiry",
                    "Renewal Amount",
                    "Renewed On",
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

                {visibleHistory.length > 0 ? (

                  visibleHistory.map((record) => (

                    <tr
                      key={record.id}
                      className="transition hover:bg-slate-50"
                    >

                      <td className="px-5 py-4">

                        <div className="flex min-w-[190px] items-center gap-3">

                          <SchoolLogo
                            name={record.schoolName}
                            logo={record.schoolLogoUrl}
                          />

                          <div>

                            <Link
                              to={`/super-admin/schools/${encodeURIComponent(
                                record.schoolId
                              )}`}
                              className="font-semibold text-slate-900 hover:text-[#27348b]"
                            >
                              {record.schoolName}
                            </Link>

                            <p className="mt-1 text-xs text-slate-500">
                              {record.schoolCode}
                            </p>

                          </div>

                        </div>

                      </td>

                      <td className="px-5 py-4 text-slate-700">
                        {record.planName}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {formatDate(
                          record.previousExpiryDate
                        )}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {formatDate(
                          record.newStartDate
                        )}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 font-semibold text-emerald-700">
                        {formatDate(
                          record.newExpiryDate
                        )}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 font-bold text-slate-900">
                        {formatCurrency(record.amount)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {formatDate(
                          record.renewedOn
                        )}
                      </td>

                      <td className="px-5 py-4">

                        <button
                          type="button"
                          title="View Renewal History"
                          aria-label="View renewal history details"
                          onClick={() =>
                            setViewHistory(record)
                          }
                          className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100"
                        >
                          <Eye size={17} />
                        </button>

                      </td>

                    </tr>

                  ))

                ) : (

                  <tr>

                    <td
                      colSpan={8}
                      className="px-6 py-16 text-center"
                    >

                      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-slate-100">

                        <History
                          size={32}
                          className="text-slate-400"
                        />

                      </div>

                      <h3 className="font-semibold text-slate-800">

                        {renewalHistory === null
                          ? "Renewal history unavailable"
                          : "No renewal history found"}

                      </h3>

                      <p className="mt-1 text-sm text-slate-500">

                        {renewalHistory === null
                          ? "Completed renewal records will appear after backend integration."
                          : "No completed renewals match your search."}

                      </p>

                    </td>

                  </tr>

                )}

              </tbody>

            </table>

          </div>

        )}

        {/* ================= PAGINATION ================= */}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 px-5 py-4">

          <p className="text-sm text-slate-500">

            {dataUnavailable
              ? "Records unavailable"
              : `Showing ${
                  totalRecords
                    ? startIndex + 1
                    : 0
                } to ${Math.min(
                  startIndex + PAGE_SIZE,
                  totalRecords
                )} of ${totalRecords} records`}

          </p>

          <div className="flex items-center gap-2">

            <button
              type="button"
              disabled={
                dataUnavailable ||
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

              {dataUnavailable
                ? "—"
                : `${safePage} / ${totalPages}`}

            </span>

            <button
              type="button"
              disabled={
                dataUnavailable ||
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
      {/* RENEW SUBSCRIPTION MODAL */}
      {/* ================================================= */}

      {selectedRenewal && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Renew subscription"
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
          >

            {/* MODAL HEADER */}

            <div className="flex items-center justify-between border-b border-gray-200 p-6">

              <div>

                <h2 className="text-xl font-bold text-slate-900">
                  Renew Subscription
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Extend the school's ERP subscription.
                </p>

              </div>

              <button
                type="button"
                onClick={closeRenewalForm}
                aria-label="Close renewal form"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={22} />
              </button>

            </div>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="flex min-h-0 flex-col"
            >

              <div className="space-y-6 overflow-y-auto p-6">

                {/* SCHOOL INFORMATION */}

                <div className="flex flex-wrap items-center gap-4 rounded-xl border border-gray-200 bg-slate-50 p-4">

                  <SchoolLogo
                    name={selectedRenewal.schoolName}
                    logo={selectedRenewal.schoolLogoUrl}
                  />

                  <div className="min-w-0 flex-1">

                    <h3 className="font-bold text-slate-900">
                      {selectedRenewal.schoolName}
                    </h3>

                    <p className="mt-1 text-xs text-slate-500">
                      {selectedRenewal.schoolCode}
                    </p>

                  </div>

                  <StatusBadge
                    status={selectedRenewal.status}
                  />

                </div>

                {/* CURRENT SUBSCRIPTION */}

                <section>

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">
                    <School size={20} />
                    Current Subscription
                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                    <DetailItem
                      label="Subscription Plan"
                      value={selectedRenewal.planName}
                    />

                    <DetailItem
                      label="Pricing Model"
                      value={
                        selectedRenewal.pricingModel
                      }
                    />

                    <DetailItem
                      label="Current Billing Cycle"
                      value={
                        selectedRenewal.billingCycle
                      }
                    />

                    <DetailItem
                      label="Current Expiry Date"
                      value={formatDate(
                        selectedRenewal.expiryDate
                      )}
                    />

                  </div>

                </section>

                {/* RENEWAL VALIDITY */}

                <section className="border-t border-gray-100 pt-6">

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">
                    <CalendarDays size={20} />
                    Renewal Period
                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                    <div className="sm:col-span-2">

                      <label
                        htmlFor="renewal-cycle"
                        className={labelClass}
                      >
                        Billing Cycle *
                      </label>

                      <select
                        id="renewal-cycle"
                        value={form.billingCycle}
                        className={inputClass}
                        onChange={(event) =>
                          handleBillingCycleChange(
                            event.target.value as BillingCycle
                          )
                        }
                      >

                        {billingCycles.map((cycle) => (

                          <option
                            key={cycle}
                            value={cycle}
                          >
                            {cycle}
                          </option>

                        ))}

                      </select>

                    </div>

                    <div>

                      <label
                        htmlFor="renewal-start"
                        className={labelClass}
                      >
                        New Start Date *
                      </label>

                      <input
                        id="renewal-start"
                        type="date"
                        value={form.startDate}
                        min={
                          addDays(
                            selectedRenewal.expiryDate,
                            1
                          ) > getToday()
                            ? addDays(
                                selectedRenewal.expiryDate,
                                1
                              )
                            : getToday()
                        }
                        className={inputClass}
                        required
                        onChange={(event) =>
                          handleStartDateChange(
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
                        htmlFor="renewal-end"
                        className={labelClass}
                      >
                        New Expiry Date
                      </label>

                      <input
                        id="renewal-end"
                        type="date"
                        value={form.endDate}
                        readOnly
                        className={`${inputClass} bg-slate-50`}
                      />

                      {errors.endDate ? (

                        <p className={errorClass}>
                          {errors.endDate}
                        </p>

                      ) : (

                        <p className="mt-1 text-xs text-slate-500">
                          Calculated from the billing cycle.
                        </p>

                      )}

                    </div>

                  </div>

                  <div className="mt-4 flex items-start gap-3 rounded-lg bg-blue-50 p-4">

                    <Info
                      size={18}
                      className="shrink-0 text-blue-600"
                    />

                    <p className="text-xs leading-relaxed text-blue-800">
                      Early renewals begin after the
                      current subscription expires.
                      Expired subscriptions can be
                      renewed from the current date.
                    </p>

                  </div>

                </section>

                {/* RENEWAL PRICING */}

                <section className="border-t border-gray-100 pt-6">

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">
                    <IndianRupee size={20} />
                    Renewal Pricing
                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                    <div>

                      <label
                        htmlFor="renewal-students"
                        className={labelClass}
                      >
                        Billable Student Count *
                      </label>

                      <input
                        id="renewal-students"
                        type="number"
                        min="0"
                        step="1"
                        value={form.studentCount}
                        className={inputClass}
                        required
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

                    <div>

                      <label
                        htmlFor="renewal-price"
                        className={labelClass}
                      >

                        {selectedRenewal.pricingModel ===
                        "Per Student"
                          ? "Price Per Student / Cycle (₹) *"
                          : "Renewal Price / Cycle (₹) *"}

                      </label>

                      <input
                        id="renewal-price"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.agreedPrice}
                        required
                        className={inputClass}
                        placeholder="Enter agreed renewal price"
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

                    <div>

                      <label
                        htmlFor="renewal-discount"
                        className={labelClass}
                      >
                        Discount Amount (₹)
                      </label>

                      <input
                        id="renewal-discount"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.discount}
                        className={inputClass}
                        placeholder="Enter discount amount"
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

                    <div>

                      <label className={labelClass}>
                        Previous Agreed Price
                      </label>

                      <div className="rounded-lg border border-gray-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-700">

                        {formatCurrency(
                          selectedRenewal.agreedPrice
                        )}

                        {" / "}

                        {selectedRenewal.billingCycle}

                      </div>

                    </div>

                  </div>

                </section>

                {/* ADDITIONAL NOTES */}

                <section>

                  <label
                    htmlFor="renewal-notes"
                    className={labelClass}
                  >
                    Additional Notes
                  </label>

                  <textarea
                    id="renewal-notes"
                    rows={3}
                    value={form.notes}
                    className={inputClass}
                    placeholder="Enter agreed renewal terms or notes"
                    onChange={(event) =>
                      updateField(
                        "notes",
                        event.target.value
                      )
                    }
                  />

                </section>

                {/* RENEWAL SUMMARY */}

                <section className="rounded-xl border border-indigo-100 bg-indigo-50 p-5">

                  <h3 className="mb-5 font-bold text-[#27348b]">
                    Estimated Renewal Summary
                  </h3>

                  <div className="space-y-4">

                    <div className="flex items-center justify-between gap-3">

                      <span className="text-sm text-slate-600">
                        Subscription Amount
                      </span>

                      <span className="font-semibold text-slate-800">
                        {formatCurrency(baseAmount)}
                      </span>

                    </div>

                    <div className="flex items-center justify-between gap-3">

                      <span className="text-sm text-slate-600">
                        Renewal Discount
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
                          Estimated Renewal Amount
                        </span>

                        <span className="text-2xl font-bold text-[#27348b]">
                          {formatCurrency(finalAmount)}
                        </span>

                      </div>

                    </div>

                    <div className="rounded-lg bg-white p-4">

                      <p className="text-xs text-slate-500">
                        New Subscription Validity
                      </p>

                      <p className="mt-2 text-sm font-semibold text-slate-800">

                        {formatDate(form.startDate)}

                        {" — "}

                        {formatDate(form.endDate)}

                      </p>

                    </div>

                  </div>

                  <p className="mt-4 text-xs leading-relaxed text-slate-500">
                    Setup fees are not charged again in
                    this renewal estimate. Taxes and
                    final invoice amounts will be
                    handled by the backend.
                  </p>

                </section>

                {/* VALIDATION MESSAGE */}

                {formMessage && (

                  <div
                    role="status"
                    className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800"
                  >

                    <Info
                      size={18}
                      className="shrink-0"
                    />

                    {formMessage}

                  </div>

                )}

              </div>

              {/* MODAL FOOTER */}

              <div className="flex flex-wrap justify-end gap-3 border-t border-gray-200 bg-slate-50 p-5">

                <button
                  type="button"
                  onClick={closeRenewalForm}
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
                  Confirm Renewal
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {/* ================================================= */}
      {/* VIEW RENEWAL DETAILS MODAL */}
      {/* ================================================= */}

      {viewRenewal && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Renewal details"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl"
          >

            <div className="flex items-center justify-between border-b border-gray-200 p-6">

              <h2 className="text-xl font-bold text-slate-900">
                Renewal Details
              </h2>

              <button
                type="button"
                onClick={() => setViewRenewal(null)}
                aria-label="Close renewal details"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={22} />
              </button>

            </div>

            <div className="space-y-6 p-6">

              <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-5">

                <SchoolLogo
                  name={viewRenewal.schoolName}
                  logo={viewRenewal.schoolLogoUrl}
                />

                <div className="min-w-0 flex-1">

                  <Link
                    to={`/super-admin/schools/${encodeURIComponent(
                      viewRenewal.schoolId
                    )}`}
                    className="text-lg font-bold text-slate-900 hover:text-[#27348b]"
                  >
                    {viewRenewal.schoolName}
                  </Link>

                  <p className="mt-1 text-xs text-slate-500">
                    {viewRenewal.schoolCode}
                  </p>

                </div>

                <StatusBadge
                  status={viewRenewal.status}
                />

              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                <DetailItem
                  label="Subscription Plan"
                  value={viewRenewal.planName}
                />

                <DetailItem
                  label="Billing Cycle"
                  value={viewRenewal.billingCycle}
                />

                <DetailItem
                  label="Pricing Model"
                  value={viewRenewal.pricingModel}
                />

                <DetailItem
                  label="Billable Students"
                  value={viewRenewal.studentCount}
                />

                <DetailItem
                  label="Start Date"
                  value={formatDate(
                    viewRenewal.startDate
                  )}
                />

                <DetailItem
                  label="Expiry Date"
                  value={formatDate(
                    viewRenewal.expiryDate
                  )}
                />

              </div>

              <div className="flex items-center justify-between rounded-lg border border-gray-200 p-4">

                <p className="text-sm font-medium text-slate-600">
                  Remaining Validity
                </p>

                <RemainingDays
                  expiryDate={viewRenewal.expiryDate}
                />

              </div>

              <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-5">

                <p className="text-sm font-medium text-indigo-700">
                  Estimated Renewal Amount
                </p>

                <h3 className="mt-2 text-3xl font-bold text-[#27348b]">

                  {formatCurrency(
                    viewRenewal.renewalAmount
                  )}

                </h3>

              </div>

            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-gray-200 p-5">

              <button
                type="button"
                onClick={() => setViewRenewal(null)}
                className={secondaryButton}
              >
                Close
              </button>

              <button
                type="button"
                disabled={
                  viewRenewal.status === "Renewed" ||
                  viewRenewal.status === "Pending"
                }
                onClick={() => {
                  openRenewalForm(viewRenewal);
                  setViewRenewal(null);
                }}
                className={primaryButton}
              >
                <RefreshCw size={17} />
                Renew Subscription
              </button>

            </div>

          </div>

        </div>

      )}

      {/* ================================================= */}
      {/* VIEW RENEWAL HISTORY MODAL */}
      {/* ================================================= */}

      {viewHistory && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Renewal history details"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl"
          >

            <div className="flex items-center justify-between border-b border-gray-200 p-6">

              <h2 className="text-xl font-bold text-slate-900">
                Renewal History Details
              </h2>

              <button
                type="button"
                onClick={() => setViewHistory(null)}
                aria-label="Close renewal history"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={22} />
              </button>

            </div>

            <div className="space-y-6 p-6">

              <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-5">

                <SchoolLogo
                  name={viewHistory.schoolName}
                  logo={viewHistory.schoolLogoUrl}
                />

                <div className="flex-1">

                  <h3 className="text-lg font-bold text-slate-900">
                    {viewHistory.schoolName}
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    {viewHistory.schoolCode}
                  </p>

                </div>

                <StatusBadge status="Renewed" />

              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                <DetailItem
                  label="Subscription Plan"
                  value={viewHistory.planName}
                />

                <DetailItem
                  label="Previous Expiry Date"
                  value={formatDate(
                    viewHistory.previousExpiryDate
                  )}
                />

                <DetailItem
                  label="New Start Date"
                  value={formatDate(
                    viewHistory.newStartDate
                  )}
                />

                <DetailItem
                  label="New Expiry Date"
                  value={formatDate(
                    viewHistory.newExpiryDate
                  )}
                />

                <DetailItem
                  label="Renewed On"
                  value={formatDate(
                    viewHistory.renewedOn
                  )}
                />

                <DetailItem
                  label="Renewed By"
                  value={viewHistory.renewedBy}
                />

              </div>

              <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-5">

                <p className="text-sm font-medium text-indigo-700">
                  Renewal Amount
                </p>

                <h3 className="mt-2 text-3xl font-bold text-[#27348b]">

                  {formatCurrency(
                    viewHistory.amount
                  )}

                </h3>

              </div>

              {viewHistory.notes && (

                <div className="rounded-lg border border-gray-200 p-4">

                  <h3 className="font-semibold text-slate-800">
                    Additional Notes
                  </h3>

                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                    {viewHistory.notes}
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

              <button
                type="button"
                onClick={() => setViewHistory(null)}
                className={primaryButton}
              >
                Close
              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  );
}