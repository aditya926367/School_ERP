import { useState } from "react";
import type { FormEvent } from "react";
import {
  Layers,
  CheckCircle,
  Clock,
  CircleOff,
  Plus,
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
import ActionButtons from "../../../components/common/ActionButtons";
import { getPreviewSchools } from "../utils/schoolPreviewStore";
import {
  getPreviewSubscriptionPlans,
} from "../utils/subscriptionPlanPreviewStore";
import {
  getPreviewSubscriptions,
  createPreviewSubscription,
  cancelPreviewSubscription,
  getSubscriptionStatus,
  calculateEndDate,
  formatSubscriptionDate,
  formatSubscriptionAmount,
  todayDate,
} from "../utils/subscriptionPreviewStore";
import type {
  SchoolSubscription,
  SubscriptionForm,
} from "../types/subscription.types";
const panel =
  "rounded-xl border border-gray-200 bg-white shadow-sm";
const primary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#202b75] disabled:opacity-50";
const secondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50";
const field =
  "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
export default function Subscriptions() {
  const [schools] = useState(getPreviewSchools);
  const [plans] = useState(
    getPreviewSubscriptionPlans
  );
  const [initial] = useState(() => {
    try {
      return {
        records: getPreviewSubscriptions(),
        error: "",
      };
    } catch {
      return {
        records: [] as SchoolSubscription[],
        error: "Subscription preview storage is unavailable or invalid.",
      };
    }
  });
  const [records, setRecords] = useState(initial.records);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [planFilter, setPlanFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] =
    useState<SchoolSubscription | null>(null);
  const [form, setForm] = useState<SubscriptionForm>({
    schoolId: "",
    planId: "",
    startDate: todayDate(),
  });
  const [error, setError] = useState(initial.error);
  const [message, setMessage] = useState("");
  const activeSchools = schools.filter(
    school => school.status === "Active"
  );
  const activePlans = plans.filter(
    plan => plan.status === "Active"
  );
  const selectedSchool = schools.find(
    item => item.id === form.schoolId
  );
  const selectedPlan = plans.find(
    item => item.id === form.planId
  );
  const endDate = selectedPlan
    ? calculateEndDate(
        form.startDate,
        selectedPlan.billingCycle
      )
    : "";
  function schoolName(id: string) {
    return schools.find(
      item => item.id === id
    )?.name ?? "School unavailable";
  }
  function schoolCode(id: string) {
    return schools.find(
      item => item.id === id
    )?.code ?? "";
  }
  const filtered = records.filter(record =>
    [
      schoolName(record.schoolId),
      schoolCode(record.schoolId),
      record.planName,
      record.planCode,
    ].join(" ").toLowerCase()
      .includes(search.trim().toLowerCase()) &&
    (
      status === "All" ||
      status === "" ||
      getSubscriptionStatus(record) === status
    ) &&
    (
      planFilter === "All" ||
      planFilter === "" ||
      record.planCode === planFilter
    )
  );
  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / pageSize)
  );
  const currentPage = Math.min(page, totalPages);
  const stats = [
    {
      label: "Total Subscriptions",
      value: records.length,
      icon: Layers,
    },
    {
      label: "Active Subscriptions",
      value: records.filter(item =>
        ["Active", "Expiring Soon"].includes(
          getSubscriptionStatus(item)
        )
      ).length,
      icon: CheckCircle,
    },
    {
      label: "Expiring Soon",
      value: records.filter(item =>
        getSubscriptionStatus(item) === "Expiring Soon"
      ).length,
      icon: Clock,
    },
    {
      label: "Expired",
      value: records.filter(item =>
        getSubscriptionStatus(item) === "Expired"
      ).length,
      icon: CircleOff,
    },
  ];
  function openAdd() {
    setForm({
      schoolId: "",
      planId: "",
      startDate: todayDate(),
    });
    setError("");
    setMessage("");
    setAdding(true);
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      createPreviewSubscription(form);
      setRecords(getPreviewSubscriptions());
      setAdding(false);
      setError("");
      setMessage("Subscription assigned in preview.");
      setSearch("");
      setStatus("All");
      setPlanFilter("All");
      setPage(1);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to assign subscription."
      );
    }
  }
  function cancel(record: SchoolSubscription) {
    if (!window.confirm(
      `Cancel the preview subscription for ${schoolName(record.schoolId)}?`
    )) return;
    try {
      cancelPreviewSubscription(record.id);
      setRecords(getPreviewSubscriptions());
      setSelected(null);
      setError("");
      setMessage("Subscription cancelled in preview.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to cancel subscription."
      );
    }
  }
  const columns: DataTableColumn<SchoolSubscription>[] = [
    {
      key: "school",
      header: "School",
      render: row => (
        <div>
          <p className="font-medium text-gray-900">
            {schoolName(row.schoolId)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {schoolCode(row.schoolId)}
          </p>
        </div>
      ),
    },
    {
      key: "plan",
      header: "Subscription Plan",
      render: row => (
        <div>
          <p className="font-medium">{row.planName}</p>
          <p className="mt-1 text-xs text-gray-500">
            {row.billingCycle}
          </p>
        </div>
      ),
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
    {
      key: "actions",
      header: "Actions",
      render: row => (
        <ActionButtons onView={() => setSelected(row)} />
      ),
    },
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscriptions"
        description="Manage school subscription plans and validity."
        actions={
          <button
            type="button"
            className={primary}
            disabled={!!initial.error}
            onClick={openAdd}
          >
            <Plus size={18} />
            Assign Subscription
          </button>
        }
      />
      <p className="text-xs text-gray-500">
        Demonstration subscriptions only.
        No payment or actual school access is affected.
      </p>
      {message && (
        <p role="status"
          className="rounded-lg border border-green-200
            bg-white p-3 text-sm text-green-700">
          {message}
        </p>
      )}
      {error && !adding && (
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
      <section className={panel}>
        <div className="space-y-4 p-5">
          <h2 className="text-lg font-semibold text-gray-900">
            School Subscriptions
          </h2>
          <div className="flex flex-col gap-3
            sm:flex-row sm:flex-wrap sm:items-center">
            <div className="w-full sm:max-w-xs">
              <SearchBar
                value={search}
                placeholder="Search subscriptions..."
                onChange={value => {
                  setSearch(value);
                  setPage(1);
                }}
              />
            </div>
            <FilterSelect
              value={planFilter}
              options={Array.from(new Set([
                ...plans.map(plan => plan.code),
                ...records.map(record => record.planCode),
              ]))}
              placeholder="All plans"
              onChange={value => {
                setPlanFilter(value);
                setPage(1);
              }}
            />
            <FilterSelect
              value={status}
              options={[
                "Upcoming",
                "Active",
                "Expiring Soon",
                "Expired",
                "Cancelled",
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
                setPlanFilter("All");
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
                  <Layers size={30}
                    className="mx-auto mb-3 text-gray-400" />
                  <p className="text-sm font-medium text-gray-700">
                    No subscriptions found
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    Assign a subscription or change your filters.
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
      {/* Assign subscription */}
      {adding && (
        <div className="fixed inset-0 z-[100] flex
          items-center justify-center bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="assign-title"
            className="max-h-[90vh] w-full max-w-2xl
              overflow-y-auto rounded-xl bg-white shadow-lg"
          >
            <div className="flex items-center justify-between
              border-b border-gray-200 px-6 py-4">
              <h2 id="assign-title"
                className="text-lg font-semibold text-gray-900">
                Assign Subscription
              </h2>
              <button
                type="button"
                aria-label="Close"
                autoFocus
                onClick={() => {
                  setAdding(false);
                  setError("");
                }}
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={save}>
              <div className="space-y-5 p-6">
                <label className="block text-sm font-medium text-gray-700">
                  Select School *
                  <select
                    required
                    value={form.schoolId}
                    className={field}
                    onChange={e => {
                      setForm(previous => ({
                        ...previous,
                        schoolId: e.target.value,
                      }));
                      setError("");
                    }}
                  >
                    <option value="">Select School</option>
                    {activeSchools.map(school => (
                      <option key={school.id} value={school.id}>
                        {school.name} - {school.code}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-medium text-gray-700">
                  Select Subscription Plan *
                  <select
                    required
                    value={form.planId}
                    className={field}
                    onChange={e => {
                      setForm(previous => ({
                        ...previous,
                        planId: e.target.value,
                      }));
                      setError("");
                    }}
                  >
                    <option value="">Select Plan</option>
                    {activePlans.map(plan => (
                      <option key={plan.id} value={plan.id}>
                        {plan.name} - {plan.billingCycle}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-1
                  gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium text-gray-700">
                    Start Date *
                    <input
                      required
                      type="date"
                      min={todayDate()}
                      value={form.startDate}
                      className={field}
                      onChange={e => {
                        setForm(previous => ({
                          ...previous,
                          startDate: e.target.value,
                        }));
                        setError("");
                      }}
                    />
                  </label>
                  <label className="text-sm font-medium text-gray-700">
                    Expiry Date
                    <input
                      readOnly
                      type="date"
                      value={endDate}
                      className={`${field} bg-gray-50`}
                    />
                  </label>
                </div>
                {selectedPlan && (
                  <div className="rounded-lg border
                    border-gray-200 bg-gray-50 p-4">
                    <h3 className="mb-4 font-semibold text-gray-900">
                      Plan Summary
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                      {[
                        ["Amount", formatSubscriptionAmount(selectedPlan.price)],
                        ["Billing Cycle", selectedPlan.billingCycle],
                        ["Student Limit", selectedPlan.studentLimit.toString()],
                        ["Staff Limit", selectedPlan.staffLimit.toString()],
                        ["Included Features", selectedPlan.featureCodes.length.toString()],
                        ["Current Students", String(selectedSchool?.studentCount ?? "-")],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <p className="text-xs text-gray-500">
                            {label}
                          </p>
                          <p className="mt-1 text-sm font-medium text-gray-900">
                            {value}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {selectedSchool && selectedPlan &&
                  selectedSchool.studentCount > selectedPlan.studentLimit && (
                    <p className="text-sm text-red-700">
                      Student count exceeds the selected plan limit.
                    </p>
                  )}
                <p className="text-xs text-gray-500">
                  Access period ends at the beginning of the expiry date.
                  Payment recording will be handled separately.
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
                  onClick={() => {
                    setAdding(false);
                    setError("");
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className={primary}>
                  Assign Subscription
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {/* Subscription details */}
      {selected && (
        <div className="fixed inset-0 z-[100] flex
          items-center justify-center bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="subscription-title"
            className="max-h-[90vh] w-full max-w-2xl
              overflow-y-auto rounded-xl bg-white shadow-lg"
          >
            <div className="flex items-center justify-between
              border-b border-gray-200 px-6 py-4">
              <h2 id="subscription-title"
                className="text-lg font-semibold text-gray-900">
                Subscription Details
              </h2>
              <button
                type="button"
                autoFocus
                aria-label="Close"
                onClick={() => setSelected(null)}
              >
                <X size={20} />
              </button>
            </div>
            <div className="space-y-5 p-6">
              <StatusBadge
                status={getSubscriptionStatus(selected)}
              />
              <div className="grid grid-cols-1 gap-5
                sm:grid-cols-2">
                {[
                  ["School", schoolName(selected.schoolId)],
                  ["Plan", selected.planName],
                  ["Billing Cycle", selected.billingCycle],
                  ["Amount", formatSubscriptionAmount(selected.amount)],
                  ["Start Date", formatSubscriptionDate(selected.startDate)],
                  ["Expiry Date", formatSubscriptionDate(selected.endDate)],
                  ["Student Limit", String(selected.studentLimit)],
                  ["Staff Limit", String(selected.staffLimit)],
                  ["Included Features", String(selected.featureCodes.length)],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-xs text-gray-500">{label}</p>
                    <p className="mt-1 text-sm font-medium text-gray-900">
                      {value}
                    </p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-500">
                Pricing and included modules are snapshots
                of the plan at the time of assignment.
              </p>
              {error && (
                <p role="alert" className="text-sm text-red-700">
                  {error}
                </p>
              )}
            </div>
            <div className="flex flex-wrap justify-end gap-3
              border-t border-gray-200 px-6 py-4">
              <button
                type="button"
                className={secondary}
                onClick={() => setSelected(null)}
              >
                Close
              </button>
              {!["Expired", "Cancelled"].includes(
                getSubscriptionStatus(selected)
              ) && (
                <button
                  type="button"
                  className="rounded-lg bg-red-600 px-4 py-2.5
                    text-sm font-medium text-white hover:bg-red-700"
                  onClick={() => cancel(selected)}
                >
                  Cancel Subscription
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}