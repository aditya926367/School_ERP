import { useState } from "react";
import type { FormEvent } from "react";
import {
  CheckCircle,
  Clock,
  CalendarX,
  RefreshCw,
  RotateCcw,
  X,
} from "lucide-react";
import PageHeader from "../../../components/common/PageHeader";
import SummaryCard from "../../../components/common/SummaryCard";
import SearchBar from "../../../components/common/SearchBar";
import FilterSelect from "../../../components/common/FilterSelect";
import DataTable from "../../../components/common/DataTable";
import type { DataTableColumn } from "../../../components/common/DataTable";
import Pagination from "../../../components/common/Pagination";
import StatusBadge from "../../../components/common/StatusBadge";
import { getPreviewSchools } from "../utils/schoolPreviewStore";
import {
  getPreviewSubscriptionPlans,
} from "../utils/subscriptionPlanPreviewStore";
import {
  getPreviewSubscriptions,
  getSubscriptionStatus,
  formatSubscriptionDate,
  formatSubscriptionAmount,
  calculateEndDate,
} from "../utils/subscriptionPreviewStore";
import {
  getPreviewPayments,
  getSubscriptionPaymentSummary,
} from "../utils/paymentPreviewStore";
import {
  getRenewalStartDate,
  isRenewalEligible,
  createPreviewRenewal,
  getRenewalHistory,
} from "../utils/renewalPreviewStore";
import type {
  SchoolSubscription,
} from "../types/subscription.types";
import type {
  RenewedSubscription,
} from "../types/renewal.types";
import type {
  SubscriptionPayment,
} from "../types/payment.types";
const panel =
  "rounded-xl border border-gray-200 bg-white shadow-sm";
const primary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#202b75] disabled:cursor-not-allowed disabled:opacity-50";
const secondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50";
const field =
  "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500";
function loadRecords() {
  try {
    return {
      records: getPreviewSubscriptions(),
      history: getRenewalHistory(),
      payments: getPreviewPayments(),
      error: "",
    };
  } catch {
    return {
      records: [] as SchoolSubscription[],
      history: [] as RenewedSubscription[],
      payments: [] as SubscriptionPayment[],
      error: "Unable to read subscription or payment preview records.",
    };
  }
}
export default function Renewals() {
  const [schools] = useState(getPreviewSchools);
  const [plans] = useState(getPreviewSubscriptionPlans);
  const [snapshot, setSnapshot] = useState(loadRecords);
  const records = snapshot.records;
  const history = snapshot.history;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [selected, setSelected] =
    useState<SchoolSubscription | null>(null);
  const [planId, setPlanId] = useState("");
  const [error, setError] = useState(snapshot.error);
  const [message, setMessage] = useState("");
  function schoolName(id: string) {
    return schools.find(
      school => school.id === id
    )?.name ?? "School unavailable";
  }
  function schoolIsActive(id: string) {
    return schools.some(
      school => school.id === id &&
        school.status === "Active"
    );
  }
  const eligible = records.filter(item =>
    isRenewalEligible(item, records) &&
    schoolIsActive(item.schoolId)
  );
  const filtered = eligible.filter(item =>
    [
      schoolName(item.schoolId),
      item.planName,
      item.planCode,
    ].join(" ").toLowerCase()
      .includes(search.trim().toLowerCase()) &&
    (
      status === "All" ||
      status === "" ||
      getSubscriptionStatus(item) === status
    )
  ).sort((a, b) =>
    a.endDate.localeCompare(b.endDate)
  );
  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / pageSize)
  );
  const currentPage = Math.min(page, totalPages);
  const stats = [
    {
      label: "Active",
      value: eligible.filter(item =>
        getSubscriptionStatus(item) === "Active"
      ).length,
      icon: CheckCircle,
    },
    {
      label: "Expiring Soon",
      value: eligible.filter(item =>
        getSubscriptionStatus(item) === "Expiring Soon"
      ).length,
      icon: Clock,
    },
    {
      label: "Expired",
      value: eligible.filter(item =>
        getSubscriptionStatus(item) === "Expired"
      ).length,
      icon: CalendarX,
    },
    {
      label: "Renewed",
      value: history.filter(item =>
        !item.cancelledAt
      ).length,
      icon: RefreshCw,
    },
  ];
  const selectedPlan = plans.find(
    plan => plan.id === planId
  );
  const startDate = selected
    ? getRenewalStartDate(selected)
    : "";
  const endDate = selectedPlan && startDate
    ? calculateEndDate(
        startDate,
        selectedPlan.billingCycle
      )
    : "";
  const previousBalance = selected
    ? getSubscriptionPaymentSummary(
        selected,
        snapshot.payments
      ).outstanding
    : 0;
  function openRenewal(record: SchoolSubscription) {
    setSelected(record);
    setPlanId(
      plans.some(plan =>
        plan.id === record.planId &&
        plan.status === "Active"
      )
        ? record.planId
        : ""
    );
    setError("");
    setMessage("");
  }
  function closeDialog() {
    setSelected(null);
    setPlanId("");
    setError("");
  }
  function saveRenewal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const warning = previousBalance > 0
      ? " The previous subscription has an outstanding balance."
      : "";
    if (!window.confirm(
      "Create this demonstration renewal?" + warning
    )) return;
    try {
      createPreviewRenewal({
        previousSubscriptionId: selected.id,
        planId,
      });
      setSnapshot(loadRecords());
      setMessage(
        "Renewal created in preview. Record payment separately."
      );
      setPage(1);
      closeDialog();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to create renewal."
      );
    }
  }
  const columns: DataTableColumn<SchoolSubscription>[] = [
    {
      key: "school",
      header: "School",
      render: row => (
        <p className="font-medium text-gray-900">
          {schoolName(row.schoolId)}
        </p>
      ),
    },
    {
      key: "plan",
      header: "Current Plan",
      render: row => row.planName,
    },
    {
      key: "endDate",
      header: "Expiry Date",
      render: row =>
        formatSubscriptionDate(row.endDate),
    },
    {
      key: "balance",
      header: "Outstanding",
      render: row =>
        formatSubscriptionAmount(
          getSubscriptionPaymentSummary(
            row,
            snapshot.payments
          ).outstanding
        ),
    },
    {
      key: "status",
      header: "Status",
      render: row => (
        <StatusBadge status={getSubscriptionStatus(row)} />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: row => (
        <button
          type="button"
          className={secondary}
          onClick={() => openRenewal(row)}
        >
          <RefreshCw size={15} />
          Renew
        </button>
      ),
    },
  ];
  const historyColumns:
    DataTableColumn<RenewedSubscription>[] = [
    {
      key: "school",
      header: "School",
      render: row => schoolName(row.schoolId),
    },
    {
      key: "plan",
      header: "Renewed Plan",
      render: row => row.planName,
    },
    {
      key: "startDate",
      header: "Start Date",
      render: row =>
        formatSubscriptionDate(row.startDate),
    },
    {
      key: "endDate",
      header: "Expiry Date",
      render: row =>
        formatSubscriptionDate(row.endDate),
    },
    {
      key: "amount",
      header: "Amount",
      render: row =>
        formatSubscriptionAmount(row.amount),
    },
    {
      key: "status",
      header: "Status",
      render: row => (
        <StatusBadge status={getSubscriptionStatus(row)} />
      ),
    },
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        title="Renewals"
        description="Manage subscription expirations and school renewals."
      />
      <p className="text-xs text-gray-500">
        Demonstration records only. Renewals do not
        affect actual school access or billing.
      </p>
      {message && (
        <p role="status"
          className="rounded-lg border border-green-200
            bg-white p-3 text-sm text-green-700">
          {message}
        </p>
      )}
      {error && !selected && (
        <p role="alert"
          className="rounded-lg border border-red-200
            bg-white p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <section className="grid grid-cols-1 gap-5
        sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(item => {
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
      {/* Eligible subscriptions */}
      <section className={panel}>
        <div className="space-y-4 p-5">
          <h2 className="text-lg font-semibold text-gray-900">
            Subscription Renewals
          </h2>
          <div className="flex flex-col gap-3
            sm:flex-row sm:flex-wrap sm:items-center">
            <div className="w-full sm:max-w-xs">
              <SearchBar
                value={search}
                placeholder="Search schools or plans..."
                onChange={value => {
                  setSearch(value);
                  setPage(1);
                }}
              />
            </div>
            <FilterSelect
              value={status}
              options={[
                "Active",
                "Expiring Soon",
                "Expired",
              ]}
              placeholder="All statuses"
              onChange={value => {
                setStatus(value);
                setPage(1);
              }}
            />
            <button
              type="button"
              className={secondary}
              onClick={() => {
                setSearch("");
                setStatus("All");
                setPage(1);
              }}
            >
              <RotateCcw size={16} />
              Reset
            </button>
          </div>
          <div className="overflow-x-auto">
            <DataTable
              data={filtered.slice(
                (currentPage - 1) * pageSize,
                currentPage * pageSize
              )}
              columns={columns}
              rowKey={row => row.id}
              emptyState={
                <div className="py-10 text-center">
                  <RefreshCw size={28}
                    className="mx-auto mb-3 text-gray-400" />
                  <p className="text-sm font-medium text-gray-700">
                    No eligible subscriptions found
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    Assign a subscription or change the filters.
                  </p>
                </div>
              }
            />
          </div>
        </div>
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={value => {
            setPageSize(value);
            setPage(1);
          }}
        />
      </section>
      {/* Renewal history */}
      <section className={`${panel} space-y-4 p-5`}>
        <h2 className="text-lg font-semibold text-gray-900">
          Renewal History
        </h2>
        <div className="overflow-x-auto">
          <DataTable
            data={history}
            columns={historyColumns}
            rowKey={row => row.id}
            emptyState={
              <p className="py-8 text-center text-sm text-gray-500">
                No renewals recorded yet.
              </p>
            }
          />
        </div>
      </section>
      {/* Renewal dialog */}
      {selected && (
        <div className="fixed inset-0 z-[100] flex
          items-center justify-center bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="renewal-title"
            onKeyDown={event => {
              if (event.key === "Escape") closeDialog();
            }}
            className="max-h-[90vh] w-full max-w-2xl
              overflow-y-auto rounded-xl bg-white shadow-lg"
          >
            <div className="flex items-center justify-between
              border-b border-gray-200 px-6 py-4">
              <h2 id="renewal-title"
                className="text-lg font-semibold text-gray-900">
                Renew Subscription
              </h2>
              <button
                type="button"
                autoFocus
                aria-label="Close dialog"
                onClick={closeDialog}
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={saveRenewal}>
              <div className="space-y-5 p-6">
                <div className="rounded-lg border
                  border-gray-200 bg-gray-50 p-4">
                  <p className="font-semibold text-gray-900">
                    {schoolName(selected.schoolId)}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    Current plan: {selected.planName}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    Expiry: {formatSubscriptionDate(selected.endDate)}
                  </p>
                </div>
                {previousBalance > 0 && (
                  <p className="rounded-lg border
                    border-amber-200 bg-white p-3
                    text-sm text-amber-700">
                    Previous subscription outstanding:
                    {" "}
                    {formatSubscriptionAmount(previousBalance)}.
                    This balance remains attached to the old subscription.
                  </p>
                )}
                <label className="block text-sm font-medium text-gray-700">
                  Renewal Plan *
                  <select
                    required
                    value={planId}
                    onChange={event => {
                      setPlanId(event.target.value);
                      setError("");
                    }}
                    className={field}
                  >
                    <option value="">Select Plan</option>
                    {plans.filter(
                      plan => plan.status === "Active"
                    ).map(plan => (
                      <option key={plan.id} value={plan.id}>
                        {plan.name} - {plan.billingCycle}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-1 gap-4
                  sm:grid-cols-2">
                  <label className="text-sm font-medium text-gray-700">
                    Renewal Start Date
                    <input
                      type="date"
                      readOnly
                      value={startDate}
                      className={field}
                    />
                  </label>
                  <label className="text-sm font-medium text-gray-700">
                    New Expiry Date
                    <input
                      type="date"
                      readOnly
                      value={endDate}
                      className={field}
                    />
                  </label>
                </div>
                {selectedPlan && (
                  <div className="grid grid-cols-2 gap-4
                    rounded-lg border border-gray-200
                    bg-gray-50 p-4">
                    {[
                      ["Renewal Amount", formatSubscriptionAmount(selectedPlan.price)],
                      ["Billing Cycle", selectedPlan.billingCycle],
                      ["Student Limit", String(selectedPlan.studentLimit)],
                      ["Included Features", String(selectedPlan.featureCodes.length)],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <p className="text-xs text-gray-500">
                          {label}
                        </p>
                        <p className="mt-1 font-semibold text-gray-900">
                          {value}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-xs text-gray-500">
                  A new subscription record will be created.
                  Previous subscription and payment history
                  will remain unchanged.
                </p>
                {error && (
                  <p role="alert" className="text-sm text-red-700">
                    {error}
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-3
                border-t border-gray-200 px-6 py-4">
                <button
                  type="button"
                  className={secondary}
                  onClick={closeDialog}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!planId}
                  className={primary}
                >
                  <RefreshCw size={16} />
                  Confirm Renewal
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}