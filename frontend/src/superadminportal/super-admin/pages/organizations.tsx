import { getPreviewOrganizations, savePreviewOrganizations } from "../utils/organizationPreviewStore";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  Building2,
  School,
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
import {
  emptyOrganizationForm,
} from "../data/organizations.data";
import type {
  Organization,
  OrganizationForm,
} from "../types/organization.types";
type DialogMode =
  | "add"
  | "view"
  | "edit"
  | "status"
  | null;
const primaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2 text-sm font-medium text-white hover:bg-[#202b75] disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50";
const inputClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const panel =
  "rounded-xl border border-gray-200 bg-white shadow-sm";
const formFields: {
  key: keyof OrganizationForm;
  label: string;
  type: string;
}[] = [
  {
    key: "name",
    label: "Organization Name",
    type: "text",
  },
  {
    key: "ownerName",
    label: "Owner Name",
    type: "text",
  },
  {
    key: "email",
    label: "Email Address",
    type: "email",
  },
  {
    key: "phone",
    label: "Contact Number",
    type: "tel",
  },
  {
    key: "city",
    label: "City",
    type: "text",
  },
];
export default function Organizations() {
  // Shared organization preview records.
  const [records, updateRecords] = useState<Organization[]>(
    getPreviewOrganizations
  );
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [mode, setMode] = useState<DialogMode>(null);
  const [selected, setSelected] =
    useState<Organization | null>(null);
  const [form, setForm] =
    useState<OrganizationForm>({
      ...emptyOrganizationForm,
    });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  function setRecords(
    updater: (previous: Organization[]) => Organization[]
  ) {
    const next = updater(records);
    savePreviewOrganizations(next);
    updateRecords(next);
  }
  // ========================================
  // SEARCH AND FILTER
  // ========================================
  const filtered = records.filter(item => {
    const searchValue = [
      item.code,
      item.name,
      item.ownerName,
      item.email,
      item.city,
    ].join(" ").toLowerCase();
    return (
      searchValue.includes(search.trim().toLowerCase()) &&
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
  // ========================================
  // STATISTICS
  // ========================================
  const stats = [
    {
      label: "Total Organizations",
      value: records.length,
      icon: Building2,
    },
    {
      label: "Active Organizations",
      value: records.filter(r => r.status === "Active").length,
      icon: CheckCircle,
    },
    {
      label: "Inactive Organizations",
      value: records.filter(r => r.status === "Inactive").length,
      icon: CircleOff,
    },
    {
      label: "Registered Schools",
      value: records.reduce(
        (sum, item) => sum + item.schoolCount,
        0
      ),
      icon: School,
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
      document.removeEventListener("keydown", handleEscape);
    };
  }, [mode]);
  function openAdd() {
    setForm({ ...emptyOrganizationForm });
    setSelected(null);
    setError("");
    setMode("add");
  }
  function openRecord(
    record: Organization,
    action: "view" | "edit" | "status"
  ) {
    setSelected(record);
    setError("");
    setForm({
      name: record.name,
      ownerName: record.ownerName,
      email: record.email,
      phone: record.phone,
      city: record.city,
      address: record.address,
    });
    setMode(action);
  }
  function updateField(
    key: keyof OrganizationForm,
    value: string
  ) {
    setForm(previous => ({
      ...previous,
      [key]: value,
    }));
    setError("");
  }
  // ========================================
  // SAVE ORGANIZATION
  // ========================================
  function saveOrganization(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    const cleaned: OrganizationForm = {
      name: form.name.trim(),
      ownerName: form.ownerName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      city: form.city.trim(),
      address: form.address.trim(),
    };
    if (Object.values(cleaned).some(value => !value)) {
      setError("Please complete all required fields.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleaned.phone)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    const duplicate = records.some(item =>
      item.id !== selected?.id &&
      item.name.toLowerCase() === cleaned.name.toLowerCase()
    );
    if (duplicate) {
      setError("An organization with this name already exists.");
      return;
    }
    if (mode === "edit" && selected) {
      setRecords(previous =>
        previous.map(item =>
          item.id === selected.id
            ? { ...item, ...cleaned }
            : item
        )
      );
      setMessage("Organization updated in preview.");
    } else if (mode === "add") {
      const nextCode = Math.max(
        0,
        ...records.map(item =>
          Number(item.code.replace(/\D/g, "")) || 0
        )
      ) + 1;
      const newRecord: Organization = {
        ...cleaned,
        id: crypto.randomUUID(),
        code: `ORG${String(nextCode).padStart(3, "0")}`,
        schoolCount: 0,
        status: "Active",
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setRecords(previous => [
        newRecord,
        ...previous,
      ]);
      setSearch("");
      setStatus("All");
      setPage(1);
      setMessage("Organization created in preview.");
    }
    closeDialog();
  }
  // ========================================
  // ACTIVATE / DEACTIVATE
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
      `Organization marked ${nextStatus.toLowerCase()} in preview.`
    );
    closeDialog();
  }
  // ========================================
  // SHARED DATA TABLE
  // ========================================
  const columns: DataTableColumn<Organization>[] = [
    {
      key: "name",
      header: "Organization",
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
      key: "owner",
      header: "Owner",
      render: row => (
        <div>
          <p className="text-sm text-gray-700">
            {row.ownerName}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {row.email}
          </p>
        </div>
      ),
    },
    {
      key: "city",
      header: "City",
      render: row => row.city,
    },
    {
      key: "schools",
      header: "Schools",
      render: row => (
        <span className="font-medium tabular-nums text-gray-900">
          {row.schoolCount}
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
            onView={() => openRecord(row, "view")}
            onEdit={() => openRecord(row, "edit")}
          />
          <button
            type="button"
            aria-label={`Change status of ${row.name}`}
            title={row.status === "Active"
              ? "Deactivate"
              : "Activate"}
            onClick={() => openRecord(row, "status")}
            className="flex h-8 w-8 items-center
              justify-center rounded-md border border-gray-200
              text-gray-600 hover:bg-gray-50"
          >
            <Power size={16} />
          </button>
        </div>
      ),
    },
  ];
  return (
    <div className="space-y-6">
      {/* Page heading */}
      <PageHeader
        title="Organizations"
        description="Manage school owners and registered organizations."
        actions={
          <button
            type="button"
            className={primaryButton}
            onClick={openAdd}
          >
            <Plus size={18} />
            Add Organization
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
          className="flex items-center justify-between
            gap-3 rounded-lg border border-green-200
            bg-white px-4 py-3 text-sm text-green-700"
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
      {/* Summary cards */}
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
      {/* Organizations listing */}
      <section className={panel}>
        <div className="space-y-4 p-5">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Organization List
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              View and manage registered organizations.
            </p>
          </div>
          {/* Shared search and filters */}
          <div className="flex flex-col gap-3
            sm:flex-row sm:flex-wrap sm:items-center">
            <div className="w-full sm:max-w-sm">
              <SearchBar
                value={search}
                placeholder="Search organization or owner..."
                onChange={value => {
                  setSearch(value);
                  setPage(1);
                }}
              />
            </div>
            <FilterSelect
              value={status}
              options={["Active", "Inactive"]}
              placeholder="All"
              onChange={value => {
                setStatus(value);
                setPage(1);
              }}
              className="!mt-0 !w-auto"
            />
            <button
              type="button"
              className={secondaryButton}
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
          {/* Shared data table */}
          <div className="overflow-x-auto">
            <DataTable
              data={visibleRecords}
              columns={columns}
              rowKey={row => row.id}
              emptyState={
                <div className="py-8 text-center">
                  <Building2
                    size={28}
                    className="mx-auto mb-3 text-gray-400"
                  />
                  <p className="font-medium text-gray-700">
                    No organizations found
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    Try a different search or filter.
                  </p>
                </div>
              }
            />
          </div>
        </div>
        {/* Shared pagination */}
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
      {/* Organization dialog */}
      {mode && (
        <div className="fixed inset-0 z-[100]
          flex items-center justify-center bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="organization-dialog-title"
            className="max-h-[90vh] w-full max-w-2xl
              overflow-y-auto rounded-xl border
              border-gray-200 bg-white shadow-lg"
          >
            {/* Dialog heading */}
            <div className="flex items-center justify-between
              gap-3 border-b border-gray-200 px-6 py-4">
              <div>
                <h2
                  id="organization-dialog-title"
                  className="text-lg font-semibold text-gray-900"
                >
                  {mode === "add"
                    ? "Add Organization"
                    : mode === "edit"
                    ? "Edit Organization"
                    : mode === "status"
                    ? "Change Organization Status"
                    : "Organization Details"}
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Organization management preview
                </p>
              </div>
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
            {/* Add / Edit form */}
            {(mode === "add" || mode === "edit") && (
              <form onSubmit={saveOrganization}>
                <div className="space-y-4 p-6">
                  <div className="grid grid-cols-1
                    gap-4 sm:grid-cols-2">
                    {formFields.map(field => (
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
                          onChange={event =>
                            updateField(
                              field.key,
                              event.target.value
                            )
                          }
                          className={inputClass}
                          maxLength={field.key === "phone"
                            ? 10
                            : 180}
                        />
                      </label>
                    ))}
                  </div>
                  <label className="block text-sm
                    font-medium text-gray-700">
                    Organization Address
                    <span className="text-red-600"> *</span>
                    <textarea
                      required
                      rows={3}
                      maxLength={500}
                      value={form.address}
                      onChange={event =>
                        updateField("address", event.target.value)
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
                <div className="flex flex-wrap justify-end
                  gap-3 border-t border-gray-200 px-6 py-4">
                  <button
                    type="button"
                    className={secondaryButton}
                    onClick={closeDialog}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={primaryButton}
                  >
                    {mode === "add"
                      ? "Create Organization"
                      : "Save Changes"}
                  </button>
                </div>
              </form>
            )}
            {/* View organization */}
            {mode === "view" && selected && (
              <>
                <div className="p-6">
                  <div className="mb-6 flex items-center gap-4">
                    <div className="flex h-12 w-12
                      shrink-0 items-center justify-center
                      rounded-lg bg-blue-50">
                      <Building2
                        size={24}
                        className="text-blue-600"
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-gray-900">
                        {selected.name}
                      </h3>
                      <p className="mt-1 text-sm text-gray-500">
                        {selected.code}
                      </p>
                    </div>
                    <div className="ml-auto">
                      <StatusBadge status={selected.status} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-5
                    sm:grid-cols-2">
                    {[
                      ["Owner Name", selected.ownerName],
                      ["Email", selected.email],
                      ["Contact Number", selected.phone],
                      ["City", selected.city],
                      ["Registered Schools", selected.schoolCount],
                      ["Created Date", selected.createdAt],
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
                <div className="flex justify-end gap-3
                  border-t border-gray-200 px-6 py-4">
                  <button
                    type="button"
                    className={secondaryButton}
                    onClick={closeDialog}
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    className={primaryButton}
                    onClick={() => openRecord(selected, "edit")}
                  >
                    Edit Organization
                  </button>
                </div>
              </>
            )}
            {/* Status confirmation */}
            {mode === "status" && selected && (
              <>
                <div className="space-y-3 p-6">
                  <p className="text-sm text-gray-700">
                    Do you want to {
                      selected.status === "Active"
                        ? "deactivate"
                        : "activate"
                    }{" "}
                    <strong>{selected.name}</strong>?
                  </p>
                  <p className="text-sm text-gray-500">
                    This organization currently has{" "}
                    {selected.schoolCount} registered school(s).
                  </p>
                  <p className="rounded-md border
                    border-gray-200 bg-gray-50 p-3
                    text-xs text-gray-600">
                    This is a frontend demonstration.
                    School access and live records will not be affected.
                  </p>
                </div>
                <div className="flex justify-end gap-3
                  border-t border-gray-200 px-6 py-4">
                  <button
                    type="button"
                    className={secondaryButton}
                    onClick={closeDialog}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={
                      selected.status === "Active"
                        ? "rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
                        : primaryButton
                    }
                    onClick={changeStatus}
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