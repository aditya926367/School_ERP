import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";

import {
  CreditCard,
  IndianRupee,
  Wallet,
  Clock,
  CheckCircle2,
  Plus,
  Search,
  Eye,
  Download,
  X,
  School,
  Receipt,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Info,
  Save,
  ArrowRight,
} from "lucide-react";

// =====================================================
// TYPES
// =====================================================

type PaymentStatus =
  | "Completed"
  | "Pending"
  | "Failed"
  | "Refunded";

type PaymentMethod =
  | "Cash"
  | "UPI"
  | "Bank Transfer"
  | "Cheque"
  | "Credit Card"
  | "Debit Card"
  | "Other";

interface SchoolOption {
  id: string;
  name: string;
  code: string;
  logo_url: string | null;
}

interface InvoiceOption {
  id: string;
  invoiceNumber: string;
  schoolId: string;
  subscriptionId: string;
  planName: string;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  dueDate: string;
}

interface PaymentRecord {
  id: string;
  receiptNumber: string;
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  schoolLogoUrl: string | null;
  subscriptionId: string;
  invoiceId: string;
  invoiceNumber: string;
  planName: string;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  transactionReference: string;
  status: PaymentStatus;
  receivedBy: string;
  notes: string;
  createdAt: string;
}

interface PaymentSummary {
  totalReceived: number;
  monthlyRevenue: number;
  outstandingAmount: number;
  completedPayments: number;
}

interface PaymentForm {
  schoolId: string;
  invoiceId: string;
  amount: string;
  paymentDate: string;
  paymentMethod: PaymentMethod | "";
  transactionReference: string;
  notes: string;
}

// =====================================================
// CONFIGURATION
// =====================================================

const PAGE_SIZE = 10;

const DEFAULT_SCHOOL_LOGO =
  `${import.meta.env.BASE_URL}default-school-logo.svg`;

const paymentMethods: PaymentMethod[] = [
  "Cash",
  "UPI",
  "Bank Transfer",
  "Cheque",
  "Credit Card",
  "Debit Card",
  "Other",
];

const paymentStatuses: PaymentStatus[] = [
  "Completed",
  "Pending",
  "Failed",
  "Refunded",
];

const initialForm: PaymentForm = {
  schoolId: "",
  invoiceId: "",
  amount: "",
  paymentDate: "",
  paymentMethod: "",
  transactionReference: "",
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
  });
}

function getToday() {
  const date = new Date();

  const year = date.getFullYear();

  const month = String(
    date.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    date.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function validAmount(value: string) {
  return (
    /^\d+(\.\d{1,2})?$/.test(value.trim()) &&
    Number.isFinite(Number(value)) &&
    Number(value) > 0
  );
}

// =====================================================
// LOCAL UI COMPONENTS
// =====================================================

function StatusBadge({
  status,
}: {
  status: PaymentStatus;
}) {
  const colors: Record<PaymentStatus, string> = {
    Completed: "bg-emerald-50 text-emerald-700",
    Pending: "bg-amber-50 text-amber-700",
    Failed: "bg-red-50 text-red-700",
    Refunded: "bg-purple-50 text-purple-700",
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

export default function Payments() {

  // ===================================================
  // SERVER DATA STATES
  // ===================================================

  // Future backend integration will populate these states.
  // No hardcoded business records are used.

  const [payments] =
    useState<PaymentRecord[] | null>(null);

  const [schools] =
    useState<SchoolOption[] | null>(null);

  const [invoices] =
    useState<InvoiceOption[] | null>(null);

  const [summary] =
    useState<PaymentSummary | null>(null);

  const records = payments ?? [];

  // ===================================================
  // FILTER STATES
  // ===================================================

  const [search, setSearch] = useState("");

  const [schoolFilter, setSchoolFilter] =
    useState("All");

  const [statusFilter, setStatusFilter] =
    useState("All");

  const [methodFilter, setMethodFilter] =
    useState("All");

  const [fromDate, setFromDate] =
    useState("");

  const [toDate, setToDate] =
    useState("");

  const [currentPage, setCurrentPage] =
    useState(1);

  // ===================================================
  // MODAL STATES
  // ===================================================

  const [showForm, setShowForm] =
    useState(false);

  const [viewPayment, setViewPayment] =
    useState<PaymentRecord | null>(null);

  // ===================================================
  // FORM STATES
  // ===================================================

  const [form, setForm] =
    useState<PaymentForm>(initialForm);

  const [errors, setErrors] = useState<
    Partial<Record<keyof PaymentForm, string>>
  >({});

  const [formMessage, setFormMessage] =
    useState("");

  // ===================================================
  // SELECTED SCHOOL AND INVOICE
  // ===================================================

  const selectedSchool = (schools ?? []).find(
    (school) => school.id === form.schoolId
  );

  const availableInvoices = (invoices ?? []).filter(
    (invoice) =>
      invoice.schoolId === form.schoolId &&
      invoice.outstandingAmount > 0
  );

  const selectedInvoice = availableInvoices.find(
    (invoice) => invoice.id === form.invoiceId
  );

  // ===================================================
  // SUMMARY CARDS
  // ===================================================

  const stats = [
    {
      title: "Total Revenue Received",
      value: formatCurrency(summary?.totalReceived),
      description: "Net ERP payments received",
      icon: IndianRupee,
      background: "bg-blue-50",
      color: "text-blue-600",
    },
    {
      title: "Monthly Revenue",
      value: formatCurrency(summary?.monthlyRevenue),
      description: "Payments received this month",
      icon: Wallet,
      background: "bg-emerald-50",
      color: "text-emerald-600",
    },
    {
      title: "Outstanding Amount",
      value: formatCurrency(summary?.outstandingAmount),
      description: "Unpaid subscription invoices",
      icon: Clock,
      background: "bg-amber-50",
      color: "text-amber-600",
    },
    {
      title: "Completed Payments",
      value:
        summary?.completedPayments.toLocaleString(
          "en-IN"
        ) ?? "—",
      description: "Successfully completed transactions",
      icon: CheckCircle2,
      background: "bg-indigo-50",
      color: "text-indigo-600",
    },
  ];

  // ===================================================
  // SEARCH AND FILTERS
  // ===================================================

  const filteredPayments = records.filter((payment) => {

    const keyword = search.trim().toLowerCase();

    const matchesSearch = [
      payment.schoolName,
      payment.schoolCode,
      payment.receiptNumber,
      payment.invoiceNumber,
      payment.transactionReference,
      payment.planName,
    ].some((value) =>
      (value ?? "").toLowerCase().includes(keyword)
    );

    const matchesSchool =
      schoolFilter === "All" ||
      payment.schoolId === schoolFilter;

    const matchesStatus =
      statusFilter === "All" ||
      payment.status === statusFilter;

    const matchesMethod =
      methodFilter === "All" ||
      payment.paymentMethod === methodFilter;

    const paymentDate =
      payment.paymentDate.slice(0, 10);

    const matchesFromDate =
      !fromDate ||
      paymentDate >= fromDate;

    const matchesToDate =
      !toDate ||
      paymentDate <= toDate;

    return (
      matchesSearch &&
      matchesSchool &&
      matchesStatus &&
      matchesMethod &&
      matchesFromDate &&
      matchesToDate
    );
  });

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredPayments.length / PAGE_SIZE)
  );

  const safePage = Math.min(
    currentPage,
    totalPages
  );

  const startIndex =
    (safePage - 1) * PAGE_SIZE;

  const visiblePayments = filteredPayments.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  const hasFilters =
    search.trim() !== "" ||
    schoolFilter !== "All" ||
    statusFilter !== "All" ||
    methodFilter !== "All" ||
    fromDate !== "" ||
    toDate !== "";

  function resetFilters() {
    setSearch("");
    setSchoolFilter("All");
    setStatusFilter("All");
    setMethodFilter("All");
    setFromDate("");
    setToDate("");
    setCurrentPage(1);
  }

  // ===================================================
  // FORM HANDLERS
  // ===================================================

  function updateField<K extends keyof PaymentForm>(
    field: K,
    value: PaymentForm[K]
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

  function openPaymentForm() {
    setForm({
      ...initialForm,
      paymentDate: getToday(),
    });

    setErrors({});
    setFormMessage("");
    setShowForm(true);
  }

  function closePaymentForm() {
    setShowForm(false);
    setForm({ ...initialForm });
    setErrors({});
    setFormMessage("");
  }

  function handleSchoolChange(schoolId: string) {
    setForm((previous) => ({
      ...previous,
      schoolId,
      invoiceId: "",
      amount: "",
    }));

    setErrors({});
    setFormMessage("");
  }

  function handleInvoiceChange(invoiceId: string) {
    setForm((previous) => ({
      ...previous,
      invoiceId,
      amount: "",
    }));

    setErrors({});
    setFormMessage("");
  }

  // ===================================================
  // PAYMENT ESTIMATION
  // ===================================================

  const enteredAmount = validAmount(form.amount)
    ? Number(form.amount)
    : null;

  const remainingAmount =
    selectedInvoice &&
    enteredAmount !== null &&
    enteredAmount <= selectedInvoice.outstandingAmount
      ? Math.round(
          (
            selectedInvoice.outstandingAmount -
            enteredAmount
          ) * 100
        ) / 100
      : null;

  // ===================================================
  // FORM VALIDATION
  // ===================================================

  function validateForm() {

    const newErrors: Partial<
      Record<keyof PaymentForm, string>
    > = {};

    if (!selectedSchool) {
      newErrors.schoolId =
        schools === null
          ? "School records are unavailable."
          : "Select a registered school.";
    }

    if (!selectedInvoice) {
      newErrors.invoiceId =
        invoices === null
          ? "Invoice records are unavailable."
          : "Select an outstanding invoice.";
    }

    if (!validAmount(form.amount)) {
      newErrors.amount =
        "Enter a valid payment amount greater than zero.";
    }

    if (
      selectedInvoice &&
      validAmount(form.amount) &&
      Number(form.amount) >
        selectedInvoice.outstandingAmount
    ) {
      newErrors.amount =
        "Payment cannot exceed the outstanding amount.";
    }

    if (!form.paymentDate) {
      newErrors.paymentDate =
        "Select the payment date.";
    } else if (form.paymentDate > getToday()) {
      newErrors.paymentDate =
        "Payment date cannot be in the future.";
    }

    if (!form.paymentMethod) {
      newErrors.paymentMethod =
        "Select a payment method.";
    }

    if (
      form.paymentMethod &&
      form.paymentMethod !== "Cash" &&
      !form.transactionReference.trim()
    ) {
      newErrors.transactionReference =
        "Enter the transaction or payment reference.";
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
    // Record payment against the selected invoice.
    // Backend generates payment ID and receipt number.
    // Backend verifies outstanding balance and references.

    setFormMessage(
      "Form validation passed. Recording payments requires backend integration."
    );
  }

  // ===================================================
  // CSV EXPORT
  // ===================================================

  function exportPayments() {

    if (
      payments === null ||
      filteredPayments.length === 0
    ) {
      return;
    }

    const headers = [
      "Receipt Number",
      "School Name",
      "School Code",
      "Invoice Number",
      "Subscription Plan",
      "Amount",
      "Payment Date",
      "Payment Method",
      "Transaction Reference",
      "Status",
      "Received By",
    ];

    function escapeCsv(
      value: string | number | null | undefined
    ) {
      let text = String(value ?? "");

      // Prevent spreadsheet formula injection.
      if (/^\s*[=+\-@]|^[\t\r\n]/.test(text)) {
        text = `'${text}`;
      }

      return `"${text.replace(/"/g, '""')}"`;
    }

    const rows = [
      headers.map(escapeCsv).join(","),

      ...filteredPayments.map((payment) =>
        [
          payment.receiptNumber,
          payment.schoolName,
          payment.schoolCode,
          payment.invoiceNumber,
          payment.planName,
          payment.amount,
          payment.paymentDate,
          payment.paymentMethod,
          payment.transactionReference,
          payment.status,
          payment.receivedBy,
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];

    const blob = new Blob(
      ["\uFEFF", rows.join("\r\n")],
      {
        type: "text/csv;charset=utf-8;",
      }
    );

    const url = URL.createObjectURL(blob);

    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "erp-payments.csv";

    document.body.appendChild(anchor);

    anchor.click();

    anchor.remove();

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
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
            Payments
          </h1>

          <p className="mt-1 text-sm text-slate-500 sm:text-base">
            Manage ERP subscription payments, revenue
            and outstanding school balances.
          </p>

        </div>

        <button
          type="button"
          onClick={openPaymentForm}
          className={primaryButton}
        >
          <Plus size={19} />
          Record Payment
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

                <div className="min-w-0">

                  <p className="text-sm font-medium text-slate-500">
                    {stat.title}
                  </p>

                  <h2 className="mt-2 break-words text-2xl font-bold text-slate-900">
                    {stat.value}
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

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

        <Link
          to="/super-admin/subscriptions"
          className={`${cardClass} flex items-center gap-4 transition hover:border-[#27348b]`}
        >

          <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
            <CreditCard size={24} />
          </div>

          <div className="flex-1">

            <h3 className="font-semibold text-slate-800">
              Manage Subscriptions
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              View school subscription plans and validity.
            </p>

          </div>

          <ArrowRight size={18} className="text-slate-400" />

        </Link>

        <Link
          to="/super-admin/reports"
          className={`${cardClass} flex items-center gap-4 transition hover:border-[#27348b]`}
        >

          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
            <Receipt size={24} />
          </div>

          <div className="flex-1">

            <h3 className="font-semibold text-slate-800">
              Revenue Reports
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              View ERP revenue and financial reports.
            </p>

          </div>

          <ArrowRight size={18} className="text-slate-400" />

        </Link>

      </div>

      {/* ================= PAYMENT DIRECTORY ================= */}

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">

        <div className="border-b border-gray-100 p-5 sm:p-6">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div>

              <h2 className="text-lg font-bold text-slate-900">
                Payment History
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                View all ERP subscription payment transactions.
              </p>

            </div>

            <button
              type="button"
              onClick={exportPayments}
              disabled={
                payments === null ||
                filteredPayments.length === 0
              }
              className={secondaryButton}
            >
              <Download size={17} />
              Export CSV
            </button>

          </div>

          {/* SEARCH AND FILTERS */}

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

            <div className="relative min-w-0">

              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={search}
                aria-label="Search payments"
                placeholder="Search school, receipt or reference..."
                className={`${inputClass} pl-10`}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCurrentPage(1);
                }}
              />

            </div>

            {/* SCHOOL FILTER */}

            <select
              value={schoolFilter}
              aria-label="Filter by school"
              className={inputClass}
              onChange={(event) => {
                setSchoolFilter(event.target.value);
                setCurrentPage(1);
              }}
            >

              <option value="All">
                All Schools
              </option>

              {(schools ?? []).map((school) => (

                <option
                  key={school.id}
                  value={school.id}
                >
                  {school.name}
                </option>

              ))}

            </select>

            {/* PAYMENT METHOD FILTER */}

            <select
              value={methodFilter}
              aria-label="Filter by payment method"
              className={inputClass}
              onChange={(event) => {
                setMethodFilter(event.target.value);
                setCurrentPage(1);
              }}
            >

              <option value="All">
                All Payment Methods
              </option>

              {paymentMethods.map((method) => (

                <option key={method} value={method}>
                  {method}
                </option>

              ))}

            </select>

            {/* STATUS FILTER */}

            <select
              value={statusFilter}
              aria-label="Filter by payment status"
              className={inputClass}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setCurrentPage(1);
              }}
            >

              <option value="All">
                All Status
              </option>

              {paymentStatuses.map((status) => (

                <option key={status} value={status}>
                  {status}
                </option>

              ))}

            </select>

          </div>

          {/* DATE FILTERS */}

          <div className="mt-4 flex flex-wrap items-end gap-3">

            <div>

              <label
                htmlFor="filter-from-date"
                className={labelClass}
              >
                From Date
              </label>

              <input
                id="filter-from-date"
                type="date"
                value={fromDate}
                max={toDate || getToday()}
                className={inputClass}
                onChange={(event) => {
                  setFromDate(event.target.value);
                  setCurrentPage(1);
                }}
              />

            </div>

            <div>

              <label
                htmlFor="filter-to-date"
                className={labelClass}
              >
                To Date
              </label>

              <input
                id="filter-to-date"
                type="date"
                value={toDate}
                min={fromDate || undefined}
                max={getToday()}
                className={inputClass}
                onChange={(event) => {
                  setToDate(event.target.value);
                  setCurrentPage(1);
                }}
              />

            </div>

            {hasFilters && (

              <button
                type="button"
                onClick={resetFilters}
                className={secondaryButton}
              >
                <X size={16} />
                Reset Filters
              </button>

            )}

          </div>

        </div>

        {/* ================= PAYMENT TABLE ================= */}

        <div className="overflow-x-auto">

          <table className="w-full min-w-[1400px] text-left text-sm">

            <thead className="bg-slate-50 text-slate-600">

              <tr>

                {[
                  "Receipt No.",
                  "School",
                  "Invoice No.",
                  "Subscription Plan",
                  "Amount",
                  "Payment Date",
                  "Payment Method",
                  "Transaction Reference",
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

              {visiblePayments.length > 0 ? (

                visiblePayments.map((payment) => (

                  <tr
                    key={payment.id}
                    className="transition hover:bg-slate-50"
                  >

                    {/* RECEIPT NUMBER */}

                    <td className="whitespace-nowrap px-5 py-4">

                      <span className="font-semibold text-[#27348b]">
                        {payment.receiptNumber || "—"}
                      </span>

                    </td>

                    {/* SCHOOL */}

                    <td className="px-5 py-4">

                      <div className="flex min-w-[190px] items-center gap-3">

                        <SchoolLogo
                          name={payment.schoolName}
                          logo={payment.schoolLogoUrl}
                        />

                        <div>

                          <Link
                            to={`/super-admin/schools/${encodeURIComponent(
                              payment.schoolId
                            )}`}
                            className="font-semibold text-slate-900 hover:text-[#27348b] hover:underline"
                          >
                            {payment.schoolName}
                          </Link>

                          <p className="mt-1 text-xs text-slate-500">
                            {payment.schoolCode}
                          </p>

                        </div>

                      </div>

                    </td>

                    {/* INVOICE */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      {payment.invoiceNumber}
                    </td>

                    {/* PLAN */}

                    <td className="px-5 py-4 text-slate-700">
                      {payment.planName}
                    </td>

                    {/* AMOUNT */}

                    <td className="whitespace-nowrap px-5 py-4 font-bold text-slate-900">

                      {formatCurrency(payment.amount)}

                    </td>

                    {/* PAYMENT DATE */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">

                      {formatDate(payment.paymentDate)}

                    </td>

                    {/* PAYMENT METHOD */}

                    <td className="whitespace-nowrap px-5 py-4">

                      <span className="rounded-md bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700">
                        {payment.paymentMethod}
                      </span>

                    </td>

                    {/* TRANSACTION REFERENCE */}

                    <td className="px-5 py-4">

                      <p
                        title={payment.transactionReference}
                        className="max-w-[180px] truncate text-slate-600"
                      >
                        {payment.transactionReference || "—"}
                      </p>

                    </td>

                    {/* STATUS */}

                    <td className="px-5 py-4">

                      <StatusBadge status={payment.status} />

                    </td>

                    {/* ACTIONS */}

                    <td className="px-5 py-4">

                      <button
                        type="button"
                        title="View Payment Details"
                        aria-label="View payment details"
                        onClick={() =>
                          setViewPayment(payment)
                        }
                        className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100"
                      >
                        <Eye size={18} />
                      </button>

                    </td>

                  </tr>

                ))

              ) : (

                <tr>

                  <td colSpan={10} className="px-6 py-16">

                    <div className="flex flex-col items-center justify-center text-center">

                      <div className="mb-4 rounded-full bg-slate-100 p-5">

                        <CreditCard
                          size={34}
                          className="text-slate-400"
                        />

                      </div>

                      <h3 className="font-semibold text-slate-800">

                        {payments === null
                          ? "Payment data unavailable"
                          : "No payments found"}

                      </h3>

                      <p className="mt-1 text-sm text-slate-500">

                        {payments === null
                          ? "Payment records will appear after backend integration."
                          : hasFilters
                          ? "Try changing your search or filters."
                          : "Record your first ERP subscription payment."}

                      </p>

                      {hasFilters && payments !== null ? (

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
                          onClick={openPaymentForm}
                          className={`${primaryButton} mt-5`}
                        >
                          <Plus size={17} />
                          Record Payment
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

            {payments === null
              ? "Records unavailable"
              : `Showing ${
                  filteredPayments.length
                    ? startIndex + 1
                    : 0
                } to ${Math.min(
                  startIndex + PAGE_SIZE,
                  filteredPayments.length
                )} of ${filteredPayments.length} payments`}

          </p>

          <div className="flex items-center gap-2">

            <button
              type="button"
              disabled={
                payments === null || safePage <= 1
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

              {payments === null
                ? "—"
                : `${safePage} / ${totalPages}`}

            </span>

            <button
              type="button"
              disabled={
                payments === null ||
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
      {/* RECORD PAYMENT MODAL */}
      {/* ================================================= */}

      {showForm && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-form-title"
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
          >

            {/* MODAL HEADER */}

            <div className="flex items-center justify-between border-b border-gray-200 p-6">

              <div>

                <h2
                  id="payment-form-title"
                  className="text-xl font-bold text-slate-900"
                >
                  Record Payment
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Record a payment received from a client school.
                </p>

              </div>

              <button
                type="button"
                onClick={closePaymentForm}
                aria-label="Close payment form"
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

                {/* ================= SCHOOL SELECTION ================= */}

                <section>

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">

                    <School size={20} />

                    School Information

                  </h3>

                  <label
                    htmlFor="payment-school"
                    className={labelClass}
                  >
                    Select School *
                  </label>

                  <select
                    id="payment-school"
                    value={form.schoolId}
                    disabled={schools === null}
                    required
                    className={inputClass}
                    onChange={(event) =>
                      handleSchoolChange(event.target.value)
                    }
                  >

                    <option value="">

                      {schools === null
                        ? "School records unavailable"
                        : "Select a registered school"}

                    </option>

                    {(schools ?? []).map((school) => (

                      <option
                        key={school.id}
                        value={school.id}
                      >
                        {school.name} ({school.code})
                      </option>

                    ))}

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
                        </p>

                      </div>

                    </div>

                  )}

                </section>

                {/* ================= INVOICE SELECTION ================= */}

                <section className="border-t border-gray-100 pt-6">

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">

                    <Receipt size={20} />

                    Subscription Invoice

                  </h3>

                  <label
                    htmlFor="payment-invoice"
                    className={labelClass}
                  >
                    Select Outstanding Invoice *
                  </label>

                  <select
                    id="payment-invoice"
                    value={form.invoiceId}
                    disabled={
                      invoices === null ||
                      !form.schoolId
                    }
                    required
                    className={inputClass}
                    onChange={(event) =>
                      handleInvoiceChange(event.target.value)
                    }
                  >

                    <option value="">

                      {invoices === null
                        ? "Invoice records unavailable"
                        : !form.schoolId
                        ? "Select school first"
                        : "Select an outstanding invoice"}

                    </option>

                    {availableInvoices.map((invoice) => (

                      <option
                        key={invoice.id}
                        value={invoice.id}
                      >

                        {invoice.invoiceNumber}
                        {" — "}
                        {invoice.planName}
                        {" — "}
                        {formatCurrency(
                          invoice.outstandingAmount
                        )}

                      </option>

                    ))}

                  </select>

                  {errors.invoiceId && (

                    <p className={errorClass}>
                      {errors.invoiceId}
                    </p>

                  )}

                  <Link
                    to="/super-admin/subscriptions"
                    className="mt-3 inline-block text-xs font-semibold text-[#27348b] hover:underline"
                  >
                    Manage School Subscriptions
                  </Link>

                  {/* INVOICE SUMMARY */}

                  {selectedInvoice && (

                    <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-indigo-100 bg-indigo-50 p-4 sm:grid-cols-3">

                      <div>

                        <p className="text-xs text-slate-500">
                          Invoice Amount
                        </p>

                        <p className="mt-1 font-bold text-slate-900">

                          {formatCurrency(
                            selectedInvoice.totalAmount
                          )}

                        </p>

                      </div>

                      <div>

                        <p className="text-xs text-slate-500">
                          Already Paid
                        </p>

                        <p className="mt-1 font-bold text-emerald-600">

                          {formatCurrency(
                            selectedInvoice.paidAmount
                          )}

                        </p>

                      </div>

                      <div>

                        <p className="text-xs text-slate-500">
                          Outstanding Amount
                        </p>

                        <p className="mt-1 font-bold text-amber-700">

                          {formatCurrency(
                            selectedInvoice.outstandingAmount
                          )}

                        </p>

                      </div>

                    </div>

                  )}

                </section>

                {/* ================= PAYMENT DETAILS ================= */}

                <section className="border-t border-gray-100 pt-6">

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">

                    <IndianRupee size={20} />

                    Payment Details

                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                    {/* PAYMENT AMOUNT */}

                    <div>

                      <label
                        htmlFor="payment-amount"
                        className={labelClass}
                      >
                        Amount Received (₹) *
                      </label>

                      <input
                        id="payment-amount"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={form.amount}
                        required
                        placeholder="Enter received amount"
                        className={inputClass}
                        onChange={(event) =>
                          updateField(
                            "amount",
                            event.target.value
                          )
                        }
                      />

                      {errors.amount && (

                        <p className={errorClass}>
                          {errors.amount}
                        </p>

                      )}

                    </div>

                    {/* PAYMENT DATE */}

                    <div>

                      <label
                        htmlFor="payment-date"
                        className={labelClass}
                      >
                        Payment Date *
                      </label>

                      <input
                        id="payment-date"
                        type="date"
                        max={getToday()}
                        value={form.paymentDate}
                        required
                        className={inputClass}
                        onChange={(event) =>
                          updateField(
                            "paymentDate",
                            event.target.value
                          )
                        }
                      />

                      {errors.paymentDate && (

                        <p className={errorClass}>
                          {errors.paymentDate}
                        </p>

                      )}

                    </div>

                    {/* PAYMENT METHOD */}

                    <div>

                      <label
                        htmlFor="payment-method"
                        className={labelClass}
                      >
                        Payment Method *
                      </label>

                      <select
                        id="payment-method"
                        value={form.paymentMethod}
                        required
                        className={inputClass}
                        onChange={(event) =>
                          updateField(
                            "paymentMethod",
                            event.target.value as PaymentMethod | ""
                          )
                        }
                      >

                        <option value="">
                          Select payment method
                        </option>

                        {paymentMethods.map((method) => (

                          <option
                            key={method}
                            value={method}
                          >
                            {method}
                          </option>

                        ))}

                      </select>

                      {errors.paymentMethod && (

                        <p className={errorClass}>
                          {errors.paymentMethod}
                        </p>

                      )}

                    </div>

                    {/* TRANSACTION REFERENCE */}

                    <div>

                      <label
                        htmlFor="transaction-reference"
                        className={labelClass}
                      >

                        Transaction Reference

                        {form.paymentMethod &&
                          form.paymentMethod !== "Cash" &&
                          " *"}

                      </label>

                      <input
                        id="transaction-reference"
                        type="text"
                        value={form.transactionReference}
                        placeholder="Enter UTR or transaction reference"
                        className={inputClass}
                        onChange={(event) =>
                          updateField(
                            "transactionReference",
                            event.target.value
                          )
                        }
                      />

                      {errors.transactionReference && (

                        <p className={errorClass}>
                          {errors.transactionReference}
                        </p>

                      )}

                    </div>

                    {/* NOTES */}

                    <div className="sm:col-span-2">

                      <label
                        htmlFor="payment-notes"
                        className={labelClass}
                      >
                        Additional Notes
                      </label>

                      <textarea
                        id="payment-notes"
                        rows={3}
                        value={form.notes}
                        placeholder="Enter additional payment information"
                        className={inputClass}
                        onChange={(event) =>
                          updateField(
                            "notes",
                            event.target.value
                          )
                        }
                      />

                    </div>

                  </div>

                </section>

                {/* ================= PAYMENT SUMMARY ================= */}

                <section className="rounded-xl border border-indigo-100 bg-indigo-50 p-5">

                  <h3 className="mb-5 font-bold text-[#27348b]">
                    Estimated Payment Summary
                  </h3>

                  <div className="space-y-4">

                    <div className="flex items-center justify-between gap-3">

                      <span className="text-sm text-slate-600">
                        Total Invoice Amount
                      </span>

                      <span className="font-semibold text-slate-800">

                        {formatCurrency(
                          selectedInvoice?.totalAmount
                        )}

                      </span>

                    </div>

                    <div className="flex items-center justify-between gap-3">

                      <span className="text-sm text-slate-600">
                        Previously Paid
                      </span>

                      <span className="font-semibold text-emerald-600">

                        {formatCurrency(
                          selectedInvoice?.paidAmount
                        )}

                      </span>

                    </div>

                    <div className="flex items-center justify-between gap-3">

                      <span className="text-sm text-slate-600">
                        Current Payment
                      </span>

                      <span className="font-semibold text-[#27348b]">

                        {formatCurrency(enteredAmount)}

                      </span>

                    </div>

                    <div className="border-t border-indigo-200 pt-4">

                      <div className="flex items-center justify-between gap-3">

                        <span className="font-bold text-slate-800">
                          Remaining Balance
                        </span>

                        <span className="text-2xl font-bold text-[#27348b]">

                          {formatCurrency(
                            remainingAmount
                          )}

                        </span>

                      </div>

                    </div>

                    {remainingAmount !== null && (

                      <div className="rounded-lg bg-white p-3 text-sm">

                        {remainingAmount === 0 ? (

                          <p className="flex items-center gap-2 font-medium text-emerald-700">

                            <CheckCircle2 size={18} />

                            Full payment amount

                          </p>

                        ) : (

                          <p className="flex items-center gap-2 font-medium text-amber-700">

                            <Clock size={18} />

                            Partial payment amount

                          </p>

                        )}

                      </div>

                    )}

                  </div>

                </section>

                {/* IMPORTANT INFORMATION */}

                <div className="flex items-start gap-3 rounded-lg border border-blue-100 bg-blue-50 p-4">

                  <Info
                    size={19}
                    className="shrink-0 text-blue-600"
                  />

                  <p className="text-xs leading-relaxed text-blue-800">

                    Receipt numbers, final payment status
                    and invoice balances will be generated
                    and verified by the backend.
                    Recording a payment does not initiate
                    a bank transaction.

                  </p>

                </div>

                {/* VALIDATION MESSAGE */}

                {formMessage && (

                  <div
                    role="status"
                    className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800"
                  >
                    {formMessage}
                  </div>

                )}

              </div>

              {/* ================= MODAL FOOTER ================= */}

              <div className="flex flex-wrap justify-end gap-3 border-t border-gray-200 bg-slate-50 p-5">

                <button
                  type="button"
                  onClick={closePaymentForm}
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
                  Record Payment
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {/* ================================================= */}
      {/* VIEW PAYMENT DETAILS MODAL */}
      {/* ================================================= */}

      {viewPayment && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Payment details"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl"
          >

            <div className="flex items-center justify-between border-b border-gray-200 p-6">

              <div>

                <h2 className="text-xl font-bold text-slate-900">
                  Payment Details
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  ERP subscription transaction information
                </p>

              </div>

              <button
                type="button"
                onClick={() => setViewPayment(null)}
                aria-label="Close payment details"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={22} />
              </button>

            </div>

            <div className="space-y-6 p-6">

              {/* SCHOOL INFORMATION */}

              <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-5">

                <SchoolLogo
                  name={viewPayment.schoolName}
                  logo={viewPayment.schoolLogoUrl}
                />

                <div className="min-w-0 flex-1">

                  <Link
                    to={`/super-admin/schools/${encodeURIComponent(
                      viewPayment.schoolId
                    )}`}
                    className="break-words text-lg font-bold text-slate-900 hover:text-[#27348b]"
                  >
                    {viewPayment.schoolName}
                  </Link>

                  <p className="mt-1 text-sm text-slate-500">
                    {viewPayment.schoolCode}
                  </p>

                </div>

                <StatusBadge
                  status={viewPayment.status}
                />

              </div>

              {/* PAYMENT AMOUNT */}

              <div className="rounded-xl border border-blue-100 bg-blue-50 p-5 text-center">

                <CreditCard
                  size={28}
                  className="mx-auto mb-3 text-[#27348b]"
                />

                <p className="text-sm font-medium text-slate-600">
                  Transaction Amount
                </p>

                <h3 className="mt-2 text-3xl font-bold text-[#27348b]">

                  {formatCurrency(
                    viewPayment.amount
                  )}

                </h3>

                <p className="mt-2 text-xs text-slate-500">

                  {viewPayment.paymentMethod}
                  {" · "}
                  {formatDate(viewPayment.paymentDate)}

                </p>

              </div>

              {/* TRANSACTION DETAILS */}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                <DetailItem
                  label="Receipt Number"
                  value={viewPayment.receiptNumber}
                />

                <DetailItem
                  label="Invoice Number"
                  value={viewPayment.invoiceNumber}
                />

                <DetailItem
                  label="Subscription Plan"
                  value={viewPayment.planName}
                />

                <DetailItem
                  label="Payment Method"
                  value={viewPayment.paymentMethod}
                />

                <DetailItem
                  label="Transaction Reference"
                  value={viewPayment.transactionReference}
                />

                <div className="rounded-lg border border-gray-200 p-4">

                  <CalendarDays
                    size={19}
                    className="mb-2 text-[#27348b]"
                  />

                  <p className="text-xs text-slate-500">
                    Payment Date
                  </p>

                  <p className="mt-1 text-sm font-semibold text-slate-800">

                    {formatDate(viewPayment.paymentDate)}

                  </p>

                </div>

                <DetailItem
                  label="Received By"
                  value={viewPayment.receivedBy}
                />

                <DetailItem
                  label="Recorded On"
                  value={formatDate(viewPayment.createdAt)}
                />

              </div>

              {viewPayment.notes && (

                <div className="rounded-lg border border-gray-200 p-4">

                  <h3 className="font-semibold text-slate-800">
                    Additional Notes
                  </h3>

                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                    {viewPayment.notes}
                  </p>

                </div>

              )}

              <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-4">

                <Info
                  size={18}
                  className="shrink-0 text-[#27348b]"
                />

                <p className="text-xs leading-relaxed text-slate-600">

                  Recorded financial transactions should
                  remain auditable. Corrections and refunds
                  must be handled through authorized backend
                  operations rather than deleting payment history.

                </p>

              </div>

            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-gray-200 p-5">

              <button
                type="button"
                disabled
                title="Receipt generation requires backend integration"
                className={secondaryButton}
              >
                <Download size={17} />
                Download Receipt
              </button>

              <button
                type="button"
                onClick={() => setViewPayment(null)}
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