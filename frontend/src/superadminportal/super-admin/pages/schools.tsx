import { getPreviewOrganizations } from "../utils/organizationPreviewStore";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  School,
  Users,
  CheckCircle,
  CircleOff,
  Plus,
  RotateCcw,
  Power,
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
import { getPreviewSchools, savePreviewSchools } from "../utils/schoolPreviewStore";

import type {
  SchoolRecord,
  SchoolEditForm,
} from "../types/school.types";
type DialogMode = "view" | "edit" | "status" | null;
const BASE = "/super-admin";
const primaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2 text-sm font-medium text-white hover:bg-[#202b75]";
const secondaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50";
const inputClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const organizationNames = getPreviewOrganizations().map(
  item => item.name
);
function getOrganizationName(id: string) {
  return getPreviewOrganizations().find(
    item => item.id === id
  )?.name ?? "Unassigned";
}
const fields: {
  key: keyof SchoolEditForm;
  label: string;
  type: string;
}[] = [
  { key: "name", label: "School Name", type: "text" },
  { key: "email", label: "Email Address", type: "email" },
  { key: "phone", label: "Contact Number", type: "tel" },
  { key: "city", label: "City", type: "text" },
  { key: "state", label: "State", type: "text" },
];
export default function Schools() {
  const navigate = useNavigate();
  const location = useLocation();
  const [records, setRecords] = useState<SchoolRecord[]>(
    getPreviewSchools
  );
  useEffect(() => {
    try {
      savePreviewSchools(records);
    } catch {
      setMessage(
        "Preview storage is unavailable. Changes may not survive navigation."
      );
    }
  }, [records]);
  const [search, setSearch] = useState("");
  const [organization, setOrganization] = useState("All");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [mode, setMode] = useState<DialogMode>(null);
  const [selected, setSelected] =
    useState<SchoolRecord | null>(null);
  const [form, setForm] = useState<SchoolEditForm>({
    name: "",
    email: "",
    phone: "",
    city: "",
    state: "",
    address: "",
  });
  const [error, setError] = useState("");
  const [message, setMessage] = useState<string>(() => location.state?.previewMessage ?? "");
  useEffect(() => {
    const editSchoolId = location.state?.editSchoolId;
    if (typeof editSchoolId !== "string") return;
    const record = getPreviewSchools().find(
      item => item.id === editSchoolId
    );
    if (record) {
      setSelected(record);
      setForm({
        name: record.name,
        email: record.email,
        phone: record.phone,
        city: record.city,
        state: record.state,
        address: record.address,
      });
      setError("");
      setMode("edit");
    } else {
      setMessage("School record not found.");
    }
    navigate(location.pathname + location.search, {
      replace: true,
      state: null,
    });
  }, [location.state, location.pathname, location.search, navigate]);
  // ========================================
  // SEARCH, FILTER AND PAGINATION
  // ========================================
  const filtered = records.filter(item => {
    const organizationName = getOrganizationName(
      item.organizationId
    );
    const searchValue = [
      item.name,
      item.code,
      item.city,
      item.state,
      organizationName,
    ].join(" ").toLowerCase();
    return (
      searchValue.includes(search.trim().toLowerCase()) &&
      (
        organization === "All" ||
        organization === "" ||
        organizationName === organization
      ) &&
      (
        status === "All" ||
        status === "" ||
        item.status === status
      )
    );
  });
  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / pageSize)
  );
  const currentPage = Math.min(page, totalPages);
  const visibleRecords = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );
  function resetFilters() {
    setSearch("");
    setOrganization("All");
    setStatus("All");
    setPage(1);
  }
  // ========================================
  // SUMMARY STATISTICS
  // ========================================
  const stats = [
    {
      label: "Total Schools",
      value: records.length,
      icon: School,
    },
    {
      label: "Active Schools",
      value: records.filter(
        item => item.status === "Active"
      ).length,
      icon: CheckCircle,
    },
    {
      label: "Inactive Schools",
      value: records.filter(
        item => item.status === "Inactive"
      ).length,
      icon: CircleOff,
    },
    {
      label: "Total Students",
      value: records.reduce(
        (sum, item) => sum + item.studentCount,
        0
      ).toLocaleString("en-IN"),
      icon: Users,
    },
  ];
  // ========================================
  // DIALOG OPERATIONS
  // ========================================
  function closeDialog() {
    setMode(null);
    setSelected(null);
    setError("");
  }
  useEffect(() => {
    if (!mode) return;
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMode(null);
        setSelected(null);
        setError("");
      }
    }
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, [mode]);
  function openRecord(
    record: SchoolRecord,
    action: "view" | "edit" | "status"
  ) {
    setSelected(record);
    setError("");
    setForm({
      name: record.name,
      email: record.email,
      phone: record.phone,
      city: record.city,
      state: record.state,
      address: record.address,
    });
    setMode(action);
  }
  // ========================================
  // EDIT SCHOOL
  // ========================================
  function saveSchool(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    if (!selected) return;
    const cleaned: SchoolEditForm = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      address: form.address.trim(),
    };
    if (Object.values(cleaned).some(value => !value)) {
      setError("Please complete all required fields.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleaned.phone)) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }
    setRecords(previous =>
      previous.map(item =>
        item.id === selected.id
          ? { ...item, ...cleaned }
          : item
      )
    );
    setMessage("School updated in preview.");
    closeDialog();
  }
  // ========================================
  // CHANGE SCHOOL STATUS
  // ========================================
  function changeStatus() {
    if (!selected) return;
    const nextStatus =
      selected.status === "Active"
        ? "Inactive"
        : "Active";
    setRecords(previous =>
      previous.map(item =>
        item.id === selected.id
          ? { ...item, status: nextStatus }
          : item
      )
    );
    setMessage(
      `School marked ${nextStatus.toLowerCase()} in preview.`
    );
    closeDialog();
  }
  // ========================================
  // TABLE COLUMNS
  // ========================================
  const columns: DataTableColumn<SchoolRecord>[] = [
    {
      key: "name",
      header: "School Name",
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
      key: "organization",
      header: "Organization",
      render: row => getOrganizationName(
        row.organizationId
      ),
    },
    {
      key: "board",
      header: "Board",
      render: row => row.board,
    },
    {
      key: "location",
      header: "Location",
      render: row => (
        <div>
          <p>{row.city}</p>
          <p className="mt-1 text-xs text-gray-500">
            {row.state}
          </p>
        </div>
      ),
    },
    {
      key: "students",
      header: "Students",
      render: row => (
        <span className="font-medium tabular-nums">
          {row.studentCount.toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: row => (
        <StatusBadge status={row.status} />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      headerClassName: "text-right",
      render: row => (
        <div className="flex items-center justify-end gap-2">
          <ActionButtons
            onView={() => navigate(`${BASE}/schools/${encodeURIComponent(row.id)}`)}
            onEdit={() => openRecord(row, "edit")}
          />
          <button
            type="button"
            title={row.status === "Active"
              ? "Deactivate"
              : "Activate"}
            aria-label={`Change status of ${row.name}`}
            onClick={() => openRecord(row, "status")}
            className="flex h-8 w-8 items-center
              justify-center rounded-md border
              border-gray-200 text-gray-600
              hover:bg-gray-50"
          >
            <Power size={16} />
          </button>
        </div>
      ),
    },
  ];
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Schools"
        description="Manage all registered schools on the platform."
        actions={
          <button
            type="button"
            className={primaryButton}
            onClick={() =>
              navigate(`${BASE}/schools/create`)
            }
          >
            <Plus size={18} />
            Create School
          </button>
        }
      />
      <p className="text-xs text-gray-500">
        Demonstration data - changes are not saved to the database.
      </p>
      {/* Feedback */}
      {message && (
        <div
          role="status"
          className="flex items-center justify-between gap-3
            rounded-lg border border-green-200 bg-white
            px-4 py-3 text-sm text-green-700"
        >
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
      {/* Shared Summary Cards */}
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
      {/* Registered Schools */}
      <section className="min-w-0 rounded-xl
        border border-gray-200 bg-white shadow-sm">
        <div className="space-y-4 p-5">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Registered Schools
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              View and manage schools across organizations.
            </p>
          </div>
          {/* Shared Search and Filters */}
          <div className="flex flex-col gap-3
            sm:flex-row sm:flex-wrap sm:items-center">
            <div className="w-full sm:max-w-xs">
              <SearchBar
                value={search}
                placeholder="Search school name or code..."
                onChange={value => {
                  setSearch(value);
                  setPage(1);
                }}
              />
            </div>
            <FilterSelect
              value={organization}
              options={organizationNames}
              placeholder="All organizations"
              onChange={value => {
                setOrganization(value);
                setPage(1);
              }}
              className="!mt-0 !w-auto max-w-full"
            />
            <FilterSelect
              value={status}
              options={["Active", "Inactive"]}
              placeholder="All statuses"
              onChange={value => {
                setStatus(value);
                setPage(1);
              }}
              className="!mt-0 !w-auto"
            />
            <button
              type="button"
              className={secondaryButton}
              onClick={resetFilters}
            >
              <RotateCcw size={16} />
              Reset
            </button>
          </div>
          {/* Shared DataTable */}
          <div className="overflow-x-auto">
            <DataTable
              data={visibleRecords}
              columns={columns}
              rowKey={row => row.id}
              emptyState={
                <div className="py-8 text-center">
                  <School
                    size={28}
                    className="mx-auto mb-3 text-gray-400"
                  />
                  <p className="font-medium text-gray-700">
                    No schools found
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    Try changing the search or filters.
                  </p>
                </div>
              }
            />
          </div>
        </div>
        {/* Shared Pagination */}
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
      {/* School Dialogs */}
      {mode && selected && (
        <div className="fixed inset-0 z-[100]
          flex items-center justify-center bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="school-dialog-title"
            className="max-h-[90vh] w-full max-w-2xl
              overflow-y-auto rounded-xl
              border border-gray-200 bg-white shadow-lg"
          >
            <div className="flex items-center justify-between
              gap-3 border-b border-gray-200 px-6 py-4">
              <h2
                id="school-dialog-title"
                className="text-lg font-semibold text-gray-900"
              >
                {mode === "edit"
                  ? "Edit School"
                  : mode === "status"
                  ? "Change School Status"
                  : "School Details"}
              </h2>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={closeDialog}
                className="rounded-md p-2 text-gray-500
                  hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>
            {/* View School */}
            {mode === "view" && (
              <>
                <div className="p-6">
                  <div className="mb-6 flex flex-wrap
                    items-center gap-4">
                    <div className="flex h-12 w-12
                      items-center justify-center
                      rounded-lg bg-blue-50">
                      <School size={24}
                        className="text-blue-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-gray-900">
                        {selected.name}
                      </h3>
                      <p className="mt-1 text-sm text-gray-500">
                        {selected.code}
                      </p>
                    </div>
                    <StatusBadge status={selected.status} />
                  </div>
                  <div className="grid grid-cols-1
                    gap-5 sm:grid-cols-2">
                    {[
                      ["Organization", getOrganizationName(selected.organizationId)],
                      ["Board", selected.board],
                      ["Email", selected.email],
                      ["Contact Number", selected.phone],
                      ["City", selected.city],
                      ["State", selected.state],
                      ["Total Students", selected.studentCount],
                      ["Registration Date", selected.createdAt],
                      ["Address", selected.address],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <p className="text-xs text-gray-500">
                          {label}
                        </p>
                        <p className="mt-1 break-words text-sm
                          font-medium text-gray-900">
                          {value}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap justify-end
                  gap-3 border-t border-gray-200 px-6 py-4">
                  <button
                    type="button"
                    onClick={closeDialog}
                    className={secondaryButton}
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => openRecord(selected, "edit")}
                    className={primaryButton}
                  >
                    Edit School
                  </button>
                </div>
              </>
            )}
            {/* Edit School */}
            {mode === "edit" && (
              <form onSubmit={saveSchool}>
                <div className="space-y-4 p-6">
                  <div className="grid grid-cols-1
                    gap-4 sm:grid-cols-2">
                    <label className="block text-sm
                      font-medium text-gray-700">
                      School Code
                      <input
                        value={selected.code}
                        readOnly
                        className={`${inputClass} bg-gray-50`}
                      />
                    </label>
                    <label className="block text-sm
                      font-medium text-gray-700">
                      Organization
                      <input
                        value={getOrganizationName(
                          selected.organizationId
                        )}
                        readOnly
                        className={`${inputClass} bg-gray-50`}
                      />
                    </label>
                    {fields.map(field => (
                      <label
                        key={field.key}
                        className="block text-sm
                          font-medium text-gray-700"
                      >
                        {field.label}
                        <span className="text-red-600"> *</span>
                        <input
                          required
                          type={field.type}
                          value={form[field.key]}
                          maxLength={field.key === "phone"
                            ? 10
                            : 180}
                          onChange={event => {
                            setForm(previous => ({
                              ...previous,
                              [field.key]: event.target.value,
                            }));
                            setError("");
                          }}
                          className={inputClass}
                        />
                      </label>
                    ))}
                  </div>
                  <label className="block text-sm
                    font-medium text-gray-700">
                    School Address
                    <span className="text-red-600"> *</span>
                    <textarea
                      required
                      rows={3}
                      value={form.address}
                      onChange={event =>
                        setForm(previous => ({
                          ...previous,
                          address: event.target.value,
                        }))
                      }
                      className={inputClass}
                    />
                  </label>
                  {error && (
                    <p
                      role="alert"
                      className="rounded-md border border-red-200
                        bg-white p-3 text-sm text-red-700"
                    >
                      {error}
                    </p>
                  )}
                </div>
                <div className="flex justify-end gap-3
                  border-t border-gray-200 px-6 py-4">
                  <button
                    type="button"
                    onClick={closeDialog}
                    className={secondaryButton}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={primaryButton}
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            )}
            {/* Activate / Deactivate */}
            {mode === "status" && (
              <>
                <div className="space-y-4 p-6">
                  <p className="text-sm text-gray-700">
                    Do you want to{" "}
                    {selected.status === "Active"
                      ? "deactivate"
                      : "activate"}{" "}
                    <strong>{selected.name}</strong>?
                  </p>
                  <p className="rounded-lg border
                    border-gray-200 bg-gray-50 p-3
                    text-sm text-gray-600">
                    This action changes demonstration records only.
                    Live school access and student records
                    will not be affected.
                  </p>
                </div>
                <div className="flex justify-end gap-3
                  border-t border-gray-200 px-6 py-4">
                  <button
                    type="button"
                    onClick={closeDialog}
                    className={secondaryButton}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={changeStatus}
                    className={
                      selected.status === "Active"
                        ? "rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
                        : primaryButton
                    }
                  >
                    {selected.status === "Active"
                      ? "Deactivate"
                      : "Activate"}
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}