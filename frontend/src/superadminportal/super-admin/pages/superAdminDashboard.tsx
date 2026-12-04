import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  School,
  Building2,
  GraduationCap,
  CheckCircle,
  Layers,
  IndianRupee,
  Wallet,
  CalendarDays,
  Headphones,
  Plus,
  RefreshCw,
  ChevronRight,
  Activity,
  Clock,
} from "lucide-react";
import PageHeader from "../../../components/common/PageHeader";
import SummaryCard from "../../../components/common/SummaryCard";
import DataTable from "../../../components/common/DataTable";
import type { DataTableColumn } from "../../../components/common/DataTable";
import StatusBadge from "../../../components/common/StatusBadge";
import {
  getDashboardSnapshot,
} from "../utils/dashboardPreviewStore";
import {
  formatSubscriptionAmount,
  formatSubscriptionDate,
  getSubscriptionStatus,
} from "../utils/subscriptionPreviewStore";
import type {
  DashboardSnapshot,
} from "../types/dashboard.types";
import type {
  SchoolSubscription,
} from "../types/subscription.types";
const BASE = "/super-admin";
const panel =
  "rounded-xl border border-gray-200 bg-white shadow-sm";
const secondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50";
function loadDashboard(): {
  snapshot: DashboardSnapshot | null;
  error: string;
} {
  try {
    return {
      snapshot: getDashboardSnapshot(),
      error: "",
    };
  } catch (cause) {
    return {
      snapshot: null,
      error: cause instanceof Error
        ? cause.message
        : "Unable to load dashboard preview records.",
    };
  }
}
export default function SuperAdminDashboard() {
  const navigate = useNavigate();
  const [result, setResult] = useState(loadDashboard);
  const snapshot = result.snapshot;
  const stats = snapshot?.stats;
  const cards = stats ? [
    {
      label: "Total Schools",
      value: stats.totalSchools,
      icon: School,
    },
    {
      label: "Organizations",
      value: stats.totalOrganizations,
      icon: Building2,
    },
    {
      label: "Total Students",
      value: stats.totalStudents.toLocaleString("en-IN"),
      icon: GraduationCap,
    },
    {
      label: "Active Schools",
      value: stats.activeSchools,
      icon: CheckCircle,
    },
    {
      label: "Active Subscriptions",
      value: stats.activeSubscriptions,
      icon: Layers,
    },
    {
      label: "Total Collected",
      value: formatSubscriptionAmount(stats.totalCollected),
      icon: IndianRupee,
    },
    {
      label: "Outstanding Amount",
      value: formatSubscriptionAmount(stats.outstandingAmount),
      icon: Wallet,
    },
    {
      label: "Upcoming Renewals",
      value: stats.upcomingRenewals,
      icon: CalendarDays,
    },
  ] : [];
  const quickActions = [
    {
      label: "Create School",
      description: "Register a new school",
      path: "/schools/create",
      icon: Plus,
    },
    {
      label: "Manage Subscriptions",
      description: "Assign and manage subscription plans",
      path: "/subscriptions",
      icon: Layers,
    },
    {
      label: "Manage Payments",
      description: "Record subscription payments",
      path: "/payments",
      icon: Wallet,
    },
    {
      label: "Support Tickets",
      description: "Review school support requests",
      path: "/support",
      icon: Headphones,
    },
  ];
  const renewalColumns:
    DataTableColumn<SchoolSubscription>[] = [
    {
      key: "school",
      header: "School",
      render: row =>
        snapshot?.schoolNames[row.schoolId]
          ?? "School unavailable",
    },
    {
      key: "plan",
      header: "Plan",
      render: row => row.planName,
    },
    {
      key: "endDate",
      header: "Expiry Date",
      render: row => formatSubscriptionDate(row.endDate),
    },
    {
      key: "amount",
      header: "Amount",
      render: row => formatSubscriptionAmount(row.amount),
    },
    {
      key: "status",
      header: "Status",
      render: row => (
        <StatusBadge status={getSubscriptionStatus(row)} />
      ),
    },
  ];
  const activePercentage = stats?.totalSchools
    ? Math.round(stats.activeSchools / stats.totalSchools * 100)
    : 0;
  const inactivePercentage = stats?.totalSchools
    ? 100 - activePercentage
    : 0;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Super Admin Dashboard"
        description="Overview of schools, subscriptions and platform operations."
        actions={
          <button
            type="button"
            className={secondary}
            onClick={() => setResult(loadDashboard())}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        }
      />
      <p className="text-xs text-gray-500">
        Dashboard statistics are calculated from local preview records.
        Organization counts use the shared organization preview store.
      </p>
      {result.error && (
        <p role="alert"
          className="rounded-lg border border-red-200 bg-white p-4 text-sm text-red-700">
          {result.error}
        </p>
      )}
      {snapshot && stats && (
        <>
          {/* Main summary cards */}
          <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map(item => {
              const Icon = item.icon;
              return (
                <SummaryCard
                  key={item.label}
                  label={item.label}
                  value={item.value}
                  icon={<Icon size={22} />}
                  iconClassName="text-blue-600"
                  iconBackgroundClassName="bg-blue-50"
                />
              );
            })}
          </section>
          {/* School distribution and quick actions */}
          <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <div className={`${panel} space-y-5 p-5`}>
              <h2 className="text-lg font-semibold text-gray-900">
                School Status
              </h2>
              <div className="flex flex-wrap items-center justify-center gap-8">
                <div
                  role="img"
                  aria-label={`${stats.activeSchools} active schools and ${stats.inactiveSchools} inactive schools`}
                  className="flex h-40 w-40 shrink-0 items-center justify-center rounded-full"
                  style={{
                    background: stats.totalSchools
                      ? `conic-gradient(#27348b 0% ${activePercentage}%, #e5e7eb ${activePercentage}% 100%)`
                      : "#e5e7eb",
                  }}
                >
                  <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white">
                    <span className="text-3xl font-bold text-gray-900">
                      {stats.totalSchools}
                    </span>
                    <span className="text-xs text-gray-500">
                      Total Schools
                    </span>
                  </div>
                </div>
                <div className="min-w-[180px] flex-1 space-y-5">
                  <div>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="h-3 w-3 rounded-sm bg-[#27348b]" />
                      <span className="text-gray-600">Active Schools</span>
                      <span className="ml-auto font-semibold">
                        {stats.activeSchools}
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100">
                      <div className="h-full rounded-full bg-[#27348b]"
                        style={{ width: `${activePercentage}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="h-3 w-3 rounded-sm bg-gray-400" />
                      <span className="text-gray-600">Inactive Schools</span>
                      <span className="ml-auto font-semibold">
                        {stats.inactiveSchools}
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100">
                      <div className="h-full rounded-full bg-gray-400"
                        style={{ width: `${inactivePercentage}%` }} />
                    </div>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className={secondary}
                onClick={() => navigate(`${BASE}/schools`)}
              >
                View All Schools
                <ChevronRight size={16} />
              </button>
            </div>
            <div className={`${panel} space-y-4 p-5`}>
              <h2 className="text-lg font-semibold text-gray-900">
                Quick Actions
              </h2>
              {quickActions.map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => navigate(BASE + item.path)}
                    className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left transition-colors hover:bg-gray-50"
                  >
                    <span className="rounded-lg bg-blue-50 p-2.5 text-blue-600">
                      <Icon size={20} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-gray-900">
                        {item.label}
                      </span>
                      <span className="block text-xs text-gray-500">
                        {item.description}
                      </span>
                    </span>
                    <ChevronRight size={18} className="shrink-0 text-gray-400" />
                  </button>
                );
              })}
            </div>
          </section>
          {/* Operational overview */}
          <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "Total Subscriptions",
                value: stats.totalSubscriptions,
                icon: Layers,
              },
              {
                label: "Expired Subscriptions",
                value: stats.expiredSubscriptions,
                icon: Clock,
              },
              {
                label: "Upcoming Subscriptions",
                value: stats.upcomingSubscriptions,
                icon: CalendarDays,
              },
              {
                label: "Unresolved Support Tickets",
                value: stats.openTickets,
                icon: Headphones,
              },
            ].map(item => {
              const Icon = item.icon;
              return (
                <SummaryCard
                  key={item.label}
                  label={item.label}
                  value={item.value}
                  icon={<Icon size={22} />}
                  iconClassName="text-blue-600"
                  iconBackgroundClassName="bg-blue-50"
                />
              );
            })}
          </section>
          {/* Upcoming renewals */}
          <section className={`${panel} space-y-4 p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Upcoming Renewals
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Subscriptions expiring within 30 days that have not yet been renewed.
                </p>
              </div>
              <button
                type="button"
                className={secondary}
                onClick={() => navigate(`${BASE}/renewals`)}
              >
                View Renewals
                <ChevronRight size={16} />
              </button>
            </div>
            <div className="overflow-x-auto">
              <DataTable
                data={snapshot.renewals}
                columns={renewalColumns}
                rowKey={row => row.id}
                emptyState={
                  <p className="py-8 text-center text-sm text-gray-500">
                    No upcoming renewals.
                  </p>
                }
              />
            </div>
          </section>
          {/* Recent activity */}
          <section className={`${panel} space-y-4 p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-gray-900">
                Recent Activities
              </h2>
              <button
                type="button"
                className={secondary}
                onClick={() => navigate(`${BASE}/audit-logs`)}
              >
                View Audit Logs
                <ChevronRight size={16} />
              </button>
            </div>
            {snapshot.activities.length === 0 && (
              <p className="py-6 text-center text-sm text-gray-500">
                No recorded preview activities.
              </p>
            )}
            <div className="divide-y divide-gray-200">
              {snapshot.activities.map(item => (
                <div key={item.id}
                  className="flex items-start gap-3 py-4">
                  <span className="shrink-0 rounded-lg bg-blue-50 p-2 text-blue-600">
                    <Activity size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium text-gray-900">
                      {item.description}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {item.module} | {item.action} | {item.actor}
                    </p>
                    <p className="mt-1 text-xs text-gray-400">
                      {new Date(item.createdAt).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}