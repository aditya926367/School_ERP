import { useState } from "react";
import { Link } from "react-router-dom";

import {
  BarChart3,
  TrendingUp,
  School,
  Users,
  Building2,
  IndianRupee,
  Wallet,
  ClipboardCheck,
  CalendarDays,
  Download,
  Filter,
  RotateCcw,
  PieChart,
  CreditCard,
  AlertCircle,
  ArrowRight,
  FileSpreadsheet,
  Search,
  ChevronLeft,
  ChevronRight,
  Info,
} from "lucide-react";

// =====================================================
// TYPES
// =====================================================

type ReportTab =
  | "overview"
  | "schools"
  | "revenue"
  | "subscriptions"
  | "outstanding"
  | "plans";

interface SchoolOption {
  id: string;
  name: string;
  code: string;
  logo_url: string | null;
}

interface ReportSummary {
  totalOrganizations: number;
  totalSchools: number;
  activeSchools: number;
  totalStudents: number;
  totalRevenue: number;
  outstandingAmount: number;
  activeSubscriptions: number;
  expiredSubscriptions: number;
}

interface MonthlySchoolGrowth {
  month: string;
  registrations: number;
}

interface MonthlyRevenue {
  month: string;
  revenue: number;
}

interface SubscriptionBreakdown {
  status: string;
  count: number;
}

interface SchoolReport {
  id: string;
  name: string;
  code: string;
  organizationName: string;
  logo_url: string | null;
  studentCount: number;
  teacherCount: number;
  status: string;
  registeredOn: string;
}

interface RevenueReport {
  id: string;
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  schoolLogoUrl: string | null;
  invoiceNumber: string;
  receiptNumber: string;
  paymentDate: string;
  paymentMethod: string;
  amount: number;
}

interface SubscriptionReport {
  id: string;
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  schoolLogoUrl: string | null;
  planName: string;
  billingCycle: string;
  startDate: string;
  expiryDate: string;
  amount: number;
  status: string;
}

interface OutstandingReport {
  id: string;
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  schoolLogoUrl: string | null;
  invoiceNumber: string;
  invoiceAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  dueDate: string;
  status: string;
}

interface PlanPerformance {
  id: string;
  planName: string;
  pricingModel: string;
  billingCycle: string;
  assignedSchools: number;
  activeSubscriptions: number;
  totalRevenue: number;
}

interface ReportData {
  summary: ReportSummary;
  schoolGrowth: MonthlySchoolGrowth[];
  monthlyRevenue: MonthlyRevenue[];
  subscriptionBreakdown: SubscriptionBreakdown[];
  schools: SchoolReport[];
  revenue: RevenueReport[];
  subscriptions: SubscriptionReport[];
  outstanding: OutstandingReport[];
  plans: PlanPerformance[];
}

interface ReportFilters {
  fromDate: string;
  toDate: string;
  schoolId: string;
}

interface TableRow {
  id: string;
  cells: React.ReactNode[];
  csvValues: (string | number | null)[];
  searchText: string;
}

// =====================================================
// CONFIGURATION
// =====================================================

const PAGE_SIZE = 10;

const DEFAULT_SCHOOL_LOGO =
  `${import.meta.env.BASE_URL}default-school-logo.svg`;

const initialFilters: ReportFilters = {
  fromDate: "",
  toDate: "",
  schoolId: "",
};

const reportTabs: {
  id: ReportTab;
  label: string;
}[] = [
  { id: "overview", label: "Overview" },
  { id: "schools", label: "School Reports" },
  { id: "revenue", label: "Revenue Reports" },
  { id: "subscriptions", label: "Subscriptions" },
  { id: "outstanding", label: "Outstanding Payments" },
  { id: "plans", label: "Plan Performance" },
];

// =====================================================
// STYLES
// =====================================================

const cardClass =
  "rounded-xl border border-gray-200 bg-white p-5 shadow-sm";

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#27348b] focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100";

const labelClass =
  "mb-1.5 block text-sm font-medium text-slate-700";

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

function formatNumber(value?: number | null) {
  if (
    value === undefined ||
    value === null ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  return value.toLocaleString("en-IN");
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

// =====================================================
// STATUS BADGE
// =====================================================

function StatusBadge({
  status,
}: {
  status: string;
}) {
  const colors: Record<string, string> = {
    Active: "bg-emerald-50 text-emerald-700",
    Completed: "bg-emerald-50 text-emerald-700",
    Paid: "bg-emerald-50 text-emerald-700",
    Pending: "bg-amber-50 text-amber-700",
    "Partially Paid": "bg-blue-50 text-blue-700",
    Expired: "bg-red-50 text-red-700",
    Overdue: "bg-red-50 text-red-700",
    Unpaid: "bg-red-50 text-red-700",
    Suspended: "bg-orange-50 text-orange-700",
    Inactive: "bg-slate-100 text-slate-600",
    Cancelled: "bg-slate-100 text-slate-600",
  };

  return (
    <span
      className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${
        colors[status] ||
        "bg-slate-100 text-slate-600"
      }`}
    >
      {status || "—"}
    </span>
  );
}

// =====================================================
// SCHOOL CELL
// =====================================================

function SchoolCell({
  id,
  name,
  code,
  logo,
}: {
  id: string;
  name: string;
  code: string;
  logo: string | null;
}) {
  return (
    <div className="flex min-w-[190px] items-center gap-3">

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

      <div>

        <Link
          to={`/super-admin/schools/${encodeURIComponent(id)}`}
          className="font-semibold text-slate-900 hover:text-[#27348b] hover:underline"
        >
          {name}
        </Link>

        <p className="mt-1 text-xs text-slate-500">
          {code}
        </p>

      </div>

    </div>
  );
}

// =====================================================
// EMPTY REPORT COMPONENT
// =====================================================

function EmptyReport({
  message,
}: {
  message: string;
}) {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center px-5 py-10 text-center">

      <div className="mb-4 rounded-full bg-slate-100 p-5">

        <BarChart3
          size={32}
          className="text-slate-400"
        />

      </div>

      <h3 className="font-semibold text-slate-700">
        {message}
      </h3>

      <p className="mt-2 max-w-sm text-sm text-slate-500">
        Report information will be displayed when
        the required data is available.
      </p>

    </div>
  );
}

// =====================================================
// DYNAMIC BAR CHART
// No external chart library required.
// =====================================================

function ReportBarChart({
  data,
  currency = false,
  color = "bg-[#27348b]",
}: {
  data: {
    label: string;
    value: number;
  }[] | null;
  currency?: boolean;
  color?: string;
}) {
  if (data === null) {
    return (
      <EmptyReport message="Chart data unavailable" />
    );
  }

  if (data.length === 0) {
    return (
      <EmptyReport message="No chart records found" />
    );
  }

  const validData = data.filter(
    (item) => Number.isFinite(item.value)
  );

  if (validData.length === 0) {
    return (
      <EmptyReport message="No valid chart values" />
    );
  }

  const maximum = Math.max(
    1,
    ...validData.map(
      (item) => Math.abs(item.value)
    )
  );

  return (
    <div className="overflow-x-auto">

      <div className="flex min-w-[320px] items-end gap-4 px-2 pb-4 pt-8">

        {validData.map((item, index) => {

          const height =
            (Math.abs(item.value) / maximum) * 180;

          return (

            <div
              key={`${item.label}-${index}`}
              className="flex min-w-[60px] flex-1 flex-col items-center"
            >

              <div className="mb-2 whitespace-nowrap text-[10px] font-semibold text-slate-600">

                {currency
                  ? formatCurrency(item.value)
                  : formatNumber(item.value)}

              </div>

              <div className="flex h-[180px] w-full items-end justify-center">

                <div
                  title={`${item.label}: ${
                    currency
                      ? formatCurrency(item.value)
                      : formatNumber(item.value)
                  }`}
                  className={`w-full max-w-12 rounded-t-md transition-all ${
                    item.value < 0
                      ? "bg-red-500"
                      : color
                  }`}
                  style={{
                    height: `${height}px`,
                  }}
                />

              </div>

              <div className="mt-3 text-center text-xs text-slate-500">
                {item.label}
              </div>

            </div>

          );

        })}

      </div>

    </div>
  );
}

// =====================================================
// SUBSCRIPTION BREAKDOWN COMPONENT
// =====================================================

function SubscriptionStatusChart({
  data,
}: {
  data: SubscriptionBreakdown[] | null;
}) {
  if (data === null) {
    return (
      <EmptyReport message="Subscription data unavailable" />
    );
  }

  if (data.length === 0) {
    return (
      <EmptyReport message="No subscription records found" />
    );
  }

  const validData = data.filter(
    (item) =>
      Number.isFinite(item.count) &&
      item.count >= 0
  );

  const total = validData.reduce(
    (sum, item) => sum + item.count,
    0
  );

  const colors: Record<string, string> = {
    Active: "bg-emerald-500",
    Pending: "bg-amber-500",
    Expired: "bg-red-500",
    Suspended: "bg-orange-500",
    Cancelled: "bg-slate-400",
  };

  return (
    <div className="space-y-5">

      <div className="rounded-lg bg-slate-50 p-4">

        <p className="text-sm text-slate-500">
          Total Subscriptions
        </p>

        <h3 className="mt-2 text-3xl font-bold text-[#27348b]">
          {formatNumber(total)}
        </h3>

      </div>

      {validData.map((item) => {

        const percentage =
          total > 0
            ? (item.count / total) * 100
            : 0;

        return (

          <div key={item.status}>

            <div className="mb-2 flex items-center justify-between gap-3">

              <div className="flex items-center gap-2">

                <span
                  className={`h-3 w-3 rounded-full ${
                    colors[item.status] ||
                    "bg-blue-500"
                  }`}
                />

                <span className="text-sm font-medium text-slate-700">
                  {item.status}
                </span>

              </div>

              <span className="text-sm font-semibold text-slate-800">

                {formatNumber(item.count)}

                <span className="ml-2 text-xs font-normal text-slate-500">
                  ({percentage.toFixed(1)}%)
                </span>

              </span>

            </div>

            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">

              <div
                className={`h-full rounded-full transition-all ${
                  colors[item.status] ||
                  "bg-blue-500"
                }`}
                style={{
                  width: `${percentage}%`,
                }}
              />

            </div>

          </div>

        );
      })}

    </div>
  );
}

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function Reports() {

  // ===================================================
  // SERVER DATA STATES
  // ===================================================

  // Future backend integration will populate these states.
  // null means report data is unavailable.
  // No hardcoded business information is used.

  const [reportData] =
    useState<ReportData | null>(null);

  const [schools] =
    useState<SchoolOption[] | null>(null);

  const summary = reportData?.summary;

  // ===================================================
  // UI STATES
  // ===================================================

  const [activeTab, setActiveTab] =
    useState<ReportTab>("overview");

  const [filters, setFilters] =
    useState<ReportFilters>(initialFilters);

  const [filterError, setFilterError] =
    useState("");

  const [filterMessage, setFilterMessage] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [currentPage, setCurrentPage] =
    useState(1);

  // ===================================================
  // SUMMARY CARDS
  // ===================================================

  const stats = [
    {
      title: "Total Organizations",
      value: formatNumber(
        summary?.totalOrganizations
      ),
      icon: Building2,
      color: "text-blue-600",
      background: "bg-blue-50",
      description: "Registered client organizations",
    },
    {
      title: "Total Schools",
      value: formatNumber(summary?.totalSchools),
      icon: School,
      color: "text-indigo-600",
      background: "bg-indigo-50",
      description: "Registered ERP schools",
    },
    {
      title: "Active Schools",
      value: formatNumber(summary?.activeSchools),
      icon: School,
      color: "text-emerald-600",
      background: "bg-emerald-50",
      description: "Currently active schools",
    },
    {
      title: "Total Students",
      value: formatNumber(summary?.totalStudents),
      icon: Users,
      color: "text-purple-600",
      background: "bg-purple-50",
      description: "Students across registered schools",
    },
    {
      title: "Total Revenue",
      value: formatCurrency(summary?.totalRevenue),
      icon: IndianRupee,
      color: "text-emerald-600",
      background: "bg-emerald-50",
      description: "Net ERP payment collections",
    },
    {
      title: "Outstanding Amount",
      value: formatCurrency(
        summary?.outstandingAmount
      ),
      icon: Wallet,
      color: "text-amber-600",
      background: "bg-amber-50",
      description: "Unpaid ERP invoices",
    },
    {
      title: "Active Subscriptions",
      value: formatNumber(
        summary?.activeSubscriptions
      ),
      icon: ClipboardCheck,
      color: "text-blue-600",
      background: "bg-blue-50",
      description: "Active school subscriptions",
    },
    {
      title: "Expired Subscriptions",
      value: formatNumber(
        summary?.expiredSubscriptions
      ),
      icon: AlertCircle,
      color: "text-red-600",
      background: "bg-red-50",
      description: "Subscriptions requiring renewal",
    },
  ];

  // ===================================================
  // FILTER HANDLERS
  // ===================================================

  function updateFilter(
    field: keyof ReportFilters,
    value: string
  ) {
    setFilters((previous) => ({
      ...previous,
      [field]: value,
    }));

    setFilterError("");
    setFilterMessage("");
  }

  function applyFilters() {
    setFilterError("");
    setFilterMessage("");

    if (
      filters.fromDate &&
      filters.toDate &&
      filters.fromDate > filters.toDate
    ) {
      setFilterError(
        "From date cannot be after the to date."
      );
      return;
    }

    if (
      filters.fromDate > getToday() ||
      filters.toDate > getToday()
    ) {
      setFilterError(
        "Report dates cannot be in the future."
      );
      return;
    }

    setCurrentPage(1);

    // Future integration:
    // Fetch report data from backend using these filters.

    setFilterMessage(
      "Filters are ready. Generating filtered reports requires backend integration."
    );
  }

  function resetFilters() {
    setFilters({ ...initialFilters });
    setSearch("");
    setFilterError("");
    setFilterMessage("");
    setCurrentPage(1);
  }

  function changeTab(tab: ReportTab) {
    setActiveTab(tab);
    setSearch("");
    setCurrentPage(1);
  }

  // ===================================================
  // DYNAMIC CHART DATA
  // ===================================================

  const schoolGrowthData = reportData
    ? reportData.schoolGrowth.map((item) => ({
        label: item.month,
        value: item.registrations,
      }))
    : null;

  const revenueChartData = reportData
    ? reportData.monthlyRevenue.map((item) => ({
        label: item.month,
        value: item.revenue,
      }))
    : null;

  const subscriptionChartData =
    reportData?.subscriptionBreakdown ?? null;

  // ===================================================
  // REPORT TABLE CONFIGURATION
  // ===================================================

  let headers: string[] = [];

  let tableRows: TableRow[] = [];

  let reportTitle = "";

  let reportDescription = "";

  // ===================================================
  // SCHOOL REPORT
  // ===================================================

  if (activeTab === "schools") {

    reportTitle = "School Registration Report";

    reportDescription =
      "School-wise registration and enrollment information.";

    headers = [
      "School",
      "Organization",
      "Students",
      "Teachers",
      "Registered On",
      "Status",
    ];

    tableRows = (reportData?.schools ?? []).map(
      (school) => ({

        id: school.id,

        cells: [
          <SchoolCell
            id={school.id}
            name={school.name}
            code={school.code}
            logo={school.logo_url}
          />,

          school.organizationName,

          formatNumber(school.studentCount),

          formatNumber(school.teacherCount),

          formatDate(school.registeredOn),

          <StatusBadge status={school.status} />,
        ],

        csvValues: [
          school.name,
          school.organizationName,
          school.studentCount,
          school.teacherCount,
          school.registeredOn,
          school.status,
        ],

        searchText: [
          school.name,
          school.code,
          school.organizationName,
          school.status,
        ].join(" "),
      })
    );
  }

  // ===================================================
  // REVENUE REPORT
  // ===================================================

  if (activeTab === "revenue") {

    reportTitle = "ERP Revenue Report";

    reportDescription =
      "School ERP subscription payment collections.";

    headers = [
      "School",
      "Invoice Number",
      "Receipt Number",
      "Payment Date",
      "Payment Method",
      "Amount",
    ];

    tableRows = (reportData?.revenue ?? []).map(
      (payment) => ({

        id: payment.id,

        cells: [
          <SchoolCell
            id={payment.schoolId}
            name={payment.schoolName}
            code={payment.schoolCode}
            logo={payment.schoolLogoUrl}
          />,

          payment.invoiceNumber,

          payment.receiptNumber,

          formatDate(payment.paymentDate),

          payment.paymentMethod,

          <span className="font-bold text-emerald-700">
            {formatCurrency(payment.amount)}
          </span>,
        ],

        csvValues: [
          payment.schoolName,
          payment.invoiceNumber,
          payment.receiptNumber,
          payment.paymentDate,
          payment.paymentMethod,
          payment.amount,
        ],

        searchText: [
          payment.schoolName,
          payment.schoolCode,
          payment.invoiceNumber,
          payment.receiptNumber,
          payment.paymentMethod,
        ].join(" "),
      })
    );
  }

  // ===================================================
  // SUBSCRIPTION REPORT
  // ===================================================

  if (activeTab === "subscriptions") {

    reportTitle = "Subscription Performance Report";

    reportDescription =
      "School subscriptions, assigned plans and validity.";

    headers = [
      "School",
      "Subscription Plan",
      "Billing Cycle",
      "Start Date",
      "Expiry Date",
      "Amount",
      "Status",
    ];

    tableRows = (
      reportData?.subscriptions ?? []
    ).map((subscription) => ({

      id: subscription.id,

      cells: [
        <SchoolCell
          id={subscription.schoolId}
          name={subscription.schoolName}
          code={subscription.schoolCode}
          logo={subscription.schoolLogoUrl}
        />,

        subscription.planName,

        subscription.billingCycle,

        formatDate(subscription.startDate),

        formatDate(subscription.expiryDate),

        formatCurrency(subscription.amount),

        <StatusBadge
          status={subscription.status}
        />,
      ],

      csvValues: [
        subscription.schoolName,
        subscription.planName,
        subscription.billingCycle,
        subscription.startDate,
        subscription.expiryDate,
        subscription.amount,
        subscription.status,
      ],

      searchText: [
        subscription.schoolName,
        subscription.schoolCode,
        subscription.planName,
        subscription.status,
      ].join(" "),
    }));
  }

  // ===================================================
  // OUTSTANDING PAYMENTS REPORT
  // ===================================================

  if (activeTab === "outstanding") {

    reportTitle = "Outstanding Payment Report";

    reportDescription =
      "School-wise pending ERP subscription invoice amounts.";

    headers = [
      "School",
      "Invoice Number",
      "Invoice Amount",
      "Paid Amount",
      "Outstanding",
      "Due Date",
      "Status",
    ];

    tableRows = (
      reportData?.outstanding ?? []
    ).map((invoice) => ({

      id: invoice.id,

      cells: [
        <SchoolCell
          id={invoice.schoolId}
          name={invoice.schoolName}
          code={invoice.schoolCode}
          logo={invoice.schoolLogoUrl}
        />,

        invoice.invoiceNumber,

        formatCurrency(invoice.invoiceAmount),

        <span className="font-semibold text-emerald-700">
          {formatCurrency(invoice.paidAmount)}
        </span>,

        <span className="font-bold text-red-600">
          {formatCurrency(
            invoice.outstandingAmount
          )}
        </span>,

        formatDate(invoice.dueDate),

        <StatusBadge status={invoice.status} />,
      ],

      csvValues: [
        invoice.schoolName,
        invoice.invoiceNumber,
        invoice.invoiceAmount,
        invoice.paidAmount,
        invoice.outstandingAmount,
        invoice.dueDate,
        invoice.status,
      ],

      searchText: [
        invoice.schoolName,
        invoice.schoolCode,
        invoice.invoiceNumber,
        invoice.status,
      ].join(" "),
    }));
  }

  // ===================================================
  // PLAN PERFORMANCE REPORT
  // ===================================================

  if (activeTab === "plans") {

    reportTitle = "Subscription Plan Performance";

    reportDescription =
      "Plan-wise school assignments and revenue performance.";

    headers = [
      "Plan Name",
      "Pricing Model",
      "Billing Cycle",
      "Assigned Schools",
      "Active Subscriptions",
      "Total Revenue",
    ];

    tableRows = (reportData?.plans ?? []).map(
      (plan) => ({

        id: plan.id,

        cells: [
          <span className="font-semibold text-slate-800">
            {plan.planName}
          </span>,

          plan.pricingModel,

          plan.billingCycle,

          formatNumber(plan.assignedSchools),

          formatNumber(
            plan.activeSubscriptions
          ),

          <span className="font-bold text-emerald-700">
            {formatCurrency(plan.totalRevenue)}
          </span>,
        ],

        csvValues: [
          plan.planName,
          plan.pricingModel,
          plan.billingCycle,
          plan.assignedSchools,
          plan.activeSubscriptions,
          plan.totalRevenue,
        ],

        searchText: [
          plan.planName,
          plan.pricingModel,
          plan.billingCycle,
        ].join(" "),
      })
    );
  }

  // ===================================================
  // SEARCH AND PAGINATION
  // ===================================================

  const filteredRows = tableRows.filter(
    (row) =>
      row.searchText
        .toLowerCase()
        .includes(search.trim().toLowerCase())
  );

  const totalPages = Math.max(
    1,
    Math.ceil(filteredRows.length / PAGE_SIZE)
  );

  const safePage = Math.min(
    currentPage,
    totalPages
  );

  const startIndex =
    (safePage - 1) * PAGE_SIZE;

  const visibleRows = filteredRows.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  // ===================================================
  // CSV EXPORT
  // ===================================================

  function exportReport() {

    if (!reportData) return;

    let exportHeaders = headers;

    let exportRows = filteredRows.map(
      (row) => row.csvValues
    );

    if (activeTab === "overview") {

      exportHeaders = [
        "Metric",
        "Value",
      ];

      exportRows = [
        [
          "Total Organizations",
          reportData.summary.totalOrganizations,
        ],
        [
          "Total Schools",
          reportData.summary.totalSchools,
        ],
        [
          "Active Schools",
          reportData.summary.activeSchools,
        ],
        [
          "Total Students",
          reportData.summary.totalStudents,
        ],
        [
          "Total Revenue",
          reportData.summary.totalRevenue,
        ],
        [
          "Outstanding Amount",
          reportData.summary.outstandingAmount,
        ],
        [
          "Active Subscriptions",
          reportData.summary.activeSubscriptions,
        ],
        [
          "Expired Subscriptions",
          reportData.summary.expiredSubscriptions,
        ],
      ];
    }

    if (exportRows.length === 0) return;

    function escapeCsv(
      value: string | number | null
    ) {
      let text = String(value ?? "");

      // Prevent spreadsheet formula injection.

      if (
        typeof value === "string" &&
        /^\s*[=+\-@]|^[\t\r\n]/.test(text)
      ) {
        text = `'${text}`;
      }

      return `"${text.replace(/"/g, '""')}"`;
    }

    const rows = [
      exportHeaders.map(escapeCsv).join(","),

      ...exportRows.map((row) =>
        row.map(escapeCsv).join(",")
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

    anchor.download =
      `erp-${activeTab}-report-${getToday()}.csv`;

    document.body.appendChild(anchor);

    anchor.click();

    anchor.remove();

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  // ===================================================
  // MAIN PAGE UI
  // ===================================================

  return (
    <div className="space-y-6">

      {/* ================= PAGE HEADER ================= */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div>

          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Reports & Analytics
          </h1>

          <p className="mt-1 text-sm text-slate-500 sm:text-base">
            Monitor ERP business performance,
            school growth and subscription revenue.
          </p>

        </div>

        <button
          type="button"
          onClick={exportReport}
          disabled={
            reportData === null ||
            (
              activeTab !== "overview" &&
              filteredRows.length === 0
            )
          }
          className={primaryButton}
        >

          <Download size={18} />

          Export Report

        </button>

      </div>

      {/* ================= REPORT FILTERS ================= */}

      <section className={cardClass}>

        <div className="mb-5 flex items-center gap-3">

          <div className="rounded-lg bg-blue-50 p-3 text-[#27348b]">

            <Filter size={21} />

          </div>

          <div>

            <h2 className="font-bold text-slate-900">
              Report Filters
            </h2>

            <p className="text-sm text-slate-500">
              Configure the reporting period and school.
            </p>

          </div>

        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

          {/* FROM DATE */}

          <div>

            <label
              htmlFor="report-from-date"
              className={labelClass}
            >
              From Date
            </label>

            <input
              id="report-from-date"
              type="date"
              value={filters.fromDate}
              max={filters.toDate || getToday()}
              className={inputClass}
              onChange={(event) =>
                updateFilter(
                  "fromDate",
                  event.target.value
                )
              }
            />

          </div>

          {/* TO DATE */}

          <div>

            <label
              htmlFor="report-to-date"
              className={labelClass}
            >
              To Date
            </label>

            <input
              id="report-to-date"
              type="date"
              value={filters.toDate}
              min={filters.fromDate || undefined}
              max={getToday()}
              className={inputClass}
              onChange={(event) =>
                updateFilter(
                  "toDate",
                  event.target.value
                )
              }
            />

          </div>

          {/* SCHOOL FILTER */}

          <div>

            <label
              htmlFor="report-school"
              className={labelClass}
            >
              School
            </label>

            <select
              id="report-school"
              value={filters.schoolId}
              disabled={schools === null}
              className={inputClass}
              onChange={(event) =>
                updateFilter(
                  "schoolId",
                  event.target.value
                )
              }
            >

              <option value="">

                {schools === null
                  ? "School data unavailable"
                  : "All Schools"}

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

          </div>

          {/* FILTER ACTIONS */}

          <div className="flex flex-wrap items-end gap-2">

            <button
              type="button"
              onClick={applyFilters}
              className={`${primaryButton} flex-1`}
            >
              <Filter size={16} />
              Apply
            </button>

            <button
              type="button"
              onClick={resetFilters}
              title="Reset filters"
              aria-label="Reset report filters"
              className={secondaryButton}
            >
              <RotateCcw size={17} />
            </button>

          </div>

        </div>

        {filterError && (

          <div
            role="alert"
            className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {filterError}
          </div>

        )}

        {filterMessage && (

          <div
            role="status"
            className="mt-4 flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-700"
          >

            <Info size={18} className="shrink-0" />

            {filterMessage}

          </div>

        )}

      </section>

      {/* ================= REPORT TABS ================= */}

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white px-4 shadow-sm">

        <div className="flex min-w-max gap-5">

          {reportTabs.map((tab) => (

            <button
              key={tab.id}
              type="button"
              onClick={() => changeTab(tab.id)}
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
      {/* BUSINESS OVERVIEW TAB */}
      {/* ================================================= */}

      {activeTab === "overview" && (

        <div className="space-y-6">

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

          {/* ================= CHARTS ================= */}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">

            {/* SCHOOL GROWTH CHART */}

            <section className={cardClass}>

              <div className="mb-5 flex items-center gap-3">

                <div className="rounded-lg bg-blue-50 p-3 text-[#27348b]">
                  <TrendingUp size={23} />
                </div>

                <div>

                  <h2 className="font-bold text-slate-900">
                    School Growth
                  </h2>

                  <p className="text-sm text-slate-500">
                    Monthly school registrations.
                  </p>

                </div>

              </div>

              <ReportBarChart
                data={schoolGrowthData}
              />

            </section>

            {/* REVENUE CHART */}

            <section className={cardClass}>

              <div className="mb-5 flex items-center gap-3">

                <div className="rounded-lg bg-emerald-50 p-3 text-emerald-600">
                  <IndianRupee size={23} />
                </div>

                <div>

                  <h2 className="font-bold text-slate-900">
                    Monthly Revenue
                  </h2>

                  <p className="text-sm text-slate-500">
                    ERP subscription payment collections.
                  </p>

                </div>

              </div>

              <ReportBarChart
                data={revenueChartData}
                currency
                color="bg-emerald-500"
              />

            </section>

          </div>

          {/* ================= SUBSCRIPTION BREAKDOWN ================= */}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">

            <section className={cardClass}>

              <div className="mb-6 flex items-center gap-3">

                <div className="rounded-lg bg-indigo-50 p-3 text-indigo-600">
                  <PieChart size={23} />
                </div>

                <div>

                  <h2 className="font-bold text-slate-900">
                    Subscription Breakdown
                  </h2>

                  <p className="text-sm text-slate-500">
                    Distribution by subscription status.
                  </p>

                </div>

              </div>

              <SubscriptionStatusChart
                data={subscriptionChartData}
              />

            </section>

            {/* ================= FINANCIAL OVERVIEW ================= */}

            <section className={cardClass}>

              <div className="mb-6 flex items-center gap-3">

                <div className="rounded-lg bg-emerald-50 p-3 text-emerald-600">
                  <Wallet size={23} />
                </div>

                <div>

                  <h2 className="font-bold text-slate-900">
                    Financial Overview
                  </h2>

                  <p className="text-sm text-slate-500">
                    ERP collections and pending payments.
                  </p>

                </div>

              </div>

              <div className="space-y-4">

                <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-5">

                  <p className="text-sm font-medium text-emerald-700">
                    Net Revenue Received
                  </p>

                  <h3 className="mt-2 text-2xl font-bold text-emerald-800">
                    {formatCurrency(
                      summary?.totalRevenue
                    )}
                  </h3>

                </div>

                <div className="rounded-xl border border-amber-100 bg-amber-50 p-5">

                  <p className="text-sm font-medium text-amber-700">
                    Outstanding Payments
                  </p>

                  <h3 className="mt-2 text-2xl font-bold text-amber-800">
                    {formatCurrency(
                      summary?.outstandingAmount
                    )}
                  </h3>

                </div>

                <Link
                  to="/super-admin/payments"
                  className={`${secondaryButton} w-full`}
                >
                  <CreditCard size={17} />
                  View Payment History
                  <ArrowRight size={16} />
                </Link>

              </div>

            </section>

          </div>

          {/* ================= QUICK REPORTS ================= */}

          <section>

            <h2 className="mb-4 text-lg font-bold text-slate-900">
              Detailed Reports
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">

              {[
                {
                  title: "School Reports",
                  description:
                    "Registration and enrollment statistics",
                  icon: School,
                  tab: "schools" as ReportTab,
                  color: "bg-blue-50 text-blue-600",
                },
                {
                  title: "Revenue Reports",
                  description:
                    "ERP payment collections",
                  icon: IndianRupee,
                  tab: "revenue" as ReportTab,
                  color: "bg-emerald-50 text-emerald-600",
                },
                {
                  title: "Subscription Reports",
                  description:
                    "Subscription validity and status",
                  icon: ClipboardCheck,
                  tab: "subscriptions" as ReportTab,
                  color: "bg-indigo-50 text-indigo-600",
                },
                {
                  title: "Outstanding Payments",
                  description:
                    "Pending school invoice balances",
                  icon: Wallet,
                  tab: "outstanding" as ReportTab,
                  color: "bg-amber-50 text-amber-600",
                },
                {
                  title: "Plan Performance",
                  description:
                    "Plan-wise schools and revenue",
                  icon: BarChart3,
                  tab: "plans" as ReportTab,
                  color: "bg-purple-50 text-purple-600",
                },
              ].map((item) => {

                const Icon = item.icon;

                return (

                  <button
                    key={item.tab}
                    type="button"
                    onClick={() =>
                      changeTab(item.tab)
                    }
                    className={`${cardClass} flex items-center gap-4 text-left transition hover:border-[#27348b] hover:shadow-md`}
                  >

                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${item.color}`}
                    >
                      <Icon size={24} />
                    </div>

                    <div className="min-w-0 flex-1">

                      <h3 className="font-semibold text-slate-800">
                        {item.title}
                      </h3>

                      <p className="mt-1 text-xs text-slate-500">
                        {item.description}
                      </p>

                    </div>

                    <ArrowRight
                      size={18}
                      className="shrink-0 text-slate-400"
                    />

                  </button>

                );

              })}

            </div>

          </section>

        </div>

      )}

      {/* ================================================= */}
      {/* SCHOOL REPORT TAB */}
      {/* ================================================= */}

      {activeTab === "schools" && (

        <section className={cardClass}>

          <div className="mb-5 flex items-center justify-between gap-3">

            <div>

              <h2 className="font-bold text-slate-900">
                School Registration Growth
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Monthly school registration activity.
              </p>

            </div>

            <School
              size={25}
              className="text-[#27348b]"
            />

          </div>

          <ReportBarChart
            data={schoolGrowthData}
          />

        </section>

      )}

      {/* ================================================= */}
      {/* REVENUE REPORT TAB */}
      {/* ================================================= */}

      {activeTab === "revenue" && (

        <section className={cardClass}>

          <div className="mb-5 flex items-center justify-between gap-3">

            <div>

              <h2 className="font-bold text-slate-900">
                Monthly ERP Revenue
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Subscription payment collections by month.
              </p>

            </div>

            <TrendingUp
              size={25}
              className="text-emerald-600"
            />

          </div>

          <ReportBarChart
            data={revenueChartData}
            currency
            color="bg-emerald-500"
          />

        </section>

      )}

      {/* ================================================= */}
      {/* SUBSCRIPTION REPORT TAB */}
      {/* ================================================= */}

      {activeTab === "subscriptions" && (

        <section className={cardClass}>

          <div className="mb-5 flex items-center justify-between gap-3">

            <div>

              <h2 className="font-bold text-slate-900">
                Subscription Status Overview
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Distribution of ERP subscriptions.
              </p>

            </div>

            <PieChart
              size={25}
              className="text-[#27348b]"
            />

          </div>

          <SubscriptionStatusChart
            data={subscriptionChartData}
          />

        </section>

      )}

      {/* ================================================= */}
      {/* OUTSTANDING REPORT TAB */}
      {/* ================================================= */}

      {activeTab === "outstanding" && (

        <section className="rounded-xl border border-amber-100 bg-amber-50 p-5">

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

            <div className="flex items-center gap-4">

              <div className="rounded-xl bg-white p-4 text-amber-600">

                <Wallet size={28} />

              </div>

              <div>

                <p className="text-sm font-medium text-amber-700">
                  Total Outstanding Amount
                </p>

                <h2 className="mt-2 text-3xl font-bold text-amber-800">
                  {formatCurrency(
                    summary?.outstandingAmount
                  )}
                </h2>

              </div>

            </div>

            <Link
              to="/super-admin/payments"
              className={secondaryButton}
            >
              <CreditCard size={17} />
              Manage Payments
            </Link>

          </div>

        </section>

      )}

      {/* ================================================= */}
      {/* PLAN PERFORMANCE TAB */}
      {/* ================================================= */}

      {activeTab === "plans" && (

        <section className={cardClass}>

          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

            <div>

              <h2 className="font-bold text-slate-900">
                Revenue by Subscription Plan
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Compare revenue generated by each ERP plan.
              </p>

            </div>

            <Link
              to="/super-admin/subscription-plans"
              className={secondaryButton}
            >
              Manage Plans
              <ArrowRight size={16} />
            </Link>

          </div>

          <ReportBarChart
            data={
              reportData
                ? reportData.plans.map((plan) => ({
                    label: plan.planName,
                    value: plan.totalRevenue,
                  }))
                : null
            }
            currency
            color="bg-indigo-500"
          />

        </section>

      )}

      {/* ================================================= */}
      {/* DETAILED REPORT TABLE */}
      {/* ================================================= */}

      {activeTab !== "overview" && (

        <section className="rounded-xl border border-gray-200 bg-white shadow-sm">

          {/* TABLE HEADER */}

          <div className="border-b border-gray-100 p-5 sm:p-6">

            <div className="flex flex-wrap items-center justify-between gap-3">

              <div>

                <h2 className="text-lg font-bold text-slate-900">
                  {reportTitle}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {reportDescription}
                </p>

              </div>

              <button
                type="button"
                onClick={exportReport}
                disabled={
                  reportData === null ||
                  filteredRows.length === 0
                }
                className={secondaryButton}
              >
                <FileSpreadsheet size={17} />
                Export CSV
              </button>

            </div>

            {/* SEARCH */}

            <div className="relative mt-5 max-w-lg">

              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={search}
                aria-label="Search report records"
                placeholder="Search report records..."
                className={`${inputClass} pl-10`}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCurrentPage(1);
                }}
              />

            </div>

          </div>

          {/* REPORT TABLE */}

          <div className="overflow-x-auto">

            <table className="w-full min-w-[1000px] text-left text-sm">

              <thead className="bg-slate-50 text-slate-600">

                <tr>

                  {headers.map((heading) => (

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

                {visibleRows.length > 0 ? (

                  visibleRows.map((row) => (

                    <tr
                      key={row.id}
                      className="transition hover:bg-slate-50"
                    >

                      {row.cells.map((cell, index) => (

                        <td
                          key={`${row.id}-${index}`}
                          className="whitespace-nowrap px-5 py-4 text-slate-700"
                        >
                          {cell}
                        </td>

                      ))}

                    </tr>

                  ))

                ) : (

                  <tr>

                    <td colSpan={headers.length}>

                      <EmptyReport
                        message={
                          reportData === null
                            ? "Report data unavailable"
                            : "No matching records found"
                        }
                      />

                    </td>

                  </tr>

                )}

              </tbody>

            </table>

          </div>

          {/* ================= PAGINATION ================= */}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 px-5 py-4">

            <p className="text-sm text-slate-500">

              {reportData === null
                ? "Records unavailable"
                : `Showing ${
                    filteredRows.length
                      ? startIndex + 1
                      : 0
                  } to ${Math.min(
                    startIndex + PAGE_SIZE,
                    filteredRows.length
                  )} of ${filteredRows.length} records`}

            </p>

            <div className="flex items-center gap-2">

              <button
                type="button"
                disabled={
                  reportData === null ||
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

                {reportData === null
                  ? "—"
                  : `${safePage} / ${totalPages}`}

              </span>

              <button
                type="button"
                disabled={
                  reportData === null ||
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

      )}

      {/* ================= REPORT INFORMATION ================= */}

      <div className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4">

        <CalendarDays
          size={20}
          className="mt-0.5 shrink-0 text-[#27348b]"
        />

        <div>

          <p className="text-sm font-semibold text-slate-700">
            Reporting Information
          </p>

          <p className="mt-1 text-xs leading-relaxed text-slate-500">

            All reports are intended to use actual ERP
            database records. Financial reports represent
            company subscription revenue, not student fees.
            Date-range filtering and final financial
            aggregation require backend integration.

          </p>

        </div>

      </div>

    </div>
  );
}