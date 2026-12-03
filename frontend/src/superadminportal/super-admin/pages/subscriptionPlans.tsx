import { useState } from "react";
import type { FormEvent } from "react";
import {
  Layers,
  CheckCircle,
  CircleOff,
  FileText,
  Plus,
  RotateCcw,
  Lock,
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
import { productFeatures } from "../data/features.data";
import {
  billingCycles,
  emptyPlanForm,
} from "../data/subscriptionPlans.data";
import {
  getPreviewSubscriptionPlans,
  savePreviewSubscriptionPlans,
  validatePlan,
} from "../utils/subscriptionPlanPreviewStore";
import type {
  SubscriptionPlan,
  SubscriptionPlanForm,
  BillingCycle,
  PlanStatus,
} from "../types/subscriptionPlan.types";
type Mode = "add" | "edit" | "view" | null;
const panel =
  "rounded-xl border border-gray-200 bg-white shadow-sm";
const primary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#202b75]";
const secondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50";
const field =
  "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
export default function SubscriptionPlans() {
  const [records, setRecords] = useState(
    getPreviewSubscriptionPlans
  );
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [mode, setMode] = useState<Mode>(null);
  const [selected, setSelected] =
    useState<SubscriptionPlan | null>(null);
  const [form, setForm] =
    useState<SubscriptionPlanForm>({
      ...emptyPlanForm,
      featureCodes: [...emptyPlanForm.featureCodes],
    });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const filtered = records.filter(plan =>
    [plan.name, plan.code, plan.billingCycle]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()) &&
    (
      status === "All" ||
      status === "" ||
      plan.status === status
    )
  );
  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / pageSize)
  );
  const currentPage = Math.min(page, totalPages);
  const stats = [
    {
      label: "Total Plans",
      value: records.length,
      icon: Layers,
    },
    {
      label: "Active Plans",
      value: records.filter(p => p.status === "Active").length,
      icon: CheckCircle,
    },
    {
      label: "Inactive Plans",
      value: records.filter(p => p.status === "Inactive").length,
      icon: CircleOff,
    },
    {
      label: "Draft Plans",
      value: records.filter(p => p.status === "Draft").length,
      icon: FileText,
    },
  ];
  function close() {
    setMode(null);
    setSelected(null);
    setError("");
  }
  function openAdd() {
    setSelected(null);
    setForm({
      ...emptyPlanForm,
      featureCodes: [...emptyPlanForm.featureCodes],
    });
    setError("");
    setMode("add");
  }
  function openRecord(
    record: SubscriptionPlan,
    action: "view" | "edit"
  ) {
    setSelected(record);
    setForm({
      code: record.code,
      name: record.name,
      description: record.description,
      price: record.price,
      billingCycle: record.billingCycle,
      studentLimit: record.studentLimit,
      staffLimit: record.staffLimit,
      featureCodes: [...record.featureCodes],
      status: record.status,
    });
    setError("");
    setMode(action);
  }
  function update<K extends keyof SubscriptionPlanForm>(
    key: K,
    value: SubscriptionPlanForm[K]
  ) {
    setForm(previous => ({
      ...previous,
      [key]: value,
    }));
    setError("");
  }
  function toggleFeature(code: string) {
    const feature = productFeatures.find(
      item => item.code === code
    );
    if (
      !feature ||
      feature.isCore ||
      !feature.isAvailable ||
      mode === "view"
    ) return;
    setForm(previous => ({
      ...previous,
      featureCodes: previous.featureCodes.includes(code)
        ? previous.featureCodes.filter(item => item !== code)
        : [...previous.featureCodes, code],
    }));
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode !== "add" && mode !== "edit") return;
    const cleaned = {
      ...form,
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      description: form.description.trim(),
    };
    try {
      validatePlan(cleaned);
      if (records.some(plan =>
        plan.id !== selected?.id &&
        (
          plan.code === cleaned.code ||
          plan.name.toLowerCase() === cleaned.name.toLowerCase()
        )
      )) {
        throw new Error("Plan name or code already exists.");
      }
      if (
        mode === "edit" &&
        selected?.status === "Active" &&
        !window.confirm("Update this active preview plan?")
      ) return;
      const next: SubscriptionPlan[] =
        mode === "edit" && selected
          ? records.map(plan =>
              plan.id === selected.id
                ? { ...plan, ...cleaned }
                : plan
            )
          : [
              {
                ...cleaned,
                id: crypto.randomUUID(),
                createdAt: new Date().toISOString().slice(0, 10),
              },
              ...records,
            ];
      savePreviewSubscriptionPlans(next);
      setRecords(next);
      setMessage("Subscription plan saved in preview.");
      setSearch("");
      setStatus("All");
      setPage(1);
      close();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to save subscription plan."
      );
    }
  }
  const columns: DataTableColumn<SubscriptionPlan>[] = [
    {
      key: "name",
      header: "Plan Name",
      render: row => (
        <div>
          <p className="font-medium text-gray-900">
            {row.name}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {row.code}
          </p>
        </div>
      ),
    },
    {
      key: "price",
      header: "Price (INR)",
      render: row => (
        <div>
          <p className="font-medium">
            {row.price.toLocaleString("en-IN", {
              style: "currency",
              currency: "INR",
            })}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {row.billingCycle}
          </p>
        </div>
      ),
    },
    {
      key: "studentLimit",
      header: "Student Limit",
      render: row => row.studentLimit.toLocaleString("en-IN"),
    },
    {
      key: "staffLimit",
      header: "Staff Limit",
      render: row => row.staffLimit.toLocaleString("en-IN"),
    },
    {
      key: "features",
      header: "Features",
      render: row =>
        `${row.featureCodes.length}/${productFeatures.length}`,
    },
    {
      key: "status",
      header: "Status",
      render: row => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      render: row => (
        <ActionButtons
          onView={() => openRecord(row, "view")}
          onEdit={() => openRecord(row, "edit")}
        />
      ),
    },
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription Plans"
        description="Manage ERP pricing plans and included modules."
        actions={
          <button
            type="button"
            className={primary}
            onClick={openAdd}
          >
            <Plus size={18} />
            Add Plan
          </button>
        }
      />
      <p className="text-xs text-gray-500">
        Demonstration plans and pricing only.
        Actual billing and access are not affected.
      </p>
      {message && (
        <div role="status"
          className="flex justify-between gap-3 rounded-lg
            border border-green-200 bg-white p-3
            text-sm text-green-700">
          {message}
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setMessage("")}
          >
            <X size={16} />
          </button>
        </div>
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
            Subscription Plan List
          </h2>
          <div className="flex flex-col gap-3
            sm:flex-row sm:flex-wrap sm:items-center">
            <div className="w-full sm:max-w-xs">
              <SearchBar
                value={search}
                placeholder="Search subscription plans..."
                onChange={value => {
                  setSearch(value);
                  setPage(1);
                }}
              />
            </div>
            <FilterSelect
              value={status}
              options={["Active", "Inactive", "Draft"]}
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
                <p className="py-8 text-center text-sm text-gray-500">
                  No subscription plans found.
                </p>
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
      {mode && (
        <div className="fixed inset-0 z-[100] flex
          items-center justify-center bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-title"
            onKeyDown={event => {
              if (event.key === "Escape") close();
            }}
            className="max-h-[90vh] w-full max-w-3xl
              overflow-y-auto rounded-xl bg-white shadow-lg"
          >
            <div className="flex items-center justify-between
              border-b border-gray-200 px-6 py-4">
              <h2 id="plan-title"
                className="text-lg font-semibold text-gray-900">
                {mode === "add"
                  ? "Add Subscription Plan"
                  : mode === "edit"
                  ? "Edit Subscription Plan"
                  : "Subscription Plan Details"}
              </h2>
              <button
                type="button"
                autoFocus
                aria-label="Close dialog"
                onClick={close}
                className="rounded-md p-2 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={save}>
              <fieldset
                disabled={mode === "view"}
                className="space-y-5 p-6"
              >
                <div className="grid grid-cols-1
                  gap-5 sm:grid-cols-2">
                  <label className="text-sm font-medium text-gray-700">
                    Plan Name *
                    <input
                      required
                      maxLength={100}
                      value={form.name}
                      className={field}
                      onChange={e => update("name", e.target.value)}
                    />
                  </label>
                  <label className="text-sm font-medium text-gray-700">
                    Plan Code *
                    <input
                      required
                      readOnly={mode === "edit"}
                      maxLength={20}
                      value={form.code}
                      className={field}
                      onChange={e =>
                        update("code", e.target.value.toUpperCase())
                      }
                    />
                  </label>
                  <label className="text-sm font-medium text-gray-700">
                    Price (INR) *
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={Number.isNaN(form.price) ? "" : form.price}
                      className={field}
                      onChange={e =>
                        update("price", e.target.valueAsNumber)
                      }
                    />
                  </label>
                  <label className="text-sm font-medium text-gray-700">
                    Billing Cycle
                    <select
                      value={form.billingCycle}
                      className={field}
                      onChange={e =>
                        update(
                          "billingCycle",
                          e.target.value as BillingCycle
                        )
                      }
                    >
                      {billingCycles.map(cycle => (
                        <option key={cycle} value={cycle}>
                          {cycle}
                        </option>
                      ))}
                    </select>
                  </label>
                  {([
                    ["studentLimit", "Student Limit"],
                    ["staffLimit", "Staff Limit"],
                  ] as const).map(([key, label]) => (
                    <label key={key}
                      className="text-sm font-medium text-gray-700">
                      {label} *
                      <input
                        required
                        type="number"
                        min="1"
                        step="1"
                        value={Number.isNaN(form[key]) ? "" : form[key]}
                        className={field}
                        onChange={e =>
                          update(key, e.target.valueAsNumber)
                        }
                      />
                    </label>
                  ))}
                  <label className="text-sm font-medium text-gray-700">
                    Status
                    <select
                      value={form.status}
                      className={field}
                      onChange={e =>
                        update("status", e.target.value as PlanStatus)
                      }
                    >
                      {["Draft", "Active", "Inactive"].map(value => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="block text-sm font-medium text-gray-700">
                  Description
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={form.description}
                    className={field}
                    onChange={e =>
                      update("description", e.target.value)
                    }
                  />
                </label>
                <div className="flex justify-between
                  border-b border-gray-200 pb-3">
                  <h3 className="font-semibold text-gray-900">
                    Included Features
                  </h3>
                  <span className="text-sm text-gray-500">
                    {form.featureCodes.length} selected
                  </span>
                </div>
                {Array.from(new Set(
                  productFeatures.map(feature => feature.category)
                )).map(category => (
                  <section
                    key={category}
                    className="overflow-hidden rounded-lg border border-gray-200"
                  >
                    <h4 className="bg-gray-50 px-4 py-3
                      text-sm font-semibold text-gray-700">
                      {category}
                    </h4>
                    <div className="grid grid-cols-1
                      gap-3 p-4 sm:grid-cols-2">
                      {productFeatures
                        .filter(feature => feature.category === category)
                        .map(feature => (
                          <label
                            key={feature.code}
                            className="flex items-center gap-2
                              text-sm text-gray-700"
                          >
                            <input
                              type="checkbox"
                              checked={form.featureCodes.includes(feature.code)}
                              disabled={
                                feature.isCore ||
                                !feature.isAvailable
                              }
                              onChange={() =>
                                toggleFeature(feature.code)
                              }
                              className="h-4 w-4 accent-[#27348b]"
                            />
                            {feature.name}
                            {feature.isCore && (
                              <Lock size={13}
                                className="text-gray-400" />
                            )}
                            {!feature.isAvailable && (
                              <span className="text-xs text-gray-400">
                                Coming Soon
                              </span>
                            )}
                          </label>
                        ))}
                    </div>
                  </section>
                ))}
              </fieldset>
              {error && (
                <p role="alert"
                  className="mx-6 mb-4 text-sm text-red-600">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap justify-end
                gap-3 border-t border-gray-200 px-6 py-4">
                <button
                  type="button"
                  className={secondary}
                  onClick={close}
                >
                  {mode === "view" ? "Close" : "Cancel"}
                </button>
                {mode === "view" ? (
                  <button
                    type="button"
                    className={primary}
                    onClick={() => {
                      if (selected) openRecord(selected, "edit");
                    }}
                  >
                    Edit Plan
                  </button>
                ) : (
                  <button type="submit" className={primary}>
                    Save Plan
                  </button>
                )}
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}