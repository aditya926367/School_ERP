import { getSchoolTypes, getEducationBoards } from "../../../../api/super-admin/master-data.api";
import type { MasterValue } from "../types/master-data.types";
import type { UpdateSchoolPayload } from "../types/school-api.types";

import { useEffect, useRef, useState } from "react";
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
import {
  getSchools,
  getSchoolById,
  updateSchool,
  updateSchoolStatus,
} from "../../../../api/super-admin/school.api";
import { getOrganizations } from "../../../../api/super-admin/organization.api";
import type {
  OrganizationApiRecord,
} from "../types/organization-api.types";
import type {
  SchoolApiRecord,
} from "../types/school-api.types";

import type {
  SchoolRecord,
  SchoolEditForm,
} from "../types/school.types";
import DotsLoader from "../../../components/common/DotsLoader";
type DialogMode = "view" | "edit" | "status" | null;
const BASE = "/super-admin";
const primaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2 text-sm font-medium text-white hover:bg-[#202b75]";
const secondaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50";
const inputClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
type FullSchoolEditForm = SchoolEditForm & {
  schoolTypeId: string;
  educationBoardId: string;
  legalName: string;
  affiliationNumber: string;
  contactPerson: string;
  website: string;
  postalCode: string;
};
const additionalFields = {
  schoolTypeId: "",
  educationBoardId: "",
  legalName: "",
  affiliationNumber: "",
  contactPerson: "",
  website: "",
  postalCode: "",
};
type LiveSchoolRecord = SchoolRecord & {
  organizationName: string;
};
function mapSchool(
  row: SchoolApiRecord
): LiveSchoolRecord {
  if (
    row.status !== "active" &&
    row.status !== "inactive"
  ) {
    throw new Error("Unsupported school status.");
  }
  return {
    id: row.id,
    code: row.school_code,
    name: row.name,
    organizationId: row.organization_id ?? "",
    organizationName:
      row.organization_name ?? "Unassigned",
    board: row.education_board_name ?? "",
    city: row.city ?? "",
    state: row.state ?? "",
    email: row.email ?? "",
    phone: row.phone ?? "",
    address: row.address ?? "",
    studentCount: row.total_students ?? 0,
    status:
      row.status === "active"
        ? "Active"
        : "Inactive",
    createdAt: row.created_at.slice(0, 10),
  };
}
async function loadAllOrganizations(
  signal: AbortSignal
) {
  const records: OrganizationApiRecord[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const result = await getOrganizations(
      { page, limit: 100 },
      signal
    );
    records.push(...result.records);
    totalPages = result.pagination.totalPages;
    page++;
  } while (page <= totalPages);
  return Array.from(
    new Map(
      records.map(item => [item.id, item])
    ).values()
  );
}
async function loadSchoolSummary(
  signal: AbortSignal
) {
  let page = 1;
  let totalPages = 1;
  const records = new Map<string, SchoolApiRecord>();
  do {
    const result = await getSchools(
      { page, limit: 100 },
      signal
    );
    result.records.forEach(item =>
      records.set(item.id, item)
    );
    totalPages = result.pagination.totalPages;
    page++;
  } while (page <= totalPages);
  const schools = Array.from(records.values());
  return {
    total: schools.length,
    active: schools.filter(
      item => item.status === "active"
    ).length,
    inactive: schools.filter(
      item => item.status === "inactive"
    ).length,
    students: schools.reduce(
      (sum, item) => sum + (item.total_students ?? 0),
      0
    ),
  };
}const fields: {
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
  const [records, setRecords] =
    useState<LiveSchoolRecord[]>([]);
  const [organizations, setOrganizations] =
    useState<OrganizationApiRecord[]>([]);
  const [summary, setSummary] = useState<{
    total: number;
    active: number;
    inactive: number;
    students: number;
  } | null>(null);
  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [listError, setListError] = useState("");
  const [summaryError, setSummaryError] = useState("");
  const [organizationError, setOrganizationError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const operationLock = useRef(false);const [search, setSearch] = useState("");
  const [organization, setOrganization] = useState("All");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [mode, setMode] = useState<DialogMode>(null);
  const [selected, setSelected] =
    useState<LiveSchoolRecord | null>(null);
  const [form, setForm] = useState<FullSchoolEditForm>({ ...additionalFields,
    name: "",
    email: "",
    phone: "",
    city: "",
    state: "",
    address: "",
  });
  const [schoolTypes, setSchoolTypes] = useState<MasterValue[]>([]);
  const [boards, setBoards] = useState<MasterValue[]>([]);
  const [editReady, setEditReady] = useState(false);
  const [editLoadError, setEditLoadError] = useState("");
  const [editRetry, setEditRetry] = useState(0);
  const editId = selected?.id;
  useEffect(() => {
    if (mode !== "edit" || !editId) return;
    const controller = new AbortController();
    setEditReady(false);
    setEditLoadError("");
    Promise.all([
      getSchoolById(editId, controller.signal),
      getSchoolTypes(controller.signal),
      getEducationBoards(controller.signal),
    ]).then(([result, types, boardOptions]) => {
      if (controller.signal.aborted) return;
      const row = result.school;
      setForm({
        name: row.name,
        email: row.email ?? "",
        phone: row.phone ?? "",
        city: row.city ?? "",
        state: row.state ?? "",
        address: row.address ?? "",
        schoolTypeId: row.school_type_id ?? "",
        educationBoardId: row.education_board_id ?? "",
        legalName: row.legal_name ?? "",
        affiliationNumber: row.affiliation_number ?? "",
        contactPerson: row.contact_person ?? "",
        website: row.website ?? "",
        postalCode: row.postal_code ?? "",
      });
      setSchoolTypes(types);
      setBoards(boardOptions);
      if (!types.length || !boardOptions.length) {
        setEditLoadError("Required master data is unavailable.");
        return;
      }
      setEditReady(true);
    }).catch(cause => {
      if (!controller.signal.aborted) {
        setEditLoadError(
          cause instanceof Error
            ? cause.message
            : "Unable to load school profile."
        );
      }
    });
    return () => controller.abort();
  }, [mode, editId, editRetry]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState<string>(() => location.state?.message ?? "");
  const organizationOptions = organizations.map(item =>
    `${item.name} (${item.organization_code})`
  );
  const organizationId = organizations.find(item =>
    `${item.name} (${item.organization_code})` === organization
  )?.id;
  useEffect(() => {
    const controller = new AbortController();
    setOrganizationError("");
    loadAllOrganizations(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setOrganizations(data);
        }
      })
      .catch(cause => {
        if (!controller.signal.aborted) {
          setOrganizationError(
            cause instanceof Error
              ? cause.message
              : "Unable to load organizations."
          );
        }
      });
    return () => controller.abort();
  }, [refreshKey]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setListError("");
    setRecords([]);
    const timer = window.setTimeout(() => {
      getSchools({
        page,
        limit: pageSize,
        search: search.trim(),
        ...(organizationId
          ? { organization_id: organizationId }
          : {}),
        ...(status === "Active"
          ? { status: "active" as const }
          : status === "Inactive"
          ? { status: "inactive" as const }
          : {}),
      }, controller.signal)
        .then(data => {
          if (controller.signal.aborted) return;
          const lastPage = Math.max(
            1,
            data.pagination.totalPages
          );
          if (page > lastPage) {
            setPage(lastPage);
            return;
          }
          setRecords(data.records.map(mapSchool));
          setPagination(data.pagination);
        })
        .catch(cause => {
          if (!controller.signal.aborted) {
            setListError(
              cause instanceof Error
                ? cause.message
                : "Unable to load schools."
            );
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    page,
    pageSize,
    search,
    status,
    organizationId,
    refreshKey,
  ]);
  useEffect(() => {
    const controller = new AbortController();
    setSummary(null);
    setSummaryError("");
    loadSchoolSummary(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setSummary(data);
        }
      })
      .catch(cause => {
        if (!controller.signal.aborted) {
          setSummaryError(
            cause instanceof Error
              ? cause.message
              : "School summary unavailable."
          );
        }
      });
    return () => controller.abort();
  }, [refreshKey]);
  // Open edit dialog from School Details page.
  useEffect(() => {
    const id = location.state?.editSchoolId;
    if (typeof id !== "string") return;
    const controller = new AbortController();
    getSchoolById(id, controller.signal)
      .then(data => {
        if (controller.signal.aborted) return;
        const record = mapSchool(data.school);
        setEditReady(false); setSelected(record);
        setForm({ ...additionalFields, name: record.name,
          email: record.email,
          phone: record.phone,
          city: record.city,
          state: record.state,
          address: record.address,
        });
        setError("");
        setMode("edit");
      })
      .catch(cause => {
        if (!controller.signal.aborted) {
          setListError(
            cause instanceof Error
              ? cause.message
              : "School record unavailable."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          navigate(
            location.pathname + location.search,
            { replace: true, state: null }
          );
        }
      });
    return () => controller.abort();
  }, [
    location.state,
    location.pathname,
    location.search,
    navigate,
  ]);
  const totalPages = Math.max(
    1,
    pagination.totalPages
  );
  const currentPage = Math.min(page, totalPages);
  const visibleRecords = records;function resetFilters() {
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
      value: summary?.total ?? "-",
      icon: School,
    },
    {
      label: "Active Schools",
      value: summary?.active ?? "-",
      icon: CheckCircle,
    },
    {
      label: "Inactive Schools",
      value: summary?.inactive ?? "-",
      icon: CircleOff,
    },
    {
      label: "Total Students",
      value:
        summary?.students.toLocaleString("en-IN") ?? "-",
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
      if (event.key === "Escape" && !busy) {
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
  }, [mode, busy]);
  function openRecord(
    record: LiveSchoolRecord,
    action: "view" | "edit" | "status"
  ) {
    if (operationLock.current) return;
    setEditReady(false); setSelected(record);
    setError("");
    setForm({ ...additionalFields, name: record.name,
      email: record.email,
      phone: record.phone,
      city: record.city,
      state: record.state,
      address: record.address,
    });
    setMode(action);
  }
  async function saveSchool(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || operationLock.current || !editReady) return;
    setError("");
    if (!schoolTypes.some(item => item.id === form.schoolTypeId) ||
        !boards.some(item => item.id === form.educationBoardId)) {
      setError("Select an active school type and education board.");
      return;
    }
    if (!/^[1-9]\d{5}$/.test(form.postalCode.trim())) {
      setError("Enter a valid PIN code.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(form.phone.trim())) {
      setError("Enter a valid mobile number.");
      return;
    }
    const payload: UpdateSchoolPayload = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      address: form.address.trim(),
      school_type_id: form.schoolTypeId,
      education_board_id: form.educationBoardId,
      legal_name: form.legalName.trim() || null,
      affiliation_number: form.affiliationNumber.trim() || null,
      contact_person: form.contactPerson.trim(),
      website: form.website.trim() || null,
      postal_code: form.postalCode.trim(),
    };
    if (Object.values(payload).some(value => value === "")) {
      setError("Please complete all required fields.");
      return;
    }
    operationLock.current = true;
    setBusy(true);
    try {
      await updateSchool(selected.id, payload);
      setMessage("School profile updated successfully.");
      setRefreshKey(value => value + 1);
      closeDialog();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to update school."
      );
    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }async function changeStatus() {
    if (!selected || operationLock.current) return;
    operationLock.current = true;
    setBusy(true);
    setError("");
    try {
      const nextStatus =
        selected.status === "Active"
          ? "inactive"
          : "active";
      await updateSchoolStatus(
        selected.id,
        nextStatus
      );
      setMessage(
        `School marked ${nextStatus} successfully.`
      );
      setRefreshKey(value => value + 1);
      closeDialog();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to update school status."
      );
    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }const columns: DataTableColumn<LiveSchoolRecord>[] = [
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
      render: row => row.organizationName,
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
        Schools are retrieved from the platform database.
      </p>
      {loading && (
        <p className="text-sm text-gray-500">
          <DotsLoader size="sm" label="Loading schools..." />
        </p>
      )}
      {(listError || summaryError || organizationError) && (
        <div role="alert" className="rounded-lg border border-red-200 bg-white p-4 text-sm text-red-700">
          {[listError, summaryError, organizationError]
            .filter(Boolean)
            .join(" ")}
          <button
            type="button"
            className="ml-3 underline"
            onClick={() =>
              setRefreshKey(value => value + 1)
            }
          >
            Retry
          </button>
        </div>
      )}
      <p className="hidden">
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
              options={organizationOptions}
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
                    {loading ? <DotsLoader size="sm" label="Loading schools..." /> : listError ? "Schools unavailable" : "No schools found"}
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
          totalItems={pagination.total}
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
                onClick={closeDialog} disabled={busy}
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
                      ["Organization", selected.organizationName],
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
                    onClick={closeDialog} disabled={busy}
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
                {!editReady && (
                  <p className="p-4 text-sm text-gray-500" role="status">
                    {editLoadError || <DotsLoader size="sm" label="Loading latest school profile..." />}
                  </p>
                )}
                {editLoadError && (
                  <button
                    type="button"
                    className="ml-4 text-sm text-blue-600 underline"
                    onClick={() => setEditRetry(value => value + 1)}
                  >
                    Retry
                  </button>
                )}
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
                        value={selected.organizationName}
                        readOnly
                        className={`${inputClass} bg-gray-50`}
                      />
                    </label>
                    {([
                      ["schoolTypeId", "School Type", schoolTypes],
                      ["educationBoardId", "Education Board", boards],
                    ] as const).map(([key, label, options]) => (
                      <label key={key} className="block text-sm font-medium text-gray-700">
                        {label} *
                        <select
                          required
                          disabled={!editReady || busy}
                          value={form[key]}
                          className={inputClass}
                          onChange={event => setForm(previous => ({
                            ...previous,
                            [key]: event.target.value,
                          }))}
                        >
                          <option value="">Select {label}</option>
                          {options.map(item => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                    {([
                      ["legalName", "Legal Name", "text", false, 200],
                      ["affiliationNumber", "Affiliation Number", "text", false, 100],
                      ["contactPerson", "Contact Person", "text", true, 180],
                      ["website", "Website", "url", false, 250],
                      ["postalCode", "PIN Code", "text", true, 6],
                    ] as const).map(([key, label, type, required, maxLength]) => (
                      <label key={key} className="block text-sm font-medium text-gray-700">
                        {label}{required ? " *" : ""}
                        <input
                          type={type}
                          required={required}
                          disabled={!editReady || busy}
                          maxLength={maxLength}
                          value={form[key]}
                          className={inputClass}
                          onChange={event => setForm(previous => ({
                            ...previous,
                            [key]: event.target.value,
                          }))}
                        />
                      </label>
                    ))}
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
                          value={form[field.key]} disabled={!editReady || busy}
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
                      value={form.address} disabled={!editReady || busy}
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
                    onClick={closeDialog} disabled={busy}
                    className={secondaryButton}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit" disabled={busy || !editReady}
                    className={primaryButton}
                  >
                    {busy ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : "Save Changes"}
                  </button>
                </div>
              </form>
            )}
            {/* Activate / Deactivate */}
            {mode === "status" && error && (
              <p role="alert" className="p-4 text-sm text-red-700">{error}</p>
            )}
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
                    Deactivation blocks school access and revokes active school sessions. Existing student records are retained.
                  </p>
                </div>
                <div className="flex justify-end gap-3
                  border-t border-gray-200 px-6 py-4">
                  <button
                    type="button"
                    onClick={closeDialog} disabled={busy}
                    className={secondaryButton}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={changeStatus} disabled={busy}
                    className={
                      selected.status === "Active"
                        ? "rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
                        : primaryButton
                    }
                  >
                    {busy ? <DotsLoader size="sm" tone="inherit" label="Updating..." /> : selected.status === "Active"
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