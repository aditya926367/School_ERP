import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";

import {
  ShieldCheck,
  School,
  Users,
  UserRound,
  UserCheck,
  UserX,
  Plus,
  Search,
  Eye,
  EyeOff,
  Pencil,
  Power,
  KeyRound,
  X,
  Mail,
  Phone,
  ChevronLeft,
  ChevronRight,
  Info,
  CheckCircle2,
  LockKeyhole,
} from "lucide-react";

// =====================================================
// TYPES
// =====================================================

type AdminStatus = "Active" | "Inactive";

interface SchoolOption {
  id: string;
  name: string;
  code: string;
  logo_url: string | null;
  status: "Active" | "Inactive";
}

interface SchoolAdminRecord {
  id: string;
  name: string;
  userId: string;
  email: string;
  phone: string;
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  schoolLogoUrl: string | null;
  status: AdminStatus;
  createdAt: string;
  lastLogin: string | null;
}

interface AdminForm {
  schoolId: string;
  name: string;
  userId: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

// =====================================================
// CONFIGURATION
// =====================================================

const PAGE_SIZE = 10;

const DEFAULT_SCHOOL_LOGO =
  `${import.meta.env.BASE_URL}default-school-logo.svg`;

const initialForm: AdminForm = {
  schoolId: "",
  name: "",
  userId: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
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

function StatusBadge({
  status,
}: {
  status: AdminStatus;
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
  value?: string | null;
}) {
  return (
    <div className="rounded-lg border border-gray-200 p-4">
      <p className="text-xs text-slate-500">
        {label}
      </p>

      <p className="mt-1.5 break-words text-sm font-semibold text-slate-800">
        {value || "—"}
      </p>
    </div>
  );
}

// =====================================================
// SCHOOL LOGO COMPONENT
// =====================================================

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
      className="h-10 w-10 shrink-0 rounded-lg border border-gray-200 bg-white object-contain p-1"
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

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function SchoolAdmins() {

  // ===================================================
  // SERVER DATA STATES
  // ===================================================

  // Future backend integration will populate these states.

  const [admins] =
    useState<SchoolAdminRecord[] | null>(null);

  const [schools] =
    useState<SchoolOption[] | null>(null);

  const records = admins ?? [];

  const availableSchools = (schools ?? []).filter(
    (school) => school.status === "Active"
  );

  // ===================================================
  // FILTER STATES
  // ===================================================

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] =
    useState("All");

  const [schoolFilter, setSchoolFilter] =
    useState("All");

  const [currentPage, setCurrentPage] =
    useState(1);

  // ===================================================
  // MODAL STATES
  // ===================================================

  const [showForm, setShowForm] =
    useState(false);

  const [editingAdmin, setEditingAdmin] =
    useState<SchoolAdminRecord | null>(null);

  const [viewAdmin, setViewAdmin] =
    useState<SchoolAdminRecord | null>(null);

  const [statusAdmin, setStatusAdmin] =
    useState<SchoolAdminRecord | null>(null);

  const [resetPasswordAdmin, setResetPasswordAdmin] =
    useState<SchoolAdminRecord | null>(null);

  // ===================================================
  // FORM STATES
  // ===================================================

  const [form, setForm] =
    useState<AdminForm>(initialForm);

  const [errors, setErrors] = useState<
    Partial<Record<keyof AdminForm, string>>
  >({});

  const [formMessage, setFormMessage] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  // ===================================================
  // RESET PASSWORD STATES
  // ===================================================

  const [newPassword, setNewPassword] =
    useState("");

  const [confirmNewPassword, setConfirmNewPassword] =
    useState("");

  const [showResetPassword, setShowResetPassword] =
    useState(false);

  const [resetError, setResetError] =
    useState("");

  const [resetMessage, setResetMessage] =
    useState("");

  // ===================================================
  // SUMMARY STATISTICS
  // ===================================================

  const stats = [
    {
      title: "Total School Admins",
      value: admins?.length,
      description: "Registered administrator accounts",
      icon: Users,
      background: "bg-blue-50",
      color: "text-blue-600",
    },
    {
      title: "Active Admins",
      value: admins?.filter(
        (admin) => admin.status === "Active"
      ).length,
      description: "Currently active accounts",
      icon: UserCheck,
      background: "bg-emerald-50",
      color: "text-emerald-600",
    },
    {
      title: "Inactive Admins",
      value: admins?.filter(
        (admin) => admin.status === "Inactive"
      ).length,
      description: "Disabled administrator accounts",
      icon: UserX,
      background: "bg-red-50",
      color: "text-red-600",
    },
    {
      title: "Assigned Schools",
      value: admins
        ? new Set(
            admins.map((admin) => admin.schoolId)
          ).size
        : undefined,
      description: "Schools with assigned administrators",
      icon: School,
      background: "bg-indigo-50",
      color: "text-indigo-600",
    },
  ];

  // ===================================================
  // SEARCH AND FILTERS
  // ===================================================

  const filteredAdmins = records.filter((admin) => {

    const keyword = search.trim().toLowerCase();

    const matchesSearch = [
      admin.name,
      admin.userId,
      admin.email,
      admin.phone,
      admin.schoolName,
      admin.schoolCode,
    ].some((value) =>
      (value ?? "").toLowerCase().includes(keyword)
    );

    const matchesStatus =
      statusFilter === "All" ||
      admin.status === statusFilter;

    const matchesSchool =
      schoolFilter === "All" ||
      admin.schoolId === schoolFilter;

    return (
      matchesSearch &&
      matchesStatus &&
      matchesSchool
    );
  });

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAdmins.length / PAGE_SIZE)
  );

  const safePage = Math.min(
    currentPage,
    totalPages
  );

  const startIndex =
    (safePage - 1) * PAGE_SIZE;

  const visibleAdmins = filteredAdmins.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  // ===================================================
  // FORM HANDLERS
  // ===================================================

  function updateField(
    field: keyof AdminForm,
    value: string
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
    setEditingAdmin(null);
    setForm({ ...initialForm });
    setErrors({});
    setFormMessage("");
    setShowPassword(false);
    setShowConfirmPassword(false);
    setShowForm(true);
  }

  function openEditForm(admin: SchoolAdminRecord) {
    setEditingAdmin(admin);

    setForm({
      schoolId: admin.schoolId,
      name: admin.name,
      userId: admin.userId,
      email: admin.email,
      phone: admin.phone,
      password: "",
      confirmPassword: "",
    });

    setErrors({});
    setFormMessage("");
    setShowPassword(false);
    setShowConfirmPassword(false);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingAdmin(null);
    setForm({ ...initialForm });
    setErrors({});
    setFormMessage("");
    setShowPassword(false);
    setShowConfirmPassword(false);
  }

  // ===================================================
  // PASSWORD VALIDATION
  // ===================================================

  function isValidPassword(password: string) {
    return (
      password.length >= 15 &&
      password.length <= 128
    );
  }

  // ===================================================
  // FORM VALIDATION
  // ===================================================

  function validateForm() {
    const newErrors: Partial<
      Record<keyof AdminForm, string>
    > = {};

    if (!form.schoolId) {
      newErrors.schoolId =
        schools === null
          ? "School records are unavailable."
          : "Select a registered school.";
    }

    if (!form.name.trim()) {
      newErrors.name =
        "Administrator name is required.";
    }

    if (
      !/^[a-zA-Z0-9._-]{4,50}$/.test(
        form.userId.trim()
      )
    ) {
      newErrors.userId =
        "Use 4–50 letters, numbers, dots, hyphens or underscores.";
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
        "Enter a valid 10-digit mobile number.";
    }

    // Password is required only when creating an account.

    if (!editingAdmin) {

      if (!isValidPassword(form.password)) {
        newErrors.password =
          "Password must contain 15–128 characters.";
      }

      if (
        !form.confirmPassword ||
        form.password !== form.confirmPassword
      ) {
        newErrors.confirmPassword =
          "Passwords do not match.";
      }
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

    if (!validateForm()) return;

    // Future integration:
    // Create or update the administrator on the backend.
    // Account ID and password hashing will be handled
    // securely by the backend.

    setFormMessage(
      "Form validation passed. Saving the administrator requires backend integration."
    );
  }

  // ===================================================
  // RESET PASSWORD HANDLERS
  // ===================================================

  function openResetPassword(
    admin: SchoolAdminRecord
  ) {
    setResetPasswordAdmin(admin);
    setNewPassword("");
    setConfirmNewPassword("");
    setShowResetPassword(false);
    setResetError("");
    setResetMessage("");
  }

  function closeResetPassword() {
    setResetPasswordAdmin(null);
    setNewPassword("");
    setConfirmNewPassword("");
    setShowResetPassword(false);
    setResetError("");
    setResetMessage("");
  }

  function validateResetPassword(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setResetError("");
    setResetMessage("");

    if (!isValidPassword(newPassword)) {
      setResetError(
        "Password must contain 15–128 characters."
      );

      return;
    }

    if (newPassword !== confirmNewPassword) {
      setResetError("Passwords do not match.");
      return;
    }

    setResetMessage(
      "Password validation passed. Reset requires backend integration."
    );
  }

  // ===================================================
  // SELECTED SCHOOL
  // ===================================================

  const selectedSchool = availableSchools.find(
    (school) => school.id === form.schoolId
  );

  // ===================================================
  // PAGE UI
  // ===================================================

  return (
    <div className="space-y-6">

      {/* ================= PAGE HEADER ================= */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div>

          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            School Admins
          </h1>

          <p className="mt-1 text-sm text-slate-500 sm:text-base">
            Create and manage administrator accounts
            for registered schools.
          </p>

        </div>

        <button
          type="button"
          onClick={openAddForm}
          className={primaryButton}
        >
          <Plus size={19} />
          Create School Admin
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

      {/* ================= ADMIN DIRECTORY ================= */}

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">

        {/* DIRECTORY HEADER */}

        <div className="border-b border-gray-100 p-5 sm:p-6">

          <h2 className="text-lg font-bold text-slate-900">
            School Administrator Directory
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            View administrator accounts and their
            assigned schools.
          </p>

          {/* SEARCH AND FILTERS */}

          <div className="mt-5 flex flex-col gap-3 lg:flex-row">

            <div className="relative min-w-0 flex-1">

              <Search
                size={19}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={search}
                aria-label="Search administrators"
                placeholder="Search admin name, user ID or school..."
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
              className={`${inputClass} lg:w-56`}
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

            {/* STATUS FILTER */}

            <select
              value={statusFilter}
              aria-label="Filter by account status"
              className={`${inputClass} lg:w-40`}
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

            {/* RESET FILTERS */}

            {(search ||
              schoolFilter !== "All" ||
              statusFilter !== "All") && (

              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSchoolFilter("All");
                  setStatusFilter("All");
                  setCurrentPage(1);
                }}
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
                  "Administrator",
                  "User ID",
                  "Assigned School",
                  "Email",
                  "Phone",
                  "Last Login",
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

              {visibleAdmins.length > 0 ? (

                visibleAdmins.map((admin) => (

                  <tr
                    key={admin.id}
                    className="transition hover:bg-slate-50"
                  >

                    {/* ADMIN NAME */}

                    <td className="px-5 py-4">

                      <div className="flex items-center gap-3">

                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#27348b]">

                          <UserRound size={23} />

                        </div>

                        <div>

                          <p className="font-semibold text-slate-900">
                            {admin.name}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            School Administrator
                          </p>

                        </div>

                      </div>

                    </td>

                    {/* USER ID */}

                    <td className="whitespace-nowrap px-5 py-4">

                      <span className="rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                        {admin.userId}
                      </span>

                    </td>

                    {/* ASSIGNED SCHOOL */}

                    <td className="px-5 py-4">

                      <div className="flex min-w-[190px] items-center gap-3">

                        <SchoolLogo
                          name={admin.schoolName}
                          logo={admin.schoolLogoUrl}
                        />

                        <div>

                          <Link
                            to={`/super-admin/schools/${encodeURIComponent(
                              admin.schoolId
                            )}`}
                            className="font-semibold text-slate-800 hover:text-[#27348b] hover:underline"
                          >
                            {admin.schoolName}
                          </Link>

                          <p className="mt-1 text-xs text-slate-500">
                            {admin.schoolCode}
                          </p>

                        </div>

                      </div>

                    </td>

                    {/* EMAIL */}

                    <td className="px-5 py-4 text-slate-600">
                      {admin.email}
                    </td>

                    {/* PHONE */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      {admin.phone}
                    </td>

                    {/* LAST LOGIN */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      {formatDate(admin.lastLogin)}
                    </td>

                    {/* STATUS */}

                    <td className="px-5 py-4">
                      <StatusBadge status={admin.status} />
                    </td>

                    {/* ACTIONS */}

                    <td className="px-5 py-4">

                      <div className="flex items-center gap-2">

                        {/* VIEW */}

                        <button
                          type="button"
                          title="View Details"
                          aria-label={`View ${admin.name}`}
                          onClick={() => setViewAdmin(admin)}
                          className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100"
                        >
                          <Eye size={17} />
                        </button>

                        {/* EDIT */}

                        <button
                          type="button"
                          title="Edit Administrator"
                          aria-label={`Edit ${admin.name}`}
                          onClick={() => openEditForm(admin)}
                          className="rounded-lg bg-amber-50 p-2 text-amber-600 hover:bg-amber-100"
                        >
                          <Pencil size={17} />
                        </button>

                        {/* RESET PASSWORD */}

                        <button
                          type="button"
                          title="Reset Password"
                          aria-label={`Reset password for ${admin.name}`}
                          onClick={() =>
                            openResetPassword(admin)
                          }
                          className="rounded-lg bg-purple-50 p-2 text-purple-600 hover:bg-purple-100"
                        >
                          <KeyRound size={17} />
                        </button>

                        {/* STATUS CHANGE */}

                        <button
                          type="button"
                          title={
                            admin.status === "Active"
                              ? "Deactivate Account"
                              : "Activate Account"
                          }
                          aria-label={`Change status of ${admin.name}`}
                          onClick={() => setStatusAdmin(admin)}
                          className={`rounded-lg p-2 ${
                            admin.status === "Active"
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

                  <td
                    colSpan={8}
                    className="px-6 py-16"
                  >

                    <div className="flex flex-col items-center justify-center text-center">

                      <div className="mb-4 rounded-full bg-slate-100 p-5">

                        <ShieldCheck
                          size={34}
                          className="text-slate-400"
                        />

                      </div>

                      <h3 className="font-semibold text-slate-800">

                        {admins === null
                          ? "Administrator data unavailable"
                          : "No administrators found"}

                      </h3>

                      <p className="mt-1 text-sm text-slate-500">

                        {admins === null
                          ? "Administrator records will appear after backend integration."
                          : "Create a school administrator or change your filters."}

                      </p>

                      <button
                        type="button"
                        onClick={openAddForm}
                        className={`${primaryButton} mt-5`}
                      >
                        <Plus size={17} />
                        Create School Admin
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

            {admins === null
              ? "Records unavailable"
              : `Showing ${
                  filteredAdmins.length
                    ? startIndex + 1
                    : 0
                } to ${Math.min(
                  startIndex + PAGE_SIZE,
                  filteredAdmins.length
                )} of ${filteredAdmins.length} administrators`}

          </p>

          <div className="flex items-center gap-2">

            <button
              type="button"
              disabled={
                admins === null ||
                safePage <= 1
              }
              aria-label="Previous page"
              onClick={() =>
                setCurrentPage(safePage - 1)
              }
              className="rounded-lg border border-gray-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={19} />
            </button>

            <span className="px-3 text-sm font-medium text-slate-700">

              {admins === null
                ? "—"
                : `${safePage} / ${totalPages}`}

            </span>

            <button
              type="button"
              disabled={
                admins === null ||
                safePage >= totalPages
              }
              aria-label="Next page"
              onClick={() =>
                setCurrentPage(safePage + 1)
              }
              className="rounded-lg border border-gray-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={19} />
            </button>

          </div>

        </div>

      </section>

      {/* ================================================= */}
      {/* CREATE / EDIT ADMIN MODAL */}
      {/* ================================================= */}

      {showForm && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-form-title"
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
          >

            {/* MODAL HEADER */}

            <div className="flex items-center justify-between border-b border-gray-200 p-6">

              <div>

                <h2
                  id="admin-form-title"
                  className="text-xl font-bold text-slate-900"
                >

                  {editingAdmin
                    ? "Edit School Administrator"
                    : "Create School Administrator"}

                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Configure administrator information
                  and school access.
                </p>

              </div>

              <button
                type="button"
                onClick={closeForm}
                aria-label="Close administrator form"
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

                {/* SCHOOL ASSIGNMENT */}

                <section>

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">

                    <School size={20} />

                    School Assignment

                  </h3>

                  <label
                    htmlFor="assigned-school"
                    className={labelClass}
                  >
                    Select School *
                  </label>

                  <select
                    id="assigned-school"
                    value={form.schoolId}
                    disabled={
                      schools === null ||
                      Boolean(editingAdmin)
                    }
                    required
                    className={inputClass}
                    onChange={(event) =>
                      updateField(
                        "schoolId",
                        event.target.value
                      )
                    }
                  >

                    <option value="">

                      {schools === null
                        ? "School records unavailable"
                        : "Select a registered school"}

                    </option>

                    {availableSchools.map((school) => (

                      <option
                        key={school.id}
                        value={school.id}
                      >
                        {school.name} ({school.code})
                      </option>

                    ))}

                    {editingAdmin &&
                      !availableSchools.some(
                        (school) =>
                          school.id === editingAdmin.schoolId
                      ) && (

                        <option
                          value={editingAdmin.schoolId}
                        >
                          {editingAdmin.schoolName}
                        </option>

                    )}

                  </select>

                  {errors.schoolId && (

                    <p className={errorClass}>
                      {errors.schoolId}
                    </p>

                  )}

                  {selectedSchool && (

                    <div className="mt-3 flex items-center gap-3 rounded-lg border border-blue-100 bg-blue-50 p-3">

                      <SchoolLogo
                        name={selectedSchool.name}
                        logo={selectedSchool.logo_url}
                      />

                      <div>

                        <p className="font-semibold text-slate-800">
                          {selectedSchool.name}
                        </p>

                        <p className="text-xs text-slate-500">
                          {selectedSchool.code}
                        </p>

                      </div>

                    </div>

                  )}

                  {!editingAdmin && (

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">

                      <p className="text-xs text-slate-500">
                        Register the school before
                        creating its administrator.
                      </p>

                      <Link
                        to="/super-admin/schools/create"
                        className="text-xs font-semibold text-[#27348b] hover:underline"
                      >
                        Create School
                      </Link>

                    </div>

                  )}

                </section>

                {/* ADMIN INFORMATION */}

                <section>

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">

                    <UserRound size={20} />

                    Administrator Information

                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                    {/* NAME */}

                    <div>

                      <label
                        htmlFor="admin-name"
                        className={labelClass}
                      >
                        Full Name *
                      </label>

                      <input
                        id="admin-name"
                        type="text"
                        value={form.name}
                        required
                        placeholder="Enter administrator name"
                        className={inputClass}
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

                    {/* EMAIL */}

                    <div>

                      <label
                        htmlFor="admin-email"
                        className={labelClass}
                      >
                        Email Address *
                      </label>

                      <input
                        id="admin-email"
                        type="email"
                        value={form.email}
                        required
                        placeholder="Enter email address"
                        className={inputClass}
                        onChange={(event) =>
                          updateField(
                            "email",
                            event.target.value
                          )
                        }
                      />

                      {errors.email && (

                        <p className={errorClass}>
                          {errors.email}
                        </p>

                      )}

                    </div>

                    {/* PHONE */}

                    <div>

                      <label
                        htmlFor="admin-phone"
                        className={labelClass}
                      >
                        Mobile Number *
                      </label>

                      <input
                        id="admin-phone"
                        type="tel"
                        maxLength={10}
                        value={form.phone}
                        required
                        placeholder="Enter mobile number"
                        className={inputClass}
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

                        <p className={errorClass}>
                          {errors.phone}
                        </p>

                      )}

                    </div>

                    {/* ROLE */}

                    <div>

                      <label
                        htmlFor="admin-role"
                        className={labelClass}
                      >
                        Account Role
                      </label>

                      <input
                        id="admin-role"
                        value="School Admin"
                        readOnly
                        className={`${inputClass} bg-slate-50`}
                      />

                    </div>

                  </div>

                </section>

                {/* LOGIN CREDENTIALS */}

                <section>

                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">

                    <LockKeyhole size={20} />

                    Login Credentials

                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                    {/* USER ID */}

                    <div className="sm:col-span-2">

                      <label
                        htmlFor="admin-user-id"
                        className={labelClass}
                      >
                        User ID *
                      </label>

                      <input
                        id="admin-user-id"
                        type="text"
                        value={form.userId}
                        autoComplete="off"
                        maxLength={50}
                        required
                        placeholder="Enter unique login user ID"
                        className={inputClass}
                        onChange={(event) =>
                          updateField(
                            "userId",
                            event.target.value
                          )
                        }
                      />

                      {errors.userId ? (

                        <p className={errorClass}>
                          {errors.userId}
                        </p>

                      ) : (

                        <p className="mt-1 text-xs text-slate-500">
                          The administrator will use this
                          ID to log in.
                        </p>

                      )}

                    </div>

                    {/* PASSWORD */}

                    {!editingAdmin && (

                      <>

                        <div>

                          <label
                            htmlFor="admin-password"
                            className={labelClass}
                          >
                            Initial Password *
                          </label>

                          <div className="relative">

                            <input
                              id="admin-password"
                              type={
                                showPassword
                                  ? "text"
                                  : "password"
                              }
                              autoComplete="new-password"
                              value={form.password}
                              maxLength={128}
                              required
                              placeholder="Enter initial password"
                              className={`${inputClass} pr-11`}
                              onChange={(event) =>
                                updateField(
                                  "password",
                                  event.target.value
                                )
                              }
                            />

                            <button
                              type="button"
                              aria-label={
                                showPassword
                                  ? "Hide password"
                                  : "Show password"
                              }
                              onClick={() =>
                                setShowPassword(
                                  (previous) => !previous
                                )
                              }
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
                            >

                              {showPassword ? (
                                <EyeOff size={18} />
                              ) : (
                                <Eye size={18} />
                              )}

                            </button>

                          </div>

                          {errors.password && (

                            <p className={errorClass}>
                              {errors.password}
                            </p>

                          )}

                        </div>

                        {/* CONFIRM PASSWORD */}

                        <div>

                          <label
                            htmlFor="admin-confirm-password"
                            className={labelClass}
                          >
                            Confirm Password *
                          </label>

                          <div className="relative">

                            <input
                              id="admin-confirm-password"
                              type={
                                showConfirmPassword
                                  ? "text"
                                  : "password"
                              }
                              autoComplete="new-password"
                              value={form.confirmPassword}
                              maxLength={128}
                              required
                              placeholder="Confirm password"
                              className={`${inputClass} pr-11`}
                              onChange={(event) =>
                                updateField(
                                  "confirmPassword",
                                  event.target.value
                                )
                              }
                            />

                            <button
                              type="button"
                              aria-label={
                                showConfirmPassword
                                  ? "Hide confirmation password"
                                  : "Show confirmation password"
                              }
                              onClick={() =>
                                setShowConfirmPassword(
                                  (previous) => !previous
                                )
                              }
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
                            >

                              {showConfirmPassword ? (
                                <EyeOff size={18} />
                              ) : (
                                <Eye size={18} />
                              )}

                            </button>

                          </div>

                          {errors.confirmPassword && (

                            <p className={errorClass}>
                              {errors.confirmPassword}
                            </p>

                          )}

                        </div>

                      </>

                    )}

                  </div>

                </section>

                {/* PASSWORD NOTICE */}

                {!editingAdmin && (

                  <div className="rounded-lg border border-blue-100 bg-blue-50 p-4">

                    <h4 className="flex items-center gap-2 text-sm font-semibold text-blue-800">

                      <ShieldCheck size={18} />

                      Password Requirements

                    </h4>

                    <div className="mt-3 space-y-2">

                      <div className="flex items-center gap-2 text-xs text-blue-700">

                        <CheckCircle2
                          size={15}
                          className={
                            form.password.length >= 15
                              ? "text-emerald-600"
                              : "text-slate-400"
                          }
                        />

                        Minimum 15 characters

                      </div>

                      <div className="flex items-center gap-2 text-xs text-blue-700">

                        <CheckCircle2
                          size={15}
                          className={
                            form.password &&
                            form.password ===
                              form.confirmPassword
                              ? "text-emerald-600"
                              : "text-slate-400"
                          }
                        />

                        Passwords must match

                      </div>

                    </div>

                    <p className="mt-3 text-xs leading-relaxed text-blue-700">
                      The initial password should be
                      replaced by the administrator
                      during the first login.
                    </p>

                  </div>

                )}

                {/* VALIDATION MESSAGE */}

                {formMessage && (

                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800"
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

                  <ShieldCheck size={18} />

                  {editingAdmin
                    ? "Save Changes"
                    : "Create Admin"}

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {/* ================================================= */}
      {/* VIEW ADMIN DETAILS MODAL */}
      {/* ================================================= */}

      {viewAdmin && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Administrator details"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl"
          >

            <div className="flex items-center justify-between border-b border-gray-200 p-6">

              <h2 className="text-xl font-bold text-slate-900">
                Administrator Details
              </h2>

              <button
                type="button"
                aria-label="Close administrator details"
                onClick={() => setViewAdmin(null)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={22} />
              </button>

            </div>

            <div className="space-y-6 p-6">

              {/* ADMIN PROFILE */}

              <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-5">

                <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-blue-100 text-[#27348b]">

                  <UserRound size={32} />

                </div>

                <div className="min-w-0 flex-1">

                  <h3 className="break-words text-lg font-bold text-slate-900">
                    {viewAdmin.name}
                  </h3>

                  <p className="mt-1 text-sm text-slate-500">
                    School Administrator
                  </p>

                </div>

                <StatusBadge status={viewAdmin.status} />

              </div>

              {/* ASSIGNED SCHOOL */}

              <div className="flex items-center gap-4 rounded-xl border border-gray-200 p-4">

                <SchoolLogo
                  name={viewAdmin.schoolName}
                  logo={viewAdmin.schoolLogoUrl}
                />

                <div className="flex-1">

                  <p className="text-xs text-slate-500">
                    Assigned School
                  </p>

                  <Link
                    to={`/super-admin/schools/${encodeURIComponent(
                      viewAdmin.schoolId
                    )}`}
                    className="mt-1 block font-semibold text-[#27348b] hover:underline"
                  >
                    {viewAdmin.schoolName}
                  </Link>

                  <p className="mt-1 text-xs text-slate-500">
                    {viewAdmin.schoolCode}
                  </p>

                </div>

              </div>

              {/* ACCOUNT DETAILS */}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                <DetailItem
                  label="User ID"
                  value={viewAdmin.userId}
                />

                <DetailItem
                  label="Account Role"
                  value="School Admin"
                />

                <div className="rounded-lg border border-gray-200 p-4">

                  <Mail
                    size={19}
                    className="mb-2 text-[#27348b]"
                  />

                  <p className="text-xs text-slate-500">
                    Email Address
                  </p>

                  <p className="mt-1 break-all text-sm font-semibold text-slate-800">
                    {viewAdmin.email}
                  </p>

                </div>

                <div className="rounded-lg border border-gray-200 p-4">

                  <Phone
                    size={19}
                    className="mb-2 text-[#27348b]"
                  />

                  <p className="text-xs text-slate-500">
                    Mobile Number
                  </p>

                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {viewAdmin.phone}
                  </p>

                </div>

                <DetailItem
                  label="Created On"
                  value={formatDate(viewAdmin.createdAt)}
                />

                <DetailItem
                  label="Last Login"
                  value={formatDate(viewAdmin.lastLogin)}
                />

              </div>

              <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-4">

                <LockKeyhole
                  size={19}
                  className="shrink-0 text-[#27348b]"
                />

                <p className="text-xs leading-relaxed text-slate-600">

                  Existing passwords are never displayed.
                  Use the reset password option when
                  account recovery is required.

                </p>

              </div>

            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-gray-200 p-5">

              <button
                type="button"
                onClick={() => {
                  openResetPassword(viewAdmin);
                  setViewAdmin(null);
                }}
                className={secondaryButton}
              >
                <KeyRound size={17} />
                Reset Password
              </button>

              <button
                type="button"
                onClick={() => setViewAdmin(null)}
                className={primaryButton}
              >
                Close
              </button>

            </div>

          </div>

        </div>

      )}

      {/* ================================================= */}
      {/* RESET PASSWORD MODAL */}
      {/* ================================================= */}

      {resetPasswordAdmin && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Reset administrator password"
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
          >

            <div className="flex items-start justify-between">

              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-50 text-purple-600">

                <KeyRound size={25} />

              </div>

              <button
                type="button"
                onClick={closeResetPassword}
                aria-label="Close reset password form"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={22} />
              </button>

            </div>

            <h2 className="mt-4 text-xl font-bold text-slate-900">
              Reset Password
            </h2>

            <p className="mt-2 text-sm text-slate-500">

              Set a new temporary password for{" "}

              <strong>
                {resetPasswordAdmin.name}
              </strong>.

            </p>

            <form
              onSubmit={validateResetPassword}
              noValidate
              className="mt-6 space-y-4"
            >

              <div>

                <label
                  htmlFor="reset-password"
                  className={labelClass}
                >
                  New Password *
                </label>

                <div className="relative">

                  <input
                    id="reset-password"
                    type={
                      showResetPassword
                        ? "text"
                        : "password"
                    }
                    autoComplete="new-password"
                    value={newPassword}
                    maxLength={128}
                    required
                    placeholder="Enter new password"
                    className={`${inputClass} pr-11`}
                    onChange={(event) => {
                      setNewPassword(event.target.value);
                      setResetError("");
                      setResetMessage("");
                    }}
                  />

                  <button
                    type="button"
                    aria-label={
                      showResetPassword
                        ? "Hide new password"
                        : "Show new password"
                    }
                    onClick={() =>
                      setShowResetPassword(
                        (previous) => !previous
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
                  >

                    {showResetPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}

                  </button>

                </div>

              </div>

              <div>

                <label
                  htmlFor="reset-confirm-password"
                  className={labelClass}
                >
                  Confirm New Password *
                </label>

                <input
                  id="reset-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmNewPassword}
                  maxLength={128}
                  required
                  className={inputClass}
                  placeholder="Confirm new password"
                  onChange={(event) => {
                    setConfirmNewPassword(
                      event.target.value
                    );
                    setResetError("");
                    setResetMessage("");
                  }}
                />

              </div>

              {resetError && (

                <p
                  role="alert"
                  className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
                >
                  {resetError}
                </p>

              )}

              {resetMessage && (

                <p
                  role="status"
                  className="rounded-lg bg-blue-50 p-3 text-sm text-blue-700"
                >
                  {resetMessage}
                </p>

              )}

              <div className="flex flex-wrap justify-end gap-3 border-t border-gray-100 pt-5">

                <button
                  type="button"
                  onClick={closeResetPassword}
                  className={secondaryButton}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className={secondaryButton}
                >
                  Validate
                </button>

                <button
                  type="button"
                  disabled
                  title="Available after backend integration"
                  className={primaryButton}
                >
                  Reset Password
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {/* ================================================= */}
      {/* STATUS CHANGE CONFIRMATION */}
      {/* ================================================= */}

      {statusAdmin && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm account status change"
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
          >

            <div
              className={`mb-4 flex h-12 w-12 items-center justify-center rounded-full ${
                statusAdmin.status === "Active"
                  ? "bg-red-50 text-red-600"
                  : "bg-emerald-50 text-emerald-600"
              }`}
            >
              <Power size={25} />
            </div>

            <h2 className="text-lg font-bold text-slate-900">

              {statusAdmin.status === "Active"
                ? "Deactivate Administrator?"
                : "Activate Administrator?"}

            </h2>

            <p className="mt-3 text-sm leading-relaxed text-slate-600">

              Are you sure you want to change the
              account status of{" "}

              <strong>
                {statusAdmin.name}
              </strong>?

            </p>

            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">

              Deactivating an administrator will
              prevent account access after backend
              authorization is implemented. School
              records will not be deleted.

            </div>

            <div className="mt-6 flex justify-end gap-3">

              <button
                type="button"
                onClick={() => setStatusAdmin(null)}
                className={secondaryButton}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled
                title="Available after backend integration"
                className={`rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                  statusAdmin.status === "Active"
                    ? "bg-red-600"
                    : "bg-emerald-600"
                }`}
              >

                {statusAdmin.status === "Active"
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