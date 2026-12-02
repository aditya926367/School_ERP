import { useState } from "react";
import { Link } from "react-router-dom";

import {
  School,
  Users,
  CheckCircle2,
  XCircle,
  Plus,
  Search,
  Eye,
  Pencil,
  Power,
  Download,
  ChevronLeft,
  ChevronRight,
  X,
  Building2,
} from "lucide-react";

// =====================================================
// TYPES
// =====================================================

type SchoolStatus = "Active" | "Inactive";

interface SchoolRecord {
  id: string;
  name: string;
  code: string;
  organizationId: string;
  organizationName: string;
  board: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  logo_url: string | null;
  studentCount: number;
  status: SchoolStatus;
  createdAt: string;
}

// =====================================================
// CONFIGURATION
// =====================================================

const PAGE_SIZE = 10;

const DEFAULT_SCHOOL_LOGO =
  `${import.meta.env.BASE_URL}default-school-logo.svg`;

// =====================================================
// STYLES
// =====================================================

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#27348b] focus:ring-2 focus:ring-blue-100";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e296f] disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function Schools() {

  // ===================================================
  // DATA STATE
  // ===================================================

  // Future backend response will populate this state.
  // null means school data is not available yet.

  const [schools] = useState<SchoolRecord[] | null>(null);

  const records = schools ?? [];

  // ===================================================
  // UI STATES
  // ===================================================

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] =
    useState("All");

  const [boardFilter, setBoardFilter] =
    useState("All");

  const [currentPage, setCurrentPage] =
    useState(1);

  const [statusSchool, setStatusSchool] =
    useState<SchoolRecord | null>(null);

  // ===================================================
  // SUMMARY CARDS
  // ===================================================

  const stats = [
    {
      title: "Total Schools",
      value: schools?.length,
      description: "Registered client schools",
      icon: School,
      background: "bg-blue-50",
      color: "text-blue-600",
    },
    {
      title: "Active Schools",
      value: schools?.filter(
        (school) => school.status === "Active"
      ).length,
      description: "Currently active schools",
      icon: CheckCircle2,
      background: "bg-emerald-50",
      color: "text-emerald-600",
    },
    {
      title: "Inactive Schools",
      value: schools?.filter(
        (school) => school.status === "Inactive"
      ).length,
      description: "Currently inactive schools",
      icon: XCircle,
      background: "bg-red-50",
      color: "text-red-600",
    },
    {
      title: "Total Students",
      value: schools?.reduce(
        (total, school) => total + school.studentCount,
        0
      ),
      description: "Across all registered schools",
      icon: Users,
      background: "bg-purple-50",
      color: "text-purple-600",
    },
  ];

  // ===================================================
  // AVAILABLE BOARDS
  // ===================================================

  // Board filter options will be derived from real records.

  const availableBoards = [
    ...new Set(
      records
        .map((school) => school.board)
        .filter(Boolean)
    ),
  ].sort();

  // ===================================================
  // SEARCH AND FILTERS
  // ===================================================

  const filteredSchools = records.filter((school) => {

    const keyword = search.trim().toLowerCase();

    const matchesSearch = [
      school.name,
      school.code,
      school.organizationName,
      school.board,
      school.email,
      school.phone,
      school.city,
      school.state,
      school.address,
    ].some((value) =>
      (value ?? "").toLowerCase().includes(keyword)
    );

    const matchesStatus =
      statusFilter === "All" ||
      school.status === statusFilter;

    const matchesBoard =
      boardFilter === "All" ||
      school.board === boardFilter;

    return (
      matchesSearch &&
      matchesStatus &&
      matchesBoard
    );
  });

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredSchools.length / PAGE_SIZE)
  );

  const safePage = Math.min(
    currentPage,
    totalPages
  );

  const startIndex =
    (safePage - 1) * PAGE_SIZE;

  const visibleSchools = filteredSchools.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  // ===================================================
  // RESET FILTERS
  // ===================================================

  function resetFilters() {
    setSearch("");
    setStatusFilter("All");
    setBoardFilter("All");
    setCurrentPage(1);
  }

  const hasFilters =
    search.trim() !== "" ||
    statusFilter !== "All" ||
    boardFilter !== "All";

  // ===================================================
  // STATUS STYLES
  // ===================================================

  function getStatusClass(status: SchoolStatus) {
    return status === "Active"
      ? "bg-emerald-50 text-emerald-700"
      : "bg-red-50 text-red-700";
  }

  // ===================================================
  // CSV EXPORT
  // ===================================================

  function exportSchools() {

    if (
      schools === null ||
      filteredSchools.length === 0
    ) {
      return;
    }

    const headers = [
      "School Name",
      "School Code",
      "Organization",
      "Board",
      "Email",
      "Phone",
      "Address",
      "City",
      "State",
      "PIN Code",
      "Student Count",
      "Status",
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

    const csvRows = [
      headers.map(escapeCsv).join(","),

      ...filteredSchools.map((school) =>
        [
          school.name,
          school.code,
          school.organizationName,
          school.board,
          school.email,
          school.phone,
          school.address,
          school.city,
          school.state,
          school.pincode,
          school.studentCount,
          school.status,
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];

    const csvContent = csvRows.join("\r\n");

    const blob = new Blob(
      ["\uFEFF", csvContent],
      {
        type: "text/csv;charset=utf-8;",
      }
    );

    const url = URL.createObjectURL(blob);

    const anchor = document.createElement("a");

    anchor.href = url;

    anchor.download = "schools.csv";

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
            Schools
          </h1>

          <p className="mt-1 text-sm text-slate-500 sm:text-base">
            Manage registered schools and monitor
            their ERP operations.
          </p>

        </div>

        <Link
          to="/super-admin/schools/create"
          className={primaryButton}
        >
          <Plus size={19} />
          Create School
        </Link>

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

      {/* ================= SCHOOL DIRECTORY ================= */}

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">

        {/* DIRECTORY HEADER */}

        <div className="border-b border-gray-100 p-5 sm:p-6">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div>

              <h2 className="text-lg font-bold text-slate-900">
                School Directory
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                View and manage all registered
                client schools.
              </p>

            </div>

            <button
              type="button"
              onClick={exportSchools}
              disabled={
                schools === null ||
                filteredSchools.length === 0
              }
              className={secondaryButton}
            >

              <Download size={17} />

              Export CSV

            </button>

          </div>

          {/* ================= SEARCH AND FILTERS ================= */}

          <div className="mt-5 flex flex-col gap-3 lg:flex-row">

            {/* SEARCH */}

            <div className="relative min-w-0 flex-1">

              <Search
                size={19}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={search}
                aria-label="Search schools"
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search school name, code or organization..."
                className={`${inputClass} pl-10`}
              />

            </div>

            {/* BOARD FILTER */}

            <select
              value={boardFilter}
              aria-label="Filter schools by board"
              onChange={(event) => {
                setBoardFilter(event.target.value);
                setCurrentPage(1);
              }}
              className={`${inputClass} lg:w-44`}
            >

              <option value="All">
                All Boards
              </option>

              {availableBoards.map((board) => (

                <option
                  key={board}
                  value={board}
                >
                  {board}
                </option>

              ))}

            </select>

            {/* STATUS FILTER */}

            <select
              value={statusFilter}
              aria-label="Filter schools by status"
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setCurrentPage(1);
              }}
              className={`${inputClass} lg:w-44`}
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

            {/* RESET FILTER */}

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

        {/* ================= SCHOOLS TABLE ================= */}

        <div className="overflow-x-auto">

          <table className="w-full min-w-[1400px] text-left text-sm">

            <thead className="bg-slate-50 text-slate-600">

              <tr>

                {[
                  "School Name",
                  "School Code",
                  "Organization",
                  "Board",
                  "Email",
                  "Phone",
                  "Address",
                  "Student Count",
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

              {visibleSchools.length > 0 ? (

                visibleSchools.map((school) => (

                  <tr
                    key={school.id}
                    className="transition hover:bg-slate-50"
                  >

                    {/* ================= SCHOOL LOGO AND NAME ================= */}

                    <td className="px-5 py-4">

                      <div className="flex min-w-[220px] items-center gap-3">

                        {/* SCHOOL LOGO */}

                        <img
                          src={
                            school.logo_url?.trim() ||
                            DEFAULT_SCHOOL_LOGO
                          }
                          alt={`${school.name} logo`}
                          loading="lazy"
                          className="h-12 w-12 shrink-0 rounded-lg border border-gray-200 bg-white object-contain p-1"
                          onError={(event) => {

                            const image =
                              event.currentTarget;

                            if (
                              image.dataset.fallback !==
                              "true"
                            ) {

                              image.dataset.fallback =
                                "true";

                              image.src =
                                DEFAULT_SCHOOL_LOGO;
                            }

                          }}
                        />

                        {/* SCHOOL INFORMATION */}

                        <div className="min-w-0">

                          <Link
                            to={`/super-admin/schools/${encodeURIComponent(
                              school.id
                            )}`}
                            className="font-semibold text-slate-900 hover:text-[#27348b] hover:underline"
                          >

                            {school.name}

                          </Link>

                          <p className="mt-1 text-xs text-slate-500">

                            {[school.city, school.state]
                              .filter(Boolean)
                              .join(", ") || "—"}

                          </p>

                        </div>

                      </div>

                    </td>

                    {/* SCHOOL CODE */}

                    <td className="whitespace-nowrap px-5 py-4">

                      <span className="rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700">

                        {school.code}

                      </span>

                    </td>

                    {/* ORGANIZATION */}

                    <td className="px-5 py-4">

                      <div className="flex items-center gap-2 text-slate-700">

                        <Building2
                          size={16}
                          className="shrink-0 text-slate-400"
                        />

                        {school.organizationName || "—"}

                      </div>

                    </td>

                    {/* BOARD */}

                    <td className="whitespace-nowrap px-5 py-4">

                      <span className="rounded-md bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700">

                        {school.board || "—"}

                      </span>

                    </td>

                    {/* EMAIL */}

                    <td className="px-5 py-4 text-slate-600">

                      {school.email || "—"}

                    </td>

                    {/* PHONE */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">

                      {school.phone || "—"}

                    </td>

                    {/* ADDRESS */}

                    <td className="px-5 py-4">

                      <p
                        title={school.address}
                        className="max-w-[200px] truncate text-slate-600"
                      >

                        {school.address || "—"}

                      </p>

                    </td>

                    {/* STUDENT COUNT */}

                    <td className="px-5 py-4">

                      <div className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-1.5 font-semibold text-blue-700">

                        <Users size={15} />

                        {school.studentCount?.toLocaleString(
                          "en-IN"
                        ) ?? "—"}

                      </div>

                    </td>

                    {/* STATUS */}

                    <td className="px-5 py-4">

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusClass(
                          school.status
                        )}`}
                      >

                        {school.status}

                      </span>

                    </td>

                    {/* ================= ACTIONS ================= */}

                    <td className="px-5 py-4">

                      <div className="flex items-center gap-2">

                        {/* VIEW SCHOOL */}

                        <Link
                          to={`/super-admin/schools/${encodeURIComponent(
                            school.id
                          )}`}
                          title="View School Details"
                          aria-label={`View ${school.name}`}
                          className="rounded-lg bg-blue-50 p-2 text-blue-600 transition hover:bg-blue-100"
                        >

                          <Eye size={17} />

                        </Link>

                        {/* EDIT SCHOOL */}

                        <Link
                          to={`/super-admin/schools/${encodeURIComponent(
                            school.id
                          )}?mode=edit`}
                          title="Edit School"
                          aria-label={`Edit ${school.name}`}
                          className="rounded-lg bg-amber-50 p-2 text-amber-600 transition hover:bg-amber-100"
                        >

                          <Pencil size={17} />

                        </Link>

                        {/* ACTIVATE / DEACTIVATE */}

                        <button
                          type="button"
                          onClick={() =>
                            setStatusSchool(school)
                          }
                          title={
                            school.status === "Active"
                              ? "Deactivate School"
                              : "Activate School"
                          }
                          aria-label={`Change status of ${school.name}`}
                          className={`rounded-lg p-2 transition ${
                            school.status === "Active"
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

                /* ================= EMPTY STATE ================= */

                <tr>

                  <td
                    colSpan={10}
                    className="px-6 py-16"
                  >

                    <div className="flex flex-col items-center justify-center text-center">

                      <div className="mb-4 rounded-full bg-slate-100 p-5">

                        <School
                          size={34}
                          className="text-slate-400"
                        />

                      </div>

                      <h3 className="font-semibold text-slate-800">

                        {schools === null
                          ? "School data unavailable"
                          : "No schools found"}

                      </h3>

                      <p className="mt-1 text-sm text-slate-500">

                        {schools === null
                          ? "School records will appear after backend integration."
                          : hasFilters
                          ? "Try changing your search or filters."
                          : "Register your first client school to get started."}

                      </p>

                      {hasFilters && schools !== null ? (

                        <button
                          type="button"
                          onClick={resetFilters}
                          className={`${secondaryButton} mt-5`}
                        >

                          Reset Filters

                        </button>

                      ) : (

                        <Link
                          to="/super-admin/schools/create"
                          className={`${primaryButton} mt-5`}
                        >

                          <Plus size={17} />

                          Create School

                        </Link>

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

            {schools === null
              ? "Records unavailable"
              : `Showing ${
                  filteredSchools.length > 0
                    ? startIndex + 1
                    : 0
                } to ${Math.min(
                  startIndex + PAGE_SIZE,
                  filteredSchools.length
                )} of ${filteredSchools.length} schools`}

          </p>

          <div className="flex items-center gap-2">

            {/* PREVIOUS PAGE */}

            <button
              type="button"
              disabled={
                schools === null ||
                safePage <= 1
              }
              onClick={() =>
                setCurrentPage(safePage - 1)
              }
              aria-label="Previous page"
              className="rounded-lg border border-gray-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >

              <ChevronLeft size={19} />

            </button>

            {/* PAGE NUMBER */}

            <span className="px-3 text-sm font-medium text-slate-700">

              {schools === null
                ? "—"
                : `${safePage} / ${totalPages}`}

            </span>

            {/* NEXT PAGE */}

            <button
              type="button"
              disabled={
                schools === null ||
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

      {/* ================= STATUS CONFIRMATION MODAL ================= */}

      {statusSchool && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="school-status-title"
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
          >

            {/* MODAL HEADER */}

            <div className="flex items-start justify-between">

              <div
                className={`flex h-12 w-12 items-center justify-center rounded-full ${
                  statusSchool.status === "Active"
                    ? "bg-red-50 text-red-600"
                    : "bg-green-50 text-green-600"
                }`}
              >

                <Power size={25} />

              </div>

              <button
                type="button"
                onClick={() => setStatusSchool(null)}
                aria-label="Close status confirmation"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >

                <X size={20} />

              </button>

            </div>

            {/* MODAL CONTENT */}

            <h2
              id="school-status-title"
              className="mt-4 text-lg font-bold text-slate-900"
            >

              {statusSchool.status === "Active"
                ? "Deactivate School?"
                : "Activate School?"}

            </h2>

            <p className="mt-3 text-sm leading-relaxed text-slate-600">

              Are you sure you want to{" "}

              {statusSchool.status === "Active"
                ? "deactivate"
                : "activate"}

              {" "}

              <strong>{statusSchool.name}</strong>?

            </p>

            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">

              School status changes will be available
              after backend integration. Existing school
              records will not be deleted.

            </div>

            {/* MODAL FOOTER */}

            <div className="mt-6 flex justify-end gap-3">

              <button
                type="button"
                onClick={() => setStatusSchool(null)}
                className={secondaryButton}
              >

                Cancel

              </button>

              <button
                type="button"
                disabled
                title="Available after backend integration"
                className={`rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                  statusSchool.status === "Active"
                    ? "bg-red-600"
                    : "bg-green-600"
                }`}
              >

                {statusSchool.status === "Active"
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