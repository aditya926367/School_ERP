import { useNavigate } from "react-router-dom";
import {
  School,
  Users,
  Building2,
  ClipboardCheck,
  IndianRupee,
  WalletCards,
  CalendarClock,
  Plus,
  ArrowUpRight,
  ChevronRight,
  BarChart3,
  CreditCard,
  RefreshCw,
  ClipboardList,
} from "lucide-react";

// ================= TYPES =================

type SubscriptionStatus = "Active" | "Pending" | "Expired";

type SchoolRecord = {
  id: string;
  name: string;
  code: string;
  students: number;
  plan: string;
  status: SubscriptionStatus;
};

type RenewalRecord = {
  id: string;
  schoolName: string;
  expiryDate: string;
  amount: number;
};

// ================= API CONTRACT =================

type DashboardData = {
  totalSchools: number;
  totalOrganizations: number;
  totalStudents: number;
  activeSubscriptions: number;
  totalSubscriptions: number;
  monthlyRevenue: number;
  pendingPayments: number;
  upcomingRenewals: number;
  expiredSubscriptions: number;
};

type DashboardPayload = {
  summary: DashboardData;
  recentSchools: SchoolRecord[];
  upcomingRenewals: RenewalRecord[];
};

type DashboardProps = {
  data?: DashboardPayload | null;
};

// ================= DASHBOARD =================

export default function SuperAdminDashboard({ data: result }: DashboardProps) {
  const navigate = useNavigate();

  // Supply real server data through props when API integration is ready.
  const dashboardData = result?.summary;
  const recentSchools = result?.recentSchools ?? [];
  const upcomingRenewals = result?.upcomingRenewals ?? [];

  const formatCurrency = (amount?: number) =>
    amount == null ? "—" : new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);

  const totalSubscriptions = dashboardData?.totalSubscriptions;

  // ================= SUMMARY CARDS =================

  const stats = [
    {
      title: "Total Schools",
      value: dashboardData?.totalSchools,
      description: "Registered client schools",
      icon: School,
      color: "text-blue-600",
      background: "bg-blue-50",
    },
    {
      title: "Organizations",
      value: dashboardData?.totalOrganizations,
      description: "Registered organizations",
      icon: Building2,
      color: "text-indigo-600",
      background: "bg-indigo-50",
    },
    {
      title: "Total Students",
      value: dashboardData?.totalStudents,
      description: "Across all client schools",
      icon: Users,
      color: "text-purple-600",
      background: "bg-purple-50",
    },
    {
      title: "Active Subscriptions",
      value: dashboardData?.activeSubscriptions,
      description: "Currently active subscriptions",
      icon: ClipboardCheck,
      color: "text-emerald-600",
      background: "bg-emerald-50",
    },
    {
      title: "Monthly Revenue",
      value: formatCurrency(dashboardData?.monthlyRevenue),
      description: "Current month collection",
      icon: IndianRupee,
      color: "text-green-600",
      background: "bg-green-50",
    },
    {
      title: "Pending Payments",
      value: formatCurrency(dashboardData?.pendingPayments),
      description: "Outstanding subscription dues",
      icon: WalletCards,
      color: "text-orange-600",
      background: "bg-orange-50",
    },
    {
      title: "Upcoming Renewals",
      value: dashboardData?.upcomingRenewals,
      description: "Expiring within 30 days",
      icon: CalendarClock,
      color: "text-amber-600",
      background: "bg-amber-50",
    },
    {
      title: "Expired Subscriptions",
      value: dashboardData?.expiredSubscriptions,
      description: "Subscriptions requiring renewal",
      icon: RefreshCw,
      color: "text-red-600",
      background: "bg-red-50",
    },
  ];

  // ================= QUICK ACTIONS =================

const quickActions = [
  {
    label: "Create School",
    icon: School,
    path: "/super-admin/schools/create",
  },
  {
    label: "Manage Organizations",
    icon: Building2,
    path: "/super-admin/organizations",
  },
  {
    label: "Manage School Admins",
    icon: Users,
    path: "/super-admin/school-admins",
  },
  {
    label: "Create Subscription",
    icon: ClipboardList,
    path: "/super-admin/subscriptions",
  },
  {
    label: "Record Payment",
    icon: CreditCard,
    path: "/super-admin/payments",
  },
  {
    label: "View Reports",
    icon: BarChart3,
    path: "/super-admin/reports",
  },
];
  // ================= STATUS STYLES =================

  const statusStyles: Record<SubscriptionStatus, string> = {
    Active: "bg-green-50 text-green-700",
    Pending: "bg-amber-50 text-amber-700",
    Expired: "bg-red-50 text-red-700",
  };

  return (
    <div className="space-y-6">

      {/* ================= PAGE HEADER ================= */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Super Admin Dashboard
          </h1>

          <p className="mt-1 text-sm text-slate-500 sm:text-base">
            Overview of schools, subscriptions, payments and ERP operations.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => navigate("/super-admin/schools/create")}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#1e296f]"
        >
          <Plus size={19} />
          Create School
        </button>
        </div>

      </div>

      {!result && (
        <p className="rounded-lg border border-gray-200 bg-white p-4 text-sm text-slate-500">
          Dashboard data is not connected yet.
        </p>
      )}

      {/* ================= SUMMARY CARDS ================= */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition hover:shadow-md"
            >

              <div className="flex items-center justify-between gap-3">

                <div className="min-w-0">

                  <p className="text-sm font-medium text-slate-500">
                    {stat.title}
                  </p>

                  <h2 className="mt-2 break-words text-2xl font-bold text-slate-900">
                    {stat.value ?? "—"}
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

      {/* ================= OVERVIEW SECTION ================= */}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">

        {/* SUBSCRIPTION OVERVIEW */}

        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">

          <div className="flex items-center justify-between">

            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Subscription Overview
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Current subscription status
              </p>
            </div>

            <ClipboardCheck
              size={24}
              className="text-[#27348b]"
            />

          </div>

          {/* Total Subscription Circle */}

          <div className="flex justify-center py-6">

            <div className="relative flex h-36 w-36 items-center justify-center rounded-full border-[14px] border-slate-100">

              <div className="text-center">

                <p className="text-3xl font-bold text-slate-900">
                  {totalSubscriptions ?? "—"}
                </p>

                <p className="text-xs text-slate-500">
                  Total Subscriptions
                </p>

              </div>

            </div>

          </div>

          {/* Subscription Status */}

          <div className="space-y-4">

            <div className="flex items-center justify-between">

              <div className="flex items-center gap-2">

                <span className="h-3 w-3 rounded-full bg-emerald-500" />

                <span className="text-sm text-slate-600">
                  Active
                </span>

              </div>

              <span className="font-semibold text-slate-900">
                {dashboardData?.activeSubscriptions ?? "—"}
              </span>

            </div>

            <div className="flex items-center justify-between">

              <div className="flex items-center gap-2">

                <span className="h-3 w-3 rounded-full bg-amber-500" />

                <span className="text-sm text-slate-600">
                  Expiring Soon
                </span>

              </div>

              <span className="font-semibold text-slate-900">
                {dashboardData?.upcomingRenewals ?? "—"}
              </span>

            </div>

            <div className="flex items-center justify-between">

              <div className="flex items-center gap-2">

                <span className="h-3 w-3 rounded-full bg-red-500" />

                <span className="text-sm text-slate-600">
                  Expired
                </span>

              </div>

              <span className="font-semibold text-slate-900">
                {dashboardData?.expiredSubscriptions ?? "—"}
              </span>

            </div>

          </div>

        </section>

        {/* REVENUE OVERVIEW */}

        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">

          <div className="flex items-center justify-between">

            <div>

              <h2 className="text-lg font-bold text-slate-900">
                Revenue Overview
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                ERP subscription collections
              </p>

            </div>

            <IndianRupee
              size={24}
              className="text-[#27348b]"
            />

          </div>

          <div className="mt-6 space-y-4">

            <div className="rounded-lg bg-emerald-50 p-4">

              <p className="text-sm font-medium text-emerald-700">
                Monthly Collection
              </p>

              <p className="mt-2 text-2xl font-bold text-emerald-800">
                {formatCurrency(dashboardData?.monthlyRevenue)}
              </p>

            </div>

            <div className="rounded-lg bg-orange-50 p-4">

              <p className="text-sm font-medium text-orange-700">
                Outstanding Payments
              </p>

              <p className="mt-2 text-2xl font-bold text-orange-800">
                {formatCurrency(dashboardData?.pendingPayments)}
              </p>

            </div>

            <button
              type="button"
              onClick={() => navigate("/super-admin/payments")}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#27348b]/20 px-4 py-3 text-sm font-medium text-[#27348b] transition hover:bg-blue-50"
            >
              View Payment Details
              <ArrowUpRight size={16} />
            </button>

          </div>

        </section>

        {/* QUICK ACTIONS */}

        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">

          <h2 className="text-lg font-bold text-slate-900">
            Quick Actions
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Frequently used operations
          </p>

          <div className="mt-5 space-y-3">

            {quickActions.map((action) => {
              const Icon = action.icon;

              return (
                <button
                  key={action.label}
                  type="button"
                  onClick={() => navigate(action.path)}
                  className="flex w-full items-center gap-3 rounded-lg border border-gray-200 px-4 py-3 text-left transition hover:border-[#27348b]/40 hover:bg-blue-50"
                >

                  <Icon
                    size={19}
                    className="shrink-0 text-blue-600"
                  />

                  <span className="flex-1 text-sm font-medium text-slate-700">
                    {action.label}
                  </span>

                  <ChevronRight
                    size={16}
                    className="text-slate-400"
                  />

                </button>
              );
            })}

          </div>

        </section>

      </div>

      {/* ================= RECENT SCHOOLS ================= */}

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-6">

          <div>

            <h2 className="text-lg font-bold text-slate-900">
              Recently Registered Schools
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Recently onboarded ERP clients
            </p>

          </div>

          <button
            type="button"
            onClick={() => navigate("/super-admin/schools")}
            className="flex items-center gap-1 text-sm font-semibold text-[#27348b] hover:underline"
          >
            View All Schools
            <ArrowUpRight size={16} />
          </button>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full min-w-[750px] text-left text-sm">

            <thead className="bg-slate-50 text-slate-600">

              <tr>
                <th className="px-6 py-4 font-semibold">School Name</th>
                <th className="px-6 py-4 font-semibold">School Code</th>
                <th className="px-6 py-4 font-semibold">Students</th>
                <th className="px-6 py-4 font-semibold">Plan</th>
                <th className="px-6 py-4 font-semibold">Status</th>
                <th className="px-6 py-4 font-semibold">Action</th>
              </tr>

            </thead>

            <tbody className="divide-y divide-gray-100">

              {!result ? (
                <tr><td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">School records unavailable.</td></tr>
              ) : recentSchools.length > 0 ? (
                recentSchools.map((school) => (

                  <tr key={school.id} className="hover:bg-slate-50">

                    <td className="px-6 py-4 font-medium text-slate-900">
                      {school.name}
                    </td>

                    <td className="px-6 py-4 text-slate-600">
                      {school.code}
                    </td>

                    <td className="px-6 py-4 text-slate-600">
                      {school.students}
                    </td>

                    <td className="px-6 py-4 text-slate-600">
                      {school.plan}
                    </td>

                    <td className="px-6 py-4">

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[school.status]}`}
                      >
                        {school.status}
                      </span>

                    </td>

                    <td className="px-6 py-4">

                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/super-admin/schools/${school.id}`)
                        }
                        className="font-medium text-[#27348b] hover:underline"
                      >
                        View Details
                      </button>

                    </td>

                  </tr>

                ))
              ) : (

                <tr>

                  <td colSpan={6} className="px-6 py-12">

                    <div className="flex flex-col items-center justify-center text-center">

                      <div className="mb-3 rounded-full bg-slate-100 p-4">

                        <School size={28} className="text-slate-400" />

                      </div>

                      <p className="font-medium text-slate-700">
                        No schools registered yet
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        Register your first client school to get started.
                      </p>

                      <button
                        type="button"
                        onClick={() =>
                          navigate("/super-admin/schools/create")
                        }
                        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#27348b] px-4 py-2 text-sm font-medium text-white hover:bg-[#1e296f]"
                      >
                        <Plus size={16} />
                        Create School
                      </button>

                    </div>

                  </td>

                </tr>

              )}

            </tbody>

          </table>

        </div>

      </section>

      {/* ================= UPCOMING RENEWALS ================= */}

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-6">

          <div>

            <h2 className="text-lg font-bold text-slate-900">
              Upcoming Subscription Renewals
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Subscriptions expiring within the next 30 days
            </p>

          </div>

          <button
            type="button"
            onClick={() => navigate("/super-admin/renewals")}
            className="flex items-center gap-1 text-sm font-semibold text-[#27348b] hover:underline"
          >
            View All Renewals
            <ArrowUpRight size={16} />
          </button>

        </div>

        {!result ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">Renewal records unavailable.</div>
        ) : upcomingRenewals.length > 0 ? (

          <div className="divide-y divide-gray-100">

            {upcomingRenewals.map((renewal) => (

              <div
                key={renewal.id}
                className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"
              >

                <div className="flex items-center gap-3">

                  <div className="rounded-lg bg-amber-50 p-3">

                    <CalendarClock
                      size={22}
                      className="text-amber-600"
                    />

                  </div>

                  <div>

                    <p className="font-medium text-slate-900">
                      {renewal.schoolName}
                    </p>

                    <p className="text-sm text-slate-500">
                      Expires on {renewal.expiryDate}
                    </p>

                  </div>

                </div>

                <div className="font-semibold text-slate-900">
                  {formatCurrency(renewal.amount)}
                </div>

              </div>

            ))}

          </div>

        ) : (

          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">

            <div className="mb-3 rounded-full bg-slate-100 p-4">

              <CalendarClock
                size={28}
                className="text-slate-400"
              />

            </div>

            <p className="font-medium text-slate-700">
              No upcoming renewals
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Upcoming subscription renewals will appear here.
            </p>

          </div>

        )}

      </section>

    </div>
  );
}