import { useState } from "react";
import type { FormEvent } from "react";

import {
  ClipboardList,
  CheckCircle2,
  XCircle,
  School,
  Plus,
  Search,
  Eye,
  Pencil,
  Power,
  X,
  IndianRupee,
  Users,
  CalendarDays,
  Layers,
  Info,
  ChevronLeft,
  ChevronRight,
  Package,
  Save,
  Trash2,
} from "lucide-react";

// =====================================================
// TYPES
// =====================================================

type PlanStatus = "Active" | "Inactive";

type PricingModel =
  | "Fixed Pricing"
  | "Per Student";

type BillingCycle =
  | "Monthly"
  | "Quarterly"
  | "Half-Yearly"
  | "Yearly";

interface SubscriptionPlan {
  id: string;
  name: string;
  code: string;
  description: string;
  pricingModel: PricingModel;
  billingCycle: BillingCycle;
  price: number;
  setupFee: number;
  studentLimit: number | null;
  features: string[];
  assignedSchools: number;
  status: PlanStatus;
  createdAt: string;
}

interface PlanForm {
  name: string;
  code: string;
  description: string;
  pricingModel: PricingModel | "";
  billingCycle: BillingCycle | "";
  price: string;
  setupFee: string;
  studentLimit: string;
  unlimitedStudents: boolean;
  features: string[];
}

// =====================================================
// CONFIGURATION
// =====================================================

const PAGE_SIZE = 10;

const pricingModels: PricingModel[] = [
  "Fixed Pricing",
  "Per Student",
];

const billingCycles: BillingCycle[] = [
  "Monthly",
  "Quarterly",
  "Half-Yearly",
  "Yearly",
];

// Empty form — no predefined business records.

const initialForm: PlanForm = {
  name: "",
  code: "",
  description: "",
  pricingModel: "",
  billingCycle: "",
  price: "",
  setupFee: "",
  studentLimit: "",
  unlimitedStudents: false,
  features: [],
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

function formatCurrency(
  amount?: number | null
) {
  if (amount === undefined || amount === null) {
    return "—";
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value?: string) {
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

function StatusBadge({
  status,
}: {
  status: PlanStatus;
}) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${
        status === "Active"
          ? "bg-emerald-50 text-emerald-700"
          : "bg-red-50 text-red-700"
      }`}
    >
      {status}
    </span>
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

export default function SubscriptionPlans() {

  // ===================================================
  // SERVER DATA STATE
  // ===================================================

  // Future backend response will populate this state.
  // null means subscription plan data is unavailable.

  const [plans] =
    useState<SubscriptionPlan[] | null>(null);

  const records = plans ?? [];

  // ===================================================
  // FILTER STATES
  // ===================================================

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] =
    useState("All");

  const [pricingFilter, setPricingFilter] =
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

  const [editingPlan, setEditingPlan] =
    useState<SubscriptionPlan | null>(null);

  const [viewPlan, setViewPlan] =
    useState<SubscriptionPlan | null>(null);

  const [statusPlan, setStatusPlan] =
    useState<SubscriptionPlan | null>(null);

  // ===================================================
  // FORM STATES
  // ===================================================

  const [form, setForm] =
    useState<PlanForm>(initialForm);

  const [errors, setErrors] = useState<
    Partial<Record<keyof PlanForm, string>>
  >({});

  const [formMessage, setFormMessage] =
    useState("");

  const [featureInput, setFeatureInput] =
    useState("");

  const [featureError, setFeatureError] =
    useState("");

  // ===================================================
  // SUMMARY STATISTICS
  // ===================================================

  const stats = [
    {
      title: "Total Plans",
      value: plans?.length,
      description: "Registered subscription plans",
      icon: ClipboardList,
      background: "bg-blue-50",
      color: "text-blue-600",
    },
    {
      title: "Active Plans",
      value: plans?.filter(
        (plan) => plan.status === "Active"
      ).length,
      description: "Available subscription plans",
      icon: CheckCircle2,
      background: "bg-emerald-50",
      color: "text-emerald-600",
    },
    {
      title: "Inactive Plans",
      value: plans?.filter(
        (plan) => plan.status === "Inactive"
      ).length,
      description: "Unavailable for new subscriptions",
      icon: XCircle,
      background: "bg-red-50",
      color: "text-red-600",
    },
    {
      title: "School Plan Assignments",
      value: plans?.reduce(
        (total, plan) =>
          total + plan.assignedSchools,
        0
      ),
      description: "Schools assigned to plans",
      icon: School,
      background: "bg-indigo-50",
      color: "text-indigo-600",
    },
  ];

  // ===================================================
  // SEARCH AND FILTERS
  // ===================================================

  const filteredPlans = records.filter((plan) => {

    const keyword = search.trim().toLowerCase();

    const matchesSearch = [
      plan.name,
      plan.code,
      plan.description,
      plan.pricingModel,
      plan.billingCycle,
    ].some((value) =>
      (value ?? "").toLowerCase().includes(keyword)
    );

    const matchesStatus =
      statusFilter === "All" ||
      plan.status === statusFilter;

    const matchesPricing =
      pricingFilter === "All" ||
      plan.pricingModel === pricingFilter;

    const matchesBilling =
      billingFilter === "All" ||
      plan.billingCycle === billingFilter;

    return (
      matchesSearch &&
      matchesStatus &&
      matchesPricing &&
      matchesBilling
    );
  });

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredPlans.length / PAGE_SIZE)
  );

  const safePage = Math.min(
    currentPage,
    totalPages
  );

  const startIndex =
    (safePage - 1) * PAGE_SIZE;

  const visiblePlans = filteredPlans.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  const hasFilters =
    search.trim() !== "" ||
    statusFilter !== "All" ||
    pricingFilter !== "All" ||
    billingFilter !== "All";

  function resetFilters() {
    setSearch("");
    setStatusFilter("All");
    setPricingFilter("All");
    setBillingFilter("All");
    setCurrentPage(1);
  }

  // ===================================================
  // FORM HANDLERS
  // ===================================================

  function updateField<K extends keyof PlanForm>(
    field: K,
    value: PlanForm[K]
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
    setEditingPlan(null);
    setForm({
      ...initialForm,
      features: [],
    });
    setErrors({});
    setFeatureInput("");
    setFeatureError("");
    setFormMessage("");
    setShowForm(true);
  }

  function openEditForm(plan: SubscriptionPlan) {
    setEditingPlan(plan);

    setForm({
      name: plan.name,
      code: plan.code,
      description: plan.description,
      pricingModel: plan.pricingModel,
      billingCycle: plan.billingCycle,
      price: String(plan.price),
      setupFee: String(plan.setupFee),
      studentLimit:
        plan.studentLimit === null
          ? ""
          : String(plan.studentLimit),
      unlimitedStudents:
        plan.studentLimit === null,
      features: [...plan.features],
    });

    setErrors({});
    setFeatureInput("");
    setFeatureError("");
    setFormMessage("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingPlan(null);

    setForm({
      ...initialForm,
      features: [],
    });

    setErrors({});
    setFeatureInput("");
    setFeatureError("");
    setFormMessage("");
  }

  // ===================================================
  // PLAN FEATURES MANAGEMENT
  // ===================================================

  function addFeature() {

    const feature = featureInput.trim();

    if (!feature) {
      setFeatureError("Enter a plan feature.");
      return;
    }

    if (
      form.features.some(
        (item) =>
          item.toLowerCase() === feature.toLowerCase()
      )
    ) {
      setFeatureError(
        "This feature has already been added."
      );
      return;
    }

    updateField("features", [
      ...form.features,
      feature,
    ]);

    setFeatureInput("");
    setFeatureError("");
  }

  function removeFeature(index: number) {

    updateField(
      "features",
      form.features.filter(
        (_, featureIndex) => featureIndex !== index
      )
    );

  }

  // ===================================================
  // FORM VALIDATION
  // ===================================================

  function validateForm() {

    const newErrors: Partial<
      Record<keyof PlanForm, string>
    > = {};

    if (!form.name.trim()) {
      newErrors.name =
        "Plan name is required.";
    }

    if (
      !/^[A-Z0-9_-]{3,30}$/.test(
        form.code.trim()
      )
    ) {
      newErrors.code =
        "Use 3–30 letters, numbers, hyphens or underscores.";
    }

    if (!form.pricingModel) {
      newErrors.pricingModel =
        "Select a pricing model.";
    }

    if (!form.billingCycle) {
      newErrors.billingCycle =
        "Select a billing cycle.";
    }

    if (
      !form.price.trim() ||
      !Number.isFinite(Number(form.price)) ||
      Number(form.price) < 0 ||
      !/^\d+(\.\d{1,2})?$/.test(form.price)
    ) {
      newErrors.price =
        "Enter a valid non-negative amount with up to two decimal places.";
    }

    if (
      form.setupFee.trim() &&
      (
        !Number.isFinite(Number(form.setupFee)) ||
        Number(form.setupFee) < 0 ||
        !/^\d+(\.\d{1,2})?$/.test(form.setupFee)
      )
    ) {
      newErrors.setupFee =
        "Enter a valid non-negative setup fee.";
    }

    if (!form.unlimitedStudents) {

      const limit = Number(form.studentLimit);

      if (
        !form.studentLimit.trim() ||
        !Number.isSafeInteger(limit) ||
        limit <= 0
      ) {
        newErrors.studentLimit =
          "Enter a valid student limit.";
      }

    }

    if (form.features.length === 0) {
      newErrors.features =
        "Add at least one plan feature.";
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
    // Create or update the subscription plan.
    // The backend will generate the plan ID
    // and verify uniqueness of the plan code.

    setFormMessage(
      "Form validation passed. Saving subscription plans requires backend integration."
    );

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
            Subscription Plans
          </h1>

          <p className="mt-1 text-sm text-slate-500 sm:text-base">
            Configure ERP pricing plans, billing cycles
            and available features.
          </p>

        </div>

        <button
          type="button"
          onClick={openAddForm}
          className={primaryButton}
        >

          <Plus size={19} />

          Create Plan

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

      {/* ================= PLAN DIRECTORY ================= */}

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">

        {/* DIRECTORY HEADER */}

        <div className="border-b border-gray-100 p-5 sm:p-6">

          <h2 className="text-lg font-bold text-slate-900">
            Subscription Plan Directory
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            View and manage ERP subscription plans.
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
                aria-label="Search subscription plans"
                placeholder="Search plan name or code..."
                className={`${inputClass} pl-10`}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCurrentPage(1);
                }}
              />

            </div>

            {/* PRICING MODEL FILTER */}

            <select
              value={pricingFilter}
              aria-label="Filter by pricing model"
              className={`${inputClass} xl:w-44`}
              onChange={(event) => {
                setPricingFilter(event.target.value);
                setCurrentPage(1);
              }}
            >

              <option value="All">
                All Pricing Models
              </option>

              {pricingModels.map((model) => (

                <option key={model} value={model}>
                  {model}
                </option>

              ))}

            </select>

            {/* BILLING FILTER */}

            <select
              value={billingFilter}
              aria-label="Filter by billing cycle"
              className={`${inputClass} xl:w-40`}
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

            {/* STATUS FILTER */}

            <select
              value={statusFilter}
              aria-label="Filter by plan status"
              className={`${inputClass} xl:w-36`}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setCurrentPage(1);
              }}
            >

              <option value="All">
                All Status
              </option>

              <option value="Active">
                Active
              </option>

              <option value="Inactive">
                Inactive
              </option>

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

          <table className="w-full min-w-[1250px] text-left text-sm">

            <thead className="bg-slate-50 text-slate-600">

              <tr>

                {[
                  "Plan Name",
                  "Plan Code",
                  "Pricing Model",
                  "Price",
                  "Billing Cycle",
                  "Student Limit",
                  "Assigned Schools",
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

              {visiblePlans.length > 0 ? (

                visiblePlans.map((plan) => (

                  <tr
                    key={plan.id}
                    className="transition hover:bg-slate-50"
                  >

                    {/* PLAN NAME */}

                    <td className="px-5 py-4">

                      <div className="flex min-w-[180px] items-center gap-3">

                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">

                          <Package size={22} />

                        </div>

                        <div>

                          <p className="font-semibold text-slate-900">
                            {plan.name}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">

                            {plan.features.length} features

                          </p>

                        </div>

                      </div>

                    </td>

                    {/* PLAN CODE */}

                    <td className="whitespace-nowrap px-5 py-4">

                      <span className="rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700">

                        {plan.code}

                      </span>

                    </td>

                    {/* PRICING MODEL */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">

                      {plan.pricingModel}

                    </td>

                    {/* PRICE */}

                    <td className="whitespace-nowrap px-5 py-4">

                      <p className="font-bold text-slate-900">

                        {formatCurrency(plan.price)}

                      </p>

                      <p className="mt-1 text-xs text-slate-500">

                        {plan.pricingModel === "Per Student"
                          ? "Per student / cycle"
                          : "Per school / cycle"}

                      </p>

                    </td>

                    {/* BILLING CYCLE */}

                    <td className="whitespace-nowrap px-5 py-4">

                      <span className="rounded-md bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700">

                        {plan.billingCycle}

                      </span>

                    </td>

                    {/* STUDENT LIMIT */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">

                      {plan.studentLimit === null
                        ? "Unlimited"
                        : plan.studentLimit.toLocaleString(
                            "en-IN"
                          )}

                    </td>

                    {/* ASSIGNED SCHOOLS */}

                    <td className="px-5 py-4">

                      <div className="inline-flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-1.5 font-semibold text-indigo-700">

                        <School size={15} />

                        {plan.assignedSchools}

                      </div>

                    </td>

                    {/* STATUS */}

                    <td className="px-5 py-4">

                      <StatusBadge
                        status={plan.status}
                      />

                    </td>

                    {/* ACTIONS */}

                    <td className="px-5 py-4">

                      <div className="flex items-center gap-2">

                        <button
                          type="button"
                          title="View Plan"
                          aria-label={`View ${plan.name}`}
                          onClick={() => setViewPlan(plan)}
                          className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100"
                        >

                          <Eye size={17} />

                        </button>

                        <button
                          type="button"
                          title="Edit Plan"
                          aria-label={`Edit ${plan.name}`}
                          onClick={() => openEditForm(plan)}
                          className="rounded-lg bg-amber-50 p-2 text-amber-600 hover:bg-amber-100"
                        >

                          <Pencil size={17} />

                        </button>

                        <button
                          type="button"
                          title={
                            plan.status === "Active"
                              ? "Deactivate Plan"
                              : "Activate Plan"
                          }
                          aria-label={`Change status of ${plan.name}`}
                          onClick={() => setStatusPlan(plan)}
                          className={`rounded-lg p-2 ${
                            plan.status === "Active"
                              ? "bg-red-50 text-red-600 hover:bg-red-100"
                              : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                          }`}
                        >

                          <Power size={17} />

                        </button>

                      </div>

                    </td>

                  </tr>

                ))

              ) : (

                <tr>

                  <td
                    colSpan={9}
                    className="px-6 py-16"
                  >

                    <div className="flex flex-col items-center justify-center text-center">

                      <div className="mb-4 rounded-full bg-slate-100 p-5">

                        <ClipboardList
                          size={34}
                          className="text-slate-400"
                        />

                      </div>

                      <h3 className="font-semibold text-slate-800">

                        {plans === null
                          ? "Subscription plan data unavailable"
                          : "No subscription plans found"}

                      </h3>

                      <p className="mt-1 text-sm text-slate-500">

                        {plans === null
                          ? "Subscription plans will appear after backend integration."
                          : hasFilters
                          ? "Try changing your search or filters."
                          : "Create your first ERP subscription plan."}

                      </p>

                      {hasFilters && plans !== null ? (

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

                          Create Plan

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

            {plans === null
              ? "Records unavailable"
              : `Showing ${
                  filteredPlans.length
                    ? startIndex + 1
                    : 0
                } to ${Math.min(
                  startIndex + PAGE_SIZE,
                  filteredPlans.length
                )} of ${filteredPlans.length} plans`}

          </p>

          <div className="flex items-center gap-2">

            <button
              type="button"
              disabled={
                plans === null || safePage <= 1
              }
              aria-label="Previous page"
              onClick={() =>
                setCurrentPage(safePage - 1)
              }
              className="rounded-lg border border-gray-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >

              <ChevronLeft size={19} />

            </button>

            <span className="px-3 text-sm font-medium text-slate-700">

              {plans === null
                ? "—"
                : `${safePage} / ${totalPages}`}

            </span>

            <button
              type="button"
              disabled={
                plans === null ||
                safePage >= totalPages
              }
              aria-label="Next page"
              onClick={() =>
                setCurrentPage(safePage + 1)
              }
              className="rounded-lg border border-gray-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >

              <ChevronRight size={19} />

            </button>

          </div>

        </div>

      </section>

      {/* ================================================= */}
      {/* CREATE / EDIT PLAN MODAL */}
      {/* ================================================= */}

      {showForm && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-form-title"
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
          >

            {/* MODAL HEADER */}

            <div className="flex items-center justify-between border-b border-gray-200 p-6">

              <div>

                <h2
                  id="plan-form-title"
                  className="text-xl font-bold text-slate-900"
                >

                  {editingPlan
                    ? "Edit Subscription Plan"
                    : "Create Subscription Plan"}

                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Configure plan information,
                  pricing and included features.
                </p>

              </div>

              <button
                type="button"
                onClick={closeForm}
                aria-label="Close plan form"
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

                {/* ================= PLAN INFORMATION ================= */}

                <section>

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">

                    <Package size={20} />

                    Plan Information

                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                    {/* PLAN NAME */}

                    <div>

                      <label
                        htmlFor="plan-name"
                        className={labelClass}
                      >
                        Plan Name *
                      </label>

                      <input
                        id="plan-name"
                        type="text"
                        value={form.name}
                        required
                        className={inputClass}
                        placeholder="Enter plan name"
                        onChange={(event) =>
                          updateField(
                            "name",
                            event.target.value
                          )
                        }
                      />

                      {errors.name && (

                        <p className={errorClass}>
                          {errors.name}
                        </p>

                      )}

                    </div>

                    {/* PLAN CODE */}

                    <div>

                      <label
                        htmlFor="plan-code"
                        className={labelClass}
                      >
                        Plan Code *
                      </label>

                      <input
                        id="plan-code"
                        type="text"
                        value={form.code}
                        maxLength={30}
                        required
                        className={inputClass}
                        placeholder="Enter unique plan code"
                        onChange={(event) =>
                          updateField(
                            "code",
                            event.target.value.toUpperCase()
                          )
                        }
                      />

                      {errors.code && (

                        <p className={errorClass}>
                          {errors.code}
                        </p>

                      )}

                    </div>

                    {/* DESCRIPTION */}

                    <div className="sm:col-span-2">

                      <label
                        htmlFor="plan-description"
                        className={labelClass}
                      >
                        Plan Description
                      </label>

                      <textarea
                        id="plan-description"
                        rows={3}
                        value={form.description}
                        className={inputClass}
                        placeholder="Describe the subscription plan"
                        onChange={(event) =>
                          updateField(
                            "description",
                            event.target.value
                          )
                        }
                      />

                    </div>

                  </div>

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
                        Pricing Model *
                      </label>

                      <select
                        id="pricing-model"
                        value={form.pricingModel}
                        required
                        className={inputClass}
                        onChange={(event) =>
                          updateField(
                            "pricingModel",
                            event.target.value as PricingModel | ""
                          )
                        }
                      >

                        <option value="">
                          Select pricing model
                        </option>

                        {pricingModels.map((model) => (

                          <option
                            key={model}
                            value={model}
                          >
                            {model}
                          </option>

                        ))}

                      </select>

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
                        Billing Cycle *
                      </label>

                      <select
                        id="billing-cycle"
                        value={form.billingCycle}
                        required
                        className={inputClass}
                        onChange={(event) =>
                          updateField(
                            "billingCycle",
                            event.target.value as BillingCycle | ""
                          )
                        }
                      >

                        <option value="">
                          Select billing cycle
                        </option>

                        {billingCycles.map((cycle) => (

                          <option
                            key={cycle}
                            value={cycle}
                          >
                            {cycle}
                          </option>

                        ))}

                      </select>

                      {errors.billingCycle && (

                        <p className={errorClass}>
                          {errors.billingCycle}
                        </p>

                      )}

                    </div>

                    {/* PLAN PRICE */}

                    <div>

                      <label
                        htmlFor="plan-price"
                        className={labelClass}
                      >

                        {form.pricingModel === "Per Student"
                          ? "Price Per Student / Cycle *"
                          : "Plan Price / Cycle *"}

                      </label>

                      <div className="relative">

                        <IndianRupee
                          size={17}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                        />

                        <input
                          id="plan-price"
                          type="number"
                          min="0"
                          step="0.01"
                          value={form.price}
                          required
                          placeholder="Enter amount"
                          className={`${inputClass} pl-9`}
                          onChange={(event) =>
                            updateField(
                              "price",
                              event.target.value
                            )
                          }
                        />

                      </div>

                      {errors.price && (

                        <p className={errorClass}>
                          {errors.price}
                        </p>

                      )}

                    </div>

                    {/* SETUP FEE */}

                    <div>

                      <label
                        htmlFor="setup-fee"
                        className={labelClass}
                      >
                        One-Time Setup Fee
                      </label>

                      <div className="relative">

                        <IndianRupee
                          size={17}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                        />

                        <input
                          id="setup-fee"
                          type="number"
                          min="0"
                          step="0.01"
                          value={form.setupFee}
                          placeholder="Enter setup fee"
                          className={`${inputClass} pl-9`}
                          onChange={(event) =>
                            updateField(
                              "setupFee",
                              event.target.value
                            )
                          }
                        />

                      </div>

                      {errors.setupFee && (

                        <p className={errorClass}>
                          {errors.setupFee}
                        </p>

                      )}

                    </div>

                  </div>

                  {/* PRICING MODEL INFORMATION */}

                  {form.pricingModel && (

                    <div className="mt-4 flex items-start gap-3 rounded-lg border border-blue-100 bg-blue-50 p-4">

                      <Info
                        size={19}
                        className="shrink-0 text-blue-600"
                      />

                      <p className="text-xs leading-relaxed text-blue-800">

                        {form.pricingModel === "Fixed Pricing"
                          ? "A fixed subscription amount will be charged per school for each selected billing cycle."
                          : "The subscription amount will depend on the billable student count multiplied by the price per student for each billing cycle."}

                      </p>

                    </div>

                  )}

                </section>

                {/* ================= STUDENT LIMIT ================= */}

                <section className="border-t border-gray-100 pt-6">

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">

                    <Users size={20} />

                    Student Capacity

                  </h3>

                  <div className="space-y-4">

                    <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-gray-200 bg-slate-50 p-4">

                      <input
                        type="checkbox"
                        checked={form.unlimitedStudents}
                        className="h-4 w-4 accent-[#27348b]"
                        onChange={(event) => {

                          const checked =
                            event.target.checked;

                          setForm((previous) => ({
                            ...previous,
                            unlimitedStudents: checked,
                            studentLimit: checked
                              ? ""
                              : previous.studentLimit,
                          }));

                          setErrors((previous) => ({
                            ...previous,
                            studentLimit: undefined,
                          }));

                          setFormMessage("");

                        }}
                      />

                      <div>

                        <p className="text-sm font-semibold text-slate-800">

                          Unlimited Students

                        </p>

                        <p className="mt-1 text-xs text-slate-500">

                          No maximum student limit for this plan.

                        </p>

                      </div>

                    </label>

                    {!form.unlimitedStudents && (

                      <div>

                        <label
                          htmlFor="student-limit"
                          className={labelClass}
                        >
                          Maximum Students *
                        </label>

                        <input
                          id="student-limit"
                          type="number"
                          min="1"
                          step="1"
                          value={form.studentLimit}
                          className={inputClass}
                          placeholder="Enter maximum student limit"
                          onChange={(event) =>
                            updateField(
                              "studentLimit",
                              event.target.value
                            )
                          }
                        />

                        {errors.studentLimit && (

                          <p className={errorClass}>
                            {errors.studentLimit}
                          </p>

                        )}

                      </div>

                    )}

                  </div>

                </section>

                {/* ================= PLAN FEATURES ================= */}

                <section className="border-t border-gray-100 pt-6">

                  <h3 className="mb-2 flex items-center gap-2 font-semibold text-[#27348b]">

                    <Layers size={20} />

                    Plan Features

                  </h3>

                  <p className="mb-4 text-sm text-slate-500">
                    Add the ERP services and features
                    included in this plan.
                  </p>

                  <div className="flex flex-col gap-3 sm:flex-row">

                    <input
                      type="text"
                      value={featureInput}
                      aria-label="Plan feature"
                      className={inputClass}
                      placeholder="Enter a feature"
                      onChange={(event) => {
                        setFeatureInput(event.target.value);
                        setFeatureError("");
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          addFeature();
                        }
                      }}
                    />

                    <button
                      type="button"
                      onClick={addFeature}
                      className={`${primaryButton} shrink-0`}
                    >

                      <Plus size={17} />

                      Add Feature

                    </button>

                  </div>

                  {featureError && (

                    <p className={errorClass}>
                      {featureError}
                    </p>

                  )}

                  {errors.features && (

                    <p className={errorClass}>
                      {errors.features}
                    </p>

                  )}

                  {/* FEATURES LIST */}

                  {form.features.length > 0 ? (

                    <div className="mt-4 space-y-2">

                      {form.features.map(
                        (feature, index) => (

                          <div
                            key={feature}
                            className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 p-3"
                          >

                            <div className="flex min-w-0 items-center gap-3">

                              <CheckCircle2
                                size={18}
                                className="shrink-0 text-emerald-600"
                              />

                              <span className="break-words text-sm text-slate-700">

                                {feature}

                              </span>

                            </div>

                            <button
                              type="button"
                              aria-label={`Remove ${feature}`}
                              onClick={() =>
                                removeFeature(index)
                              }
                              className="rounded-md p-2 text-red-500 hover:bg-red-50"
                            >

                              <Trash2 size={16} />

                            </button>

                          </div>

                        )
                      )}

                    </div>

                  ) : (

                    <div className="mt-4 rounded-lg border border-dashed border-gray-300 p-6 text-center">

                      <Layers
                        size={27}
                        className="mx-auto mb-2 text-slate-400"
                      />

                      <p className="text-sm text-slate-500">

                        No features added yet.

                      </p>

                    </div>

                  )}

                </section>

                {/* ================= PRICING SUMMARY ================= */}

                <section className="rounded-xl border border-indigo-100 bg-indigo-50 p-5">

                  <h3 className="mb-4 font-semibold text-[#27348b]">

                    Plan Summary

                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                    <div>

                      <p className="text-xs text-slate-500">
                        Plan Name
                      </p>

                      <p className="mt-1 font-semibold text-slate-800">

                        {form.name || "—"}

                      </p>

                    </div>

                    <div>

                      <p className="text-xs text-slate-500">
                        Billing Cycle
                      </p>

                      <p className="mt-1 font-semibold text-slate-800">

                        {form.billingCycle || "—"}

                      </p>

                    </div>

                    <div>

                      <p className="text-xs text-slate-500">
                        Subscription Price
                      </p>

                      <p className="mt-1 text-xl font-bold text-[#27348b]">

                        {form.price.trim() &&
                        Number.isFinite(Number(form.price))
                          ? formatCurrency(Number(form.price))
                          : "—"}

                      </p>

                      {form.pricingModel && (

                        <p className="mt-1 text-xs text-slate-500">

                          {form.pricingModel === "Per Student"
                            ? "Per student / cycle"
                            : "Per school / cycle"}

                        </p>

                      )}

                    </div>

                    <div>

                      <p className="text-xs text-slate-500">
                        Student Limit
                      </p>

                      <p className="mt-1 font-semibold text-slate-800">

                        {form.unlimitedStudents
                          ? "Unlimited"
                          : form.studentLimit || "—"}

                      </p>

                    </div>

                  </div>

                </section>

                {/* VALIDATION MESSAGE */}

                {formMessage && (

                  <div
                    role="status"
                    className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800"
                  >

                    <Info
                      size={19}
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

                  {editingPlan
                    ? "Save Changes"
                    : "Create Plan"}

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {/* ================================================= */}
      {/* VIEW PLAN DETAILS MODAL */}
      {/* ================================================= */}

      {viewPlan && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Subscription plan details"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl"
          >

            <div className="flex items-center justify-between border-b border-gray-200 p-6">

              <h2 className="text-xl font-bold text-slate-900">

                Subscription Plan Details

              </h2>

              <button
                type="button"
                onClick={() => setViewPlan(null)}
                aria-label="Close plan details"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >

                <X size={22} />

              </button>

            </div>

            <div className="space-y-6 p-6">

              {/* PLAN PROFILE */}

              <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-5">

                <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">

                  <Package size={32} />

                </div>

                <div className="min-w-0 flex-1">

                  <h3 className="break-words text-xl font-bold text-slate-900">

                    {viewPlan.name}

                  </h3>

                  <p className="mt-1 text-sm text-slate-500">

                    Plan Code: {viewPlan.code}

                  </p>

                </div>

                <StatusBadge
                  status={viewPlan.status}
                />

              </div>

              {/* DESCRIPTION */}

              {viewPlan.description && (

                <div>

                  <h3 className="mb-2 font-semibold text-slate-800">

                    Description

                  </h3>

                  <p className="text-sm leading-relaxed text-slate-600">

                    {viewPlan.description}

                  </p>

                </div>

              )}

              {/* PRICE CARD */}

              <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-5">

                <p className="text-sm font-medium text-indigo-700">

                  Subscription Price

                </p>

                <h3 className="mt-2 text-3xl font-bold text-[#27348b]">

                  {formatCurrency(viewPlan.price)}

                </h3>

                <p className="mt-2 text-sm text-slate-600">

                  {viewPlan.pricingModel === "Per Student"
                    ? "Per student"
                    : "Per school"}

                  {" · "}

                  {viewPlan.billingCycle}

                </p>

              </div>

              {/* PLAN DETAILS */}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                <DetailItem
                  label="Pricing Model"
                  value={viewPlan.pricingModel}
                />

                <div className="rounded-lg border border-gray-200 p-4">

                  <CalendarDays
                    size={19}
                    className="mb-2 text-[#27348b]"
                  />

                  <p className="text-xs text-slate-500">
                    Billing Cycle
                  </p>

                  <p className="mt-1 font-semibold text-slate-800">

                    {viewPlan.billingCycle}

                  </p>

                </div>

                <DetailItem
                  label="One-Time Setup Fee"
                  value={formatCurrency(
                    viewPlan.setupFee
                  )}
                />

                <DetailItem
                  label="Student Limit"
                  value={
                    viewPlan.studentLimit === null
                      ? "Unlimited"
                      : viewPlan.studentLimit
                  }
                />

                <DetailItem
                  label="Assigned Schools"
                  value={viewPlan.assignedSchools}
                />

                <DetailItem
                  label="Created On"
                  value={formatDate(
                    viewPlan.createdAt
                  )}
                />

              </div>

              {/* PLAN FEATURES */}

              <div>

                <h3 className="mb-4 flex items-center gap-2 font-semibold text-slate-800">

                  <Layers
                    size={20}
                    className="text-[#27348b]"
                  />

                  Included Features

                </h3>

                {viewPlan.features.length > 0 ? (

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                    {viewPlan.features.map((feature) => (

                      <div
                        key={feature}
                        className="flex items-start gap-3 rounded-lg border border-gray-200 p-3"
                      >

                        <CheckCircle2
                          size={18}
                          className="mt-0.5 shrink-0 text-emerald-600"
                        />

                        <p className="text-sm text-slate-700">

                          {feature}

                        </p>

                      </div>

                    ))}

                  </div>

                ) : (

                  <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">

                    No features configured.

                  </p>

                )}

              </div>

            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-gray-200 p-5">

              <button
                type="button"
                onClick={() => {

                  openEditForm(viewPlan);

                  setViewPlan(null);

                }}
                className={secondaryButton}
              >

                <Pencil size={17} />

                Edit Plan

              </button>

              <button
                type="button"
                onClick={() => setViewPlan(null)}
                className={primaryButton}
              >

                Close

              </button>

            </div>

          </div>

        </div>

      )}

      {/* ================================================= */}
      {/* STATUS CHANGE CONFIRMATION */}
      {/* ================================================= */}

      {statusPlan && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm plan status change"
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
          >

            <div
              className={`mb-4 flex h-12 w-12 items-center justify-center rounded-full ${
                statusPlan.status === "Active"
                  ? "bg-red-50 text-red-600"
                  : "bg-emerald-50 text-emerald-600"
              }`}
            >

              <Power size={25} />

            </div>

            <h2 className="text-lg font-bold text-slate-900">

              {statusPlan.status === "Active"
                ? "Deactivate Subscription Plan?"
                : "Activate Subscription Plan?"}

            </h2>

            <p className="mt-3 text-sm leading-relaxed text-slate-600">

              Are you sure you want to change the status
              of{" "}

              <strong>{statusPlan.name}</strong>?

            </p>

            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">

              Deactivating a plan should prevent new
              subscriptions from using it without
              cancelling existing subscriptions.
              This behavior will be enforced by the
              backend.

            </div>

            <div className="mt-6 flex justify-end gap-3">

              <button
                type="button"
                onClick={() => setStatusPlan(null)}
                className={secondaryButton}
              >

                Cancel

              </button>

              <button
                type="button"
                disabled
                title="Available after backend integration"
                className={`rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                  statusPlan.status === "Active"
                    ? "bg-red-600"
                    : "bg-emerald-600"
                }`}
              >

                {statusPlan.status === "Active"
                  ? "Deactivate"
                  : "Activate"}

              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  );
}