import { useState, useEffect } from "react";
import type { FormEvent } from "react";
import {
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  Users,
  UserCheck,
  UserX,
  School,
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
import { getPreviewSchools } from "../utils/schoolPreviewStore";
import {
  getPreviewSchoolAdmins,
  savePreviewSchoolAdmins,
} from "../utils/schoolAdminPreviewStore";
import {
  emptySchoolAdminForm,
} from "../types/schoolAdmin.types";
import type {
  SchoolAdminRecord,
  SchoolAdminForm,
} from "../types/schoolAdmin.types";
type DialogMode =
  | "add"
  | "edit"
  | "view"
  | "status"
  | null;
const BASE = "/super-admin";
const primaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2 text-sm font-medium text-white hover:bg-[#202b75]";
const secondaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50";
const inputClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
export default function SchoolAdmins() {
  const navigate = useNavigate();
  const location = useLocation();
  const [schools] = useState(getPreviewSchools);
  const [records, setRecords] = useState(
    getPreviewSchoolAdmins
  );
  const [search, setSearch] = useState("");
  const [schoolFilter, setSchoolFilter] = useState(() => {
    const schoolId = new URLSearchParams(
      location.search
    ).get("schoolId");
    return schools.find(s => s.id === schoolId)?.code ?? "All";
  });
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [mode, setMode] = useState<DialogMode>(null);
  const [selected, setSelected] =
    useState<SchoolAdminRecord | null>(null);
  const [form, setForm] = useState<SchoolAdminForm>({
    ...emptySchoolAdminForm,
  });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  function getSchoolName(id: string) {
    return schools.find(
      item => item.id === id
    )?.name ?? "School unavailable";
  }
  function getSchoolCode(id: string) {
    return schools.find(
      item => item.id === id
    )?.code ?? "";
  }
  // ========================================
  // SEARCH AND FILTER
  // ========================================
  const filtered = records.filter(item => {
    const text = [
      item.fullName,
      item.username,
      item.email,
      getSchoolName(item.schoolId),
      getSchoolCode(item.schoolId),
    ].join(" ").toLowerCase();
    return (
      text.includes(search.trim().toLowerCase()) &&
      (
        schoolFilter === "All" ||
        schoolFilter === "" ||
        getSchoolCode(item.schoolId) === schoolFilter
      ) &&
      (
        statusFilter === "All" ||
        statusFilter === "" ||
        item.status === statusFilter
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
  const stats = [
    {
      label: "Total Admins",
      value: records.length,
      icon: Users,
    },
    {
      label: "Active Admins",
      value: records.filter(
        item => item.status === "Active"
      ).length,
      icon: UserCheck,
    },
    {
      label: "Inactive Admins",
      value: records.filter(
        item => item.status === "Inactive"
      ).length,
      icon: UserX,
    },
    {
      label: "Assigned Schools",
      value: new Set(
        records.map(item => item.schoolId)
      ).size,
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
    document.addEventListener(
      "keydown", handleEscape
    );
    return () => {
      document.removeEventListener(
        "keydown", handleEscape
      );
    };
  }, [mode]);
  function openAdd() {
    const schoolId = schools.find(
      item =>
        item.code === schoolFilter &&
        item.status === "Active"
    )?.id ?? "";
    setForm({
      ...emptySchoolAdminForm,
      schoolId,
    });
    setSelected(null);
    setError("");
    setMode("add");
  }
  function openRecord(
    record: SchoolAdminRecord,
    action: "view" | "edit" | "status"
  ) {
    setSelected(record);
    setForm({
      schoolId: record.schoolId,
      fullName: record.fullName,
      username: record.username,
      email: record.email,
      phone: record.phone,
    });
    setError("");
    setMode(action);
  }
  // ========================================
  // SAVE RECORDS
  // ========================================
  function commit(
    next: SchoolAdminRecord[],
    feedback: string
  ) {
    try {
      savePreviewSchoolAdmins(next);
      setRecords(next);
      setMessage(feedback);
      closeDialog();
      return true;
    } catch {
      setError(
        "Unable to save demonstration records."
      );
      return false;
    }
  }
  function saveAdmin(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    const cleaned: SchoolAdminForm = {
      schoolId: form.schoolId,
      fullName: form.fullName.trim(),
      username: form.username.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
    };
    if (Object.values(cleaned).some(value => !value)) {
      setError("Please complete all required fields.");
      return;
    }
    const school = schools.find(
      item => item.id === cleaned.schoolId
    );
    if (!school) {
      setError("Select a valid school.");
      return;
    }
    if (mode === "add" && school.status !== "Active") {
      setError(
        "New administrators can only be assigned to active schools."
      );
      return;
    }
    if (!/^[a-zA-Z0-9._-]{4,40}$/.test(cleaned.username)) {
      setError(
        "Username must contain 4-40 letters, numbers, dots, underscores or hyphens."
      );
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleaned.phone)) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }
    if (records.some(item =>
      item.id !== selected?.id &&
      item.username.toLowerCase() === cleaned.username.toLowerCase()
    )) {
      setError("Username already exists.");
      return;
    }
    if (records.some(item =>
      item.id !== selected?.id &&
      item.schoolId === cleaned.schoolId &&
      item.email.toLowerCase() === cleaned.email
    )) {
      setError(
        "This email is already assigned to the selected school."
      );
      return;
    }
    if (mode === "edit" && selected) {
      const next = records.map(item =>
        item.id === selected.id
          ? { ...item, ...cleaned }
          : item
      );
      commit(next, "Administrator updated in preview.");
    } else if (mode === "add") {
      const record: SchoolAdminRecord = {
        ...cleaned,
        id: crypto.randomUUID(),
        status: "Active",
        createdAt: new Date().toISOString().slice(0, 10),
      };
      if (commit(
        [record, ...records],
        "Administrator record created in preview. No login account was created."
      )) {
        setSearch("");
        setSchoolFilter("All");
        setStatusFilter("All");
        setPage(1);
      }
    }
  }
  function changeStatus() {
    if (!selected) return;
    const nextStatus =
      selected.status === "Active"
        ? "Inactive"
        : "Active";
    const school = schools.find(
      item => item.id === selected.schoolId
    );
    if (
      nextStatus === "Active" &&
      school?.status !== "Active"
    ) {
      setError(
        "An administrator cannot be activated while the assigned school is inactive or unavailable."
      );
      return;
    }
    const next = records.map(item =>
      item.id === selected.id
        ? { ...item, status: nextStatus } as SchoolAdminRecord
        : item
    );
    commit(
      next,
      `Administrator marked ${nextStatus.toLowerCase()} in preview.`
    );
  }
  // ========================================
  // TABLE COLUMNS
  // ========================================
  const columns: DataTableColumn<SchoolAdminRecord>[] = [
    {
      key: "name",
      header: "Administrator",
      render: row => (
        <div>
          <p className="font-medium text-gray-900">
            {row.fullName}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {row.username}
          </p>
        </div>
      ),
    },
    {
      key: "school",
      header: "Assigned School",
      render: row => (
        <div>
          <p className="text-sm text-gray-700">
            {getSchoolName(row.schoolId)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {getSchoolCode(row.schoolId)}
          </p>
        </div>
      ),
    },
    {
      key: "contact",
      header: "Contact",
      render: row => (
        <div>
          <p>{row.email}</p>
          <p className="mt-1 text-xs text-gray-500">
            {row.phone}
          </p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: () => "School Admin",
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
            title={row.status === "Active"
              ? "Deactivate"
              : "Activate"}
            aria-label={`Change status of ${row.fullName}`}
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
  const fields: {
    key: "fullName" | "username" | "email" | "phone";
    label: string;
    type: string;
  }[] = [
    {
      key: "fullName",
      label: "Full Name",
      type: "text",
    },
    {
      key: "username",
      label: "Username",
      type: "text",
    },
    {
      key: "email",
      label: "Email Address",
      type: "email",
    },
    {
      key: "phone",
      label: "Mobile Number",
      type: "tel",
    },
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        title="School Admins"
        description="Manage school administrator records and school assignments."
        actions={
          <button
            type="button"
            className={primaryButton}
            onClick={openAdd}
          >
            <Plus size={18} />
            Add Admin
          </button>
        }
      />
      <p className="text-xs text-gray-500">
        Demonstration records only. No actual login accounts are created.
      </p>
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
      {/* Shared summary cards */}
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
      {/* Administrator listing */}
      <section className="min-w-0 rounded-xl
        border border-gray-200 bg-white shadow-sm">
        <div className="space-y-4 p-5">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              School Administrator List
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              View and manage school administrators.
            </p>
          </div>
          <div className="flex flex-col gap-3
            sm:flex-row sm:flex-wrap sm:items-center">
            <div className="w-full sm:max-w-xs">
              <SearchBar
                value={search}
                placeholder="Search administrators..."
                onChange={value => {
                  setSearch(value);
                  setPage(1);
                }}
              />
            </div>
            <FilterSelect
              value={schoolFilter}
              options={schools.map(item => item.code)}
              placeholder="All schools"
              onChange={value => {
                setSchoolFilter(value);
                setPage(1);
              }}
              className="!mt-0 !w-auto"
            />
            <FilterSelect
              value={statusFilter}
              options={["Active", "Inactive"]}
              placeholder="All statuses"
              onChange={value => {
                setStatusFilter(value);
                setPage(1);
              }}
              className="!mt-0 !w-auto"
            />
            <button
              type="button"
              className={secondaryButton}
              onClick={() => {
                setSearch("");
                setSchoolFilter("All");
                setStatusFilter("All");
                setPage(1);
                navigate(location.pathname, {
                  replace: true,
                });
              }}
            >
              <RotateCcw size={16} />
              Reset
            </button>
          </div>
          <div className="overflow-x-auto">
            <DataTable
              data={visibleRecords}
              columns={columns}
              rowKey={row => row.id}
              emptyState={
                <div className="py-8 text-center">
                  <Users
                    size={28}
                    className="mx-auto mb-3 text-gray-400"
                  />
                  <p className="font-medium text-gray-700">
                    No administrators found
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    Try changing the filters or add an administrator.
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
      {/* Administrator dialogs */}
      {mode && (
        <div className="fixed inset-0 z-[100]
          flex items-center justify-center bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-dialog-title"
            className="max-h-[90vh] w-full max-w-2xl
              overflow-y-auto rounded-xl border
              border-gray-200 bg-white shadow-lg"
          >
            <div className="flex items-center justify-between
              gap-3 border-b border-gray-200 px-6 py-4">
              <h2
                id="admin-dialog-title"
                className="text-lg font-semibold text-gray-900"
              >
                {mode === "add"
                  ? "Add School Admin"
                  : mode === "edit"
                  ? "Edit School Admin"
                  : mode === "status"
                  ? "Change Administrator Status"
                  : "Administrator Details"}
              </h2>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={closeDialog}
                className="rounded-md p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>
            {/* Add and Edit */}
            {(mode === "add" || mode === "edit") && (
              <form onSubmit={saveAdmin}>
                <div className="space-y-5 p-6">
                  <label className="block text-sm
                    font-medium text-gray-700">
                    Assigned School
                    <span className="text-red-600"> *</span>
                    <select
                      required
                      disabled={mode === "edit"}
                      value={form.schoolId}
                      className={`${inputClass} disabled:bg-gray-50`}
                      onChange={event => {
                        setForm(previous => ({
                          ...previous,
                          schoolId: event.target.value,
                        }));
                        setError("");
                      }}
                    >
                      <option value="" disabled>
                        Select School
                      </option>
                      {schools.filter(item =>
                        item.status === "Active" ||
                        item.id === form.schoolId
                      ).map(item => (
                        <option key={item.id} value={item.id}>
                          {item.name} - {item.code}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="grid grid-cols-1
                    gap-4 sm:grid-cols-2">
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
                          maxLength={
                            field.key === "phone" ? 10
                              : field.key === "username" ? 40
                              : 180
                          }
                          className={inputClass}
                          onChange={event => {
                            setForm(previous => ({
                              ...previous,
                              [field.key]: event.target.value,
                            }));
                            setError("");
                          }}
                        />
                      </label>
                    ))}
                  </div>
                  <label className="block text-sm
                    font-medium text-gray-700">
                    Role
                    <input
                      readOnly
                      value="School Admin"
                      className={`${inputClass} bg-gray-50`}
                    />
                  </label>
                  <p className="rounded-md border
                    border-gray-200 bg-gray-50 p-3
                    text-xs text-gray-600">
                    This form creates a demonstration record only.
                    Password generation, login access and account
                    invitations will be implemented with backend authentication.
                  </p>
                  {error && (
                    <p
                      role="alert"
                      className="text-sm text-red-700"
                    >
                      {error}
                    </p>
                  )}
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
                    type="submit"
                    className={primaryButton}
                  >
                    {mode === "add"
                      ? "Create Admin"
                      : "Save Changes"}
                  </button>
                </div>
              </form>
            )}
            {/* View */}
            {mode === "view" && selected && (
              <>
                <div className="space-y-6 p-6">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12
                      shrink-0 items-center justify-center
                      rounded-lg bg-blue-50">
                      <Users
                        size={24}
                        className="text-blue-600"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-gray-900">
                        {selected.fullName}
                      </h3>
                      <p className="mt-1 text-sm text-gray-500">
                        {selected.username}
                      </p>
                    </div>
                    <StatusBadge status={selected.status} />
                  </div>
                  <div className="grid grid-cols-1
                    gap-5 sm:grid-cols-2">
                    {[
                      ["Assigned School", getSchoolName(selected.schoolId)],
                      ["School Code", getSchoolCode(selected.schoolId)],
                      ["Email Address", selected.email],
                      ["Mobile Number", selected.phone],
                      ["Role", "School Admin"],
                      ["Created Date", selected.createdAt],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <p className="text-xs text-gray-500">
                          {label}
                        </p>
                        <p className="mt-1 break-words
                          text-sm font-medium text-gray-900">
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
                    className={secondaryButton}
                    onClick={() =>
                      navigate(
                        `${BASE}/schools/${encodeURIComponent(selected.schoolId)}`
                      )
                    }
                  >
                    View School
                  </button>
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
                    Edit Admin
                  </button>
                </div>
              </>
            )}
            {/* Status confirmation */}
            {mode === "status" && selected && (
              <>
                <div className="space-y-4 p-6">
                  <p className="text-sm text-gray-700">
                    Do you want to{" "}
                    {selected.status === "Active"
                      ? "deactivate"
                      : "activate"}{" "}
                    <strong>{selected.fullName}</strong>?
                  </p>
                  <p className="text-sm text-gray-500">
                    Assigned school: {getSchoolName(selected.schoolId)}
                  </p>
                  <p className="rounded-md border
                    border-gray-200 bg-gray-50 p-3
                    text-xs text-gray-600">
                    Only the demonstration status will change.
                    No real account access will be affected.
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
                    className={secondaryButton}
                    onClick={closeDialog}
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