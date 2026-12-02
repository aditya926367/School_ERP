import { useState } from "react";
import type { FormEvent } from "react";

import {
  Building2,
  School,
  CheckCircle2,
  XCircle,
  Plus,
  Search,
  Eye,
  Pencil,
  Power,
  X,
  ChevronLeft,
  ChevronRight,
  Mail,
  Phone,
  MapPin,
  UserRound,
  Info,
} from "lucide-react";

// ================= TYPES =================

type OrganizationStatus = "Active" | "Inactive";

type OrganizationType =
  | "Individual Owner"
  | "Educational Trust"
  | "Society"
  | "Private Company"
  | "Education Group"
  | "Other";

interface Organization {
  id: string;
  name: string;
  type: OrganizationType;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  totalSchools: number;
  status: OrganizationStatus;
  createdAt: string;
}

interface OrganizationForm {
  name: string;
  type: OrganizationType | "";
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
}

// ================= CONSTANTS =================

const PAGE_SIZE = 10;

// Available organization categories
const organizationTypes: OrganizationType[] = [
  "Individual Owner",
  "Educational Trust",
  "Society",
  "Private Company",
  "Education Group",
  "Other",
];

// Empty form — no business records
const initialForm: OrganizationForm = {
  name: "",
  type: "",
  contactPerson: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
};

// ================= STYLES =================

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#27348b] focus:ring-2 focus:ring-blue-100";

const labelClass =
  "mb-1.5 block text-sm font-medium text-slate-700";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e296f] disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

// ================= MAIN COMPONENT =================

export default function Organizations() {

  // ================= DATA STATE =================

  // Future backend response will populate this state.
  const [organizations] = useState<Organization[] | null>(
    null
  );

  const records = organizations ?? [];

  // ================= UI STATES =================

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] = useState("All");

  const [currentPage, setCurrentPage] = useState(1);

  const [showForm, setShowForm] = useState(false);

  const [editingOrganization, setEditingOrganization] =
    useState<Organization | null>(null);

  const [viewOrganization, setViewOrganization] =
    useState<Organization | null>(null);

  const [statusOrganization, setStatusOrganization] =
    useState<Organization | null>(null);

  // ================= FORM STATES =================

  const [form, setForm] =
    useState<OrganizationForm>(initialForm);

  const [errors, setErrors] = useState<
    Partial<Record<keyof OrganizationForm, string>>
  >({});

  const [formMessage, setFormMessage] = useState("");

  // ================= SUMMARY STATISTICS =================

  const stats = [
    {
      title: "Total Organizations",
      value: organizations?.length,
      description: "Registered organizations",
      icon: Building2,
      background: "bg-blue-50",
      color: "text-blue-600",
    },
    {
      title: "Active Organizations",
      value: organizations?.filter(
        (organization) => organization.status === "Active"
      ).length,
      description: "Currently active organizations",
      icon: CheckCircle2,
      background: "bg-emerald-50",
      color: "text-emerald-600",
    },
    {
      title: "Inactive Organizations",
      value: organizations?.filter(
        (organization) => organization.status === "Inactive"
      ).length,
      description: "Currently inactive organizations",
      icon: XCircle,
      background: "bg-red-50",
      color: "text-red-600",
    },
    {
      title: "Associated Schools",
      value: organizations?.reduce(
        (total, organization) =>
          total + organization.totalSchools,
        0
      ),
      description: "Schools under organizations",
      icon: School,
      background: "bg-indigo-50",
      color: "text-indigo-600",
    },
  ];

  // ================= SEARCH AND FILTER =================

  const filteredOrganizations = records.filter(
    (organization) => {
      const keyword = search.trim().toLowerCase();

      const matchesSearch = [
        organization.name,
        organization.type,
        organization.contactPerson,
        organization.email,
        organization.phone,
        organization.city,
        organization.state,
      ].some((value) =>
        value.toLowerCase().includes(keyword)
      );

      const matchesStatus =
        statusFilter === "All" ||
        organization.status === statusFilter;

      return matchesSearch && matchesStatus;
    }
  );

  // ================= PAGINATION =================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredOrganizations.length / PAGE_SIZE)
  );

  const safePage = Math.min(currentPage, totalPages);

  const startIndex = (safePage - 1) * PAGE_SIZE;

  const visibleOrganizations =
    filteredOrganizations.slice(
      startIndex,
      startIndex + PAGE_SIZE
    );

  // ================= FORM HANDLERS =================

  function updateField<K extends keyof OrganizationForm>(
    field: K,
    value: OrganizationForm[K]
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
    setEditingOrganization(null);
    setForm({ ...initialForm });
    setErrors({});
    setFormMessage("");
    setShowForm(true);
  }

  function openEditForm(organization: Organization) {
    setEditingOrganization(organization);

    setForm({
      name: organization.name,
      type: organization.type,
      contactPerson: organization.contactPerson,
      email: organization.email,
      phone: organization.phone,
      address: organization.address,
      city: organization.city,
      state: organization.state,
      pincode: organization.pincode,
    });

    setErrors({});
    setFormMessage("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingOrganization(null);
    setForm({ ...initialForm });
    setErrors({});
    setFormMessage("");
  }

  // ================= FORM VALIDATION =================

  function validateForm() {
    const newErrors: Partial<
      Record<keyof OrganizationForm, string>
    > = {};

    if (!form.name.trim()) {
      newErrors.name =
        "Organization name is required.";
    }

    if (!form.type) {
      newErrors.type =
        "Select an organization type.";
    }

    if (!form.contactPerson.trim()) {
      newErrors.contactPerson =
        "Contact person is required.";
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        form.email.trim()
      )
    ) {
      newErrors.email =
        "Enter a valid email address.";
    }

    if (!/^[6-9]\d{9}$/.test(form.phone.trim())) {
      newErrors.phone =
        "Enter a valid 10-digit Indian mobile number.";
    }

    if (!form.address.trim()) {
      newErrors.address =
        "Address is required.";
    }

    if (!form.city.trim()) {
      newErrors.city =
        "City is required.";
    }

    if (!form.state.trim()) {
      newErrors.state =
        "State is required.";
    }

    if (!/^[1-9]\d{5}$/.test(form.pincode.trim())) {
      newErrors.pincode =
        "Enter a valid 6-digit PIN code.";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  }

  // ================= FORM REVIEW =================

  function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!validateForm()) return;

    // Future integration:
    // Create or update organization through backend API.

    setFormMessage(
      "Form validation passed. Backend integration is required to save this organization."
    );
  }

  // ================= HELPERS =================

  function formatDate(value: string) {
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

  function getStatusClass(status: OrganizationStatus) {
    return status === "Active"
      ? "bg-emerald-50 text-emerald-700"
      : "bg-red-50 text-red-700";
  }

  // ================= PAGE UI =================

  return (
    <div className="space-y-6">

      {/* ================= PAGE HEADER ================= */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Organizations
          </h1>

          <p className="mt-1 text-sm text-slate-500 sm:text-base">
            Manage school owners, educational trusts
            and client organizations.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          className={primaryButton}
        >
          <Plus size={19} />
          Add Organization
        </button>

      </div>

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

      {/* ================= ORGANIZATION DIRECTORY ================= */}

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">

        {/* DIRECTORY HEADER */}

        <div className="border-b border-gray-100 p-5 sm:p-6">

          <h2 className="text-lg font-bold text-slate-900">
            Organization Directory
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            View and manage registered organizations.
          </p>

          {/* SEARCH AND FILTERS */}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">

            <div className="relative flex-1">

              <Search
                size={19}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search organizations..."
                aria-label="Search organizations"
                className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#27348b]"
              />

            </div>

            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by status"
              className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-[#27348b] sm:w-44"
            >

              <option value="All">All Status</option>

              <option value="Active">Active</option>

              <option value="Inactive">Inactive</option>

            </select>

          </div>

        </div>

        {/* ================= TABLE ================= */}

        <div className="overflow-x-auto">

          <table className="w-full min-w-[1100px] text-left text-sm">

            <thead className="bg-slate-50 text-slate-600">

              <tr>
                {[
                  "Organization",
                  "Organization Type",
                  "Contact Person",
                  "Email",
                  "Phone",
                  "Schools",
                  "Status",
                  "Actions",
                ].map((heading) => (
                  <th
                    key={heading}
                    className="whitespace-nowrap px-5 py-4 font-semibold"
                  >
                    {heading}
                  </th>
                ))}
              </tr>

            </thead>

            <tbody className="divide-y divide-gray-100">

              {visibleOrganizations.length > 0 ? (

                visibleOrganizations.map((organization) => (

                  <tr
                    key={organization.id}
                    className="transition hover:bg-slate-50"
                  >

                    {/* ORGANIZATION */}

                    <td className="px-5 py-4">

                      <div className="flex items-center gap-3">

                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#27348b]">
                          <Building2 size={22} />
                        </div>

                        <div>
                          <p className="font-semibold text-slate-900">
                            {organization.name}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {organization.city},{" "}
                            {organization.state}
                          </p>
                        </div>

                      </div>

                    </td>

                    {/* ORGANIZATION TYPE */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      {organization.type}
                    </td>

                    {/* CONTACT PERSON */}

                    <td className="px-5 py-4 text-slate-700">
                      {organization.contactPerson}
                    </td>

                    {/* EMAIL */}

                    <td className="px-5 py-4 text-slate-600">
                      {organization.email}
                    </td>

                    {/* PHONE */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      {organization.phone}
                    </td>

                    {/* ASSOCIATED SCHOOLS */}

                    <td className="px-5 py-4">

                      <span className="rounded-lg bg-blue-50 px-3 py-1.5 font-semibold text-blue-700">
                        {organization.totalSchools}
                      </span>

                    </td>

                    {/* STATUS */}

                    <td className="px-5 py-4">

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusClass(
                          organization.status
                        )}`}
                      >
                        {organization.status}
                      </span>

                    </td>

                    {/* ACTIONS */}

                    <td className="px-5 py-4">

                      <div className="flex items-center gap-2">

                        <button
                          type="button"
                          title="View Details"
                          aria-label="View organization details"
                          onClick={() =>
                            setViewOrganization(organization)
                          }
                          className="rounded-lg bg-blue-50 p-2 text-blue-600 transition hover:bg-blue-100"
                        >
                          <Eye size={17} />
                        </button>

                        <button
                          type="button"
                          title="Edit Organization"
                          aria-label="Edit organization"
                          onClick={() =>
                            openEditForm(organization)
                          }
                          className="rounded-lg bg-amber-50 p-2 text-amber-600 transition hover:bg-amber-100"
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          type="button"
                          title={
                            organization.status === "Active"
                              ? "Deactivate"
                              : "Activate"
                          }
                          aria-label="Change organization status"
                          onClick={() =>
                            setStatusOrganization(organization)
                          }
                          className={`rounded-lg p-2 transition ${
                            organization.status === "Active"
                              ? "bg-red-50 text-red-600 hover:bg-red-100"
                              : "bg-green-50 text-green-600 hover:bg-green-100"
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

                  <td colSpan={8} className="px-6 py-16">

                    <div className="flex flex-col items-center justify-center text-center">

                      <div className="mb-4 rounded-full bg-slate-100 p-5">

                        <Building2
                          size={34}
                          className="text-slate-400"
                        />

                      </div>

                      <h3 className="font-semibold text-slate-800">

                        {organizations === null
                          ? "Organization data unavailable"
                          : "No organizations found"}

                      </h3>

                      <p className="mt-1 text-sm text-slate-500">

                        {organizations === null
                          ? "Organization records will appear after backend integration."
                          : search || statusFilter !== "All"
                          ? "Try changing your search or filters."
                          : "Register your first organization."}

                      </p>

                      <button
                        type="button"
                        onClick={openAddForm}
                        className={`${primaryButton} mt-5`}
                      >
                        <Plus size={17} />
                        Add Organization
                      </button>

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

            {organizations === null
              ? "Records unavailable"
              : `Showing ${
                  filteredOrganizations.length
                    ? startIndex + 1
                    : 0
                } to ${Math.min(
                  startIndex + PAGE_SIZE,
                  filteredOrganizations.length
                )} of ${
                  filteredOrganizations.length
                } organizations`}

          </p>

          <div className="flex items-center gap-2">

            <button
              type="button"
              disabled={
                organizations === null || safePage <= 1
              }
              onClick={() =>
                setCurrentPage(safePage - 1)
              }
              aria-label="Previous page"
              className="rounded-lg border border-gray-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={19} />
            </button>

            <span className="px-3 text-sm font-medium text-slate-700">
              {organizations === null
                ? "—"
                : `${safePage} / ${totalPages}`}
            </span>

            <button
              type="button"
              disabled={
                organizations === null ||
                safePage >= totalPages
              }
              onClick={() =>
                setCurrentPage(safePage + 1)
              }
              aria-label="Next page"
              className="rounded-lg border border-gray-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={19} />
            </button>

          </div>

        </div>

      </section>

      {/* ================= ADD / EDIT ORGANIZATION MODAL ================= */}

      {showForm && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="organization-form-title"
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
          >

            {/* MODAL HEADER */}

            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-5">

              <div>

                <h2
                  id="organization-form-title"
                  className="text-xl font-bold text-slate-900"
                >
                  {editingOrganization
                    ? "Edit Organization"
                    : "Add Organization"}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Enter organization and contact information.
                </p>

              </div>

              <button
                type="button"
                onClick={closeForm}
                aria-label="Close organization form"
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

                {/* BACKEND INTEGRATION NOTICE */}

                {formMessage && (

                  <div
                    role="status"
                    className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800"
                  >

                    <Info size={19} className="shrink-0" />

                    <p>{formMessage}</p>

                  </div>

                )}

                {/* ================= ORGANIZATION INFORMATION ================= */}

                <div>

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">

                    <Building2 size={19} />

                    Organization Information

                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                    {/* ORGANIZATION NAME */}

                    <div>

                      <label
                        htmlFor="organization-name"
                        className={labelClass}
                      >
                        Organization Name *
                      </label>

                      <input
                        id="organization-name"
                        type="text"
                        value={form.name}
                        required
                        className={inputClass}
                        placeholder="Enter organization name"
                        onChange={(event) =>
                          updateField("name", event.target.value)
                        }
                      />

                      {errors.name && (
                        <p className="mt-1 text-xs text-red-600">
                          {errors.name}
                        </p>
                      )}

                    </div>

                    {/* ORGANIZATION TYPE */}

                    <div>

                      <label
                        htmlFor="organization-type"
                        className={labelClass}
                      >
                        Organization Type *
                      </label>

                      <select
                        id="organization-type"
                        value={form.type}
                        required
                        className={inputClass}
                        onChange={(event) =>
                          updateField(
                            "type",
                            event.target.value as
                              | OrganizationType
                              | ""
                          )
                        }
                      >

                        <option value="">
                          Select organization type
                        </option>

                        {organizationTypes.map((type) => (

                          <option key={type} value={type}>
                            {type}
                          </option>

                        ))}

                      </select>

                      {errors.type && (
                        <p className="mt-1 text-xs text-red-600">
                          {errors.type}
                        </p>
                      )}

                    </div>

                  </div>

                </div>

                {/* ================= CONTACT INFORMATION ================= */}

                <div>

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">

                    <UserRound size={19} />

                    Contact Information

                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                    {/* CONTACT PERSON */}

                    <div>

                      <label
                        htmlFor="contact-person"
                        className={labelClass}
                      >
                        Contact Person *
                      </label>

                      <input
                        id="contact-person"
                        type="text"
                        value={form.contactPerson}
                        required
                        className={inputClass}
                        placeholder="Enter contact person name"
                        onChange={(event) =>
                          updateField(
                            "contactPerson",
                            event.target.value
                          )
                        }
                      />

                      {errors.contactPerson && (
                        <p className="mt-1 text-xs text-red-600">
                          {errors.contactPerson}
                        </p>
                      )}

                    </div>

                    {/* EMAIL */}

                    <div>

                      <label
                        htmlFor="organization-email"
                        className={labelClass}
                      >
                        Email Address *
                      </label>

                      <input
                        id="organization-email"
                        type="email"
                        value={form.email}
                        required
                        className={inputClass}
                        placeholder="Enter email address"
                        onChange={(event) =>
                          updateField(
                            "email",
                            event.target.value
                          )
                        }
                      />

                      {errors.email && (
                        <p className="mt-1 text-xs text-red-600">
                          {errors.email}
                        </p>
                      )}

                    </div>

                    {/* PHONE */}

                    <div>

                      <label
                        htmlFor="organization-phone"
                        className={labelClass}
                      >
                        Mobile Number *
                      </label>

                      <input
                        id="organization-phone"
                        type="tel"
                        maxLength={10}
                        value={form.phone}
                        required
                        className={inputClass}
                        placeholder="Enter mobile number"
                        onChange={(event) =>
                          updateField(
                            "phone",
                            event.target.value.replace(
                              /\D/g,
                              ""
                            )
                          )
                        }
                      />

                      {errors.phone && (
                        <p className="mt-1 text-xs text-red-600">
                          {errors.phone}
                        </p>
                      )}

                    </div>

                  </div>

                </div>

                {/* ================= ADDRESS INFORMATION ================= */}

                <div>

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">

                    <MapPin size={19} />

                    Address Information

                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                    {/* ADDRESS */}

                    <div className="sm:col-span-2">

                      <label
                        htmlFor="organization-address"
                        className={labelClass}
                      >
                        Complete Address *
                      </label>

                      <textarea
                        id="organization-address"
                        rows={3}
                        value={form.address}
                        required
                        className={inputClass}
                        placeholder="Enter complete address"
                        onChange={(event) =>
                          updateField(
                            "address",
                            event.target.value
                          )
                        }
                      />

                      {errors.address && (
                        <p className="mt-1 text-xs text-red-600">
                          {errors.address}
                        </p>
                      )}

                    </div>

                    {/* CITY */}

                    <div>

                      <label
                        htmlFor="organization-city"
                        className={labelClass}
                      >
                        City *
                      </label>

                      <input
                        id="organization-city"
                        value={form.city}
                        required
                        className={inputClass}
                        placeholder="Enter city"
                        onChange={(event) =>
                          updateField(
                            "city",
                            event.target.value
                          )
                        }
                      />

                      {errors.city && (
                        <p className="mt-1 text-xs text-red-600">
                          {errors.city}
                        </p>
                      )}

                    </div>

                    {/* STATE */}

                    <div>

                      <label
                        htmlFor="organization-state"
                        className={labelClass}
                      >
                        State *
                      </label>

                      <input
                        id="organization-state"
                        value={form.state}
                        required
                        className={inputClass}
                        placeholder="Enter state"
                        onChange={(event) =>
                          updateField(
                            "state",
                            event.target.value
                          )
                        }
                      />

                      {errors.state && (
                        <p className="mt-1 text-xs text-red-600">
                          {errors.state}
                        </p>
                      )}

                    </div>

                    {/* PIN CODE */}

                    <div>

                      <label
                        htmlFor="organization-pincode"
                        className={labelClass}
                      >
                        PIN Code *
                      </label>

                      <input
                        id="organization-pincode"
                        value={form.pincode}
                        maxLength={6}
                        inputMode="numeric"
                        required
                        className={inputClass}
                        placeholder="Enter PIN code"
                        onChange={(event) =>
                          updateField(
                            "pincode",
                            event.target.value.replace(
                              /\D/g,
                              ""
                            )
                          )
                        }
                      />

                      {errors.pincode && (
                        <p className="mt-1 text-xs text-red-600">
                          {errors.pincode}
                        </p>
                      )}

                    </div>

                  </div>

                </div>

              </div>

              {/* ================= FORM FOOTER ================= */}

              <div className="flex flex-wrap justify-end gap-3 border-t border-gray-200 bg-slate-50 px-6 py-4">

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
                  Validate Form
                </button>

                <button
                  type="button"
                  disabled
                  title="Available after backend integration"
                  className={primaryButton}
                >

                  {editingOrganization
                    ? "Save Changes"
                    : "Create Organization"}

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {/* ================= VIEW ORGANIZATION MODAL ================= */}

      {viewOrganization && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Organization details"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl"
          >

            {/* MODAL HEADER */}

            <div className="flex items-center justify-between border-b border-gray-200 p-6">

              <h2 className="text-xl font-bold text-slate-900">
                Organization Details
              </h2>

              <button
                type="button"
                onClick={() => setViewOrganization(null)}
                aria-label="Close organization details"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={22} />
              </button>

            </div>

            <div className="space-y-6 p-6">

              {/* ORGANIZATION PROFILE */}

              <div className="flex items-center gap-4 rounded-xl bg-slate-50 p-5">

                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-[#27348b]">

                  <Building2 size={30} />

                </div>

                <div className="min-w-0 flex-1">

                  <h3 className="break-words text-lg font-bold text-slate-900">
                    {viewOrganization.name}
                  </h3>

                  <p className="mt-1 text-sm text-slate-500">
                    {viewOrganization.type}
                  </p>

                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusClass(
                    viewOrganization.status
                  )}`}
                >
                  {viewOrganization.status}
                </span>

              </div>

              {/* ORGANIZATION DETAILS */}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                {[
                  {
                    label: "Contact Person",
                    value: viewOrganization.contactPerson,
                    icon: UserRound,
                  },
                  {
                    label: "Email Address",
                    value: viewOrganization.email,
                    icon: Mail,
                  },
                  {
                    label: "Mobile Number",
                    value: viewOrganization.phone,
                    icon: Phone,
                  },
                  {
                    label: "Associated Schools",
                    value: viewOrganization.totalSchools,
                    icon: School,
                  },
                ].map((item) => {

                  const Icon = item.icon;

                  return (

                    <div
                      key={item.label}
                      className="rounded-lg border border-gray-200 p-4"
                    >

                      <Icon
                        size={20}
                        className="mb-2 text-[#27348b]"
                      />

                      <p className="text-xs text-slate-500">
                        {item.label}
                      </p>

                      <p className="mt-1 break-words font-medium text-slate-900">
                        {item.value ?? "—"}
                      </p>

                    </div>

                  );

                })}

              </div>

              {/* ADDRESS */}

              <div className="rounded-lg border border-gray-200 p-4">

                <h3 className="flex items-center gap-2 font-semibold text-slate-800">

                  <MapPin
                    size={19}
                    className="text-[#27348b]"
                  />

                  Registered Address

                </h3>

                <p className="mt-3 text-sm leading-relaxed text-slate-600">

                  {viewOrganization.address},{" "}
                  {viewOrganization.city},{" "}
                  {viewOrganization.state} -{" "}
                  {viewOrganization.pincode}

                </p>

              </div>

              <p className="text-sm text-slate-500">

                Registered on:{" "}

                {formatDate(viewOrganization.createdAt)}

              </p>

            </div>

            {/* FOOTER */}

            <div className="flex justify-end border-t border-gray-200 px-6 py-4">

              <button
                type="button"
                onClick={() => setViewOrganization(null)}
                className={primaryButton}
              >
                Close
              </button>

            </div>

          </div>

        </div>

      )}

      {/* ================= STATUS CONFIRMATION MODAL ================= */}

      {statusOrganization && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm status change"
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
          >

            <div
              className={`mb-4 flex h-12 w-12 items-center justify-center rounded-full ${
                statusOrganization.status === "Active"
                  ? "bg-red-50 text-red-600"
                  : "bg-green-50 text-green-600"
              }`}
            >
              <Power size={25} />
            </div>

            <h2 className="text-lg font-bold text-slate-900">

              {statusOrganization.status === "Active"
                ? "Deactivate Organization?"
                : "Activate Organization?"}

            </h2>

            <p className="mt-3 text-sm leading-relaxed text-slate-600">

              Are you sure you want to change the status of{" "}

              <strong>{statusOrganization.name}</strong>?

            </p>

            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">

              Status changes will be available after
              backend integration.

            </div>

            <div className="mt-6 flex justify-end gap-3">

              <button
                type="button"
                onClick={() => setStatusOrganization(null)}
                className={secondaryButton}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled
                className={`rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                  statusOrganization.status === "Active"
                    ? "bg-red-600"
                    : "bg-green-600"
                }`}
              >

                {statusOrganization.status === "Active"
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