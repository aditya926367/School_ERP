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
  KeyRound,
  LogOut,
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
import { getSchools, getSchoolById } from "../../../../api/super-admin/school.api";
import { getSchoolAdmins, createSchoolAdmin, updateSchoolAdmin, updateSchoolAdminStatus, resetSchoolAdminPassword, revokeSchoolAdminSessions } from "../../../../api/super-admin/school-admin.api";
import type { SchoolAdminApiRecord, SchoolAdminSummary, UpdateSchoolAdminPayload } from "../types/school-admin-api.types";
import type { SchoolCampus } from "../types/school-api.types";
import DotsLoader from "../../../components/common/DotsLoader";
type SchoolOption = { id: string; name: string; code: string; status: string };
type SchoolAdminRecord = { id: string; schoolId: string; campusId: string; campusName: string; fullName: string; username: string; email: string; phone: string; status: string; createdAt: string; lastLoginAt: string; schoolName: string; schoolCode: string };
type SchoolAdminForm = { schoolId: string; campusId: string; fullName: string; username: string; email: string; phone: string; password: string; confirmPassword: string };
const emptySchoolAdminForm: SchoolAdminForm = { schoolId: "", campusId: "", fullName: "", username: "", email: "", phone: "", password: "", confirmPassword: "" };
function mapAdmin(row: SchoolAdminApiRecord): SchoolAdminRecord {
  return { id: row.id, schoolId: row.school_id, campusId: row.campus_id ?? "", campusName: row.campuses ? `${row.campuses.name} (${row.campuses.campus_code})` : "", fullName: row.full_name, username: row.username, email: row.email ?? "", phone: row.phone ?? "", status: row.status === "active" ? "Active" : row.status === "inactive" ? "Inactive" : row.status, createdAt: row.created_at.slice(0, 10), lastLoginAt: row.last_login_at ? new Date(row.last_login_at).toLocaleString() : "Never", schoolName: row.schools.name, schoolCode: row.schools.school_code };
}
function errorText(error: unknown) { return error instanceof Error ? error.message : "Request failed. Please try again."; }
function passwordError(password: string, confirm: string) {
  if (password.length < 12 || new TextEncoder().encode(password).length > 72) return "Password must be at least 12 characters and at most 72 UTF-8 bytes.";
  if (password !== confirm) return "Passwords do not match.";
  return "";
}
type DialogMode =
  | "add"
  | "edit"
  | "view"
  | "status"
  | "reset"
  | "revoke"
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
  const [schools, setSchools] = useState<SchoolOption[]>([]);
  const [records, setRecords] = useState<SchoolAdminRecord[]>([]);
  const [search, setSearch] = useState("");
  const [schoolFilter, setSchoolFilter] = useState("All");
  const [schoolError, setSchoolError] = useState("");
  const [schoolsLoading, setSchoolsLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [summary, setSummary] = useState<SchoolAdminSummary | null>(null);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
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
  const [campuses, setCampuses] = useState<SchoolCampus[]>([]);
  const [campusesLoading, setCampusesLoading] = useState(false);
  const [campusError, setCampusError] = useState("");
  // Load campuses of the selected school for Add/Edit
  useEffect(() => {
    if ((mode !== "add" && mode !== "edit") || !form.schoolId) {
      setCampuses([]);
      setCampusError("");
      setCampusesLoading(false);
      return;
    }
    const controller = new AbortController();
    setCampusesLoading(true);
    setCampuses([]);
    setCampusError("");
    getSchoolById(form.schoolId, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        setCampuses(result.campuses);
        if (mode === "add") {
          const main = result.campuses.find(item => item.is_main) ?? result.campuses[0];
          setForm(previous => previous.campusId ? previous : { ...previous, campusId: main?.id ?? "" });
        }
      })
      .catch(error => { if (!controller.signal.aborted) { setCampuses([]); setCampusError(errorText(error)); } })
      .finally(() => { if (!controller.signal.aborted) setCampusesLoading(false); });
    return () => controller.abort();
  }, [mode, form.schoolId]);
  useEffect(() => {
    const controller = new AbortController();
    setSchoolsLoading(true);
    setSchoolError("");
    async function loadSchools() {
      const all: SchoolOption[] = [];
      let next = 1;
      let pages = 1;
      do {
        const result = await getSchools({ page: next, limit: 100 }, controller.signal);
        all.push(...result.records.map(row => ({ id: row.id, name: row.name, code: row.school_code, status: String(row.status).toLowerCase() === "active" ? "Active" : "Inactive" })));
        pages = result.pagination.totalPages;
        next++;
      } while (next <= pages);
      if (!controller.signal.aborted) setSchools(all);
    }
    void loadSchools().catch(error => { if (!controller.signal.aborted) setSchoolError(errorText(error)); }).finally(() => { if (!controller.signal.aborted) setSchoolsLoading(false); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("schoolId");
    if (id) { const school = schools.find(item => item.id === id); if (school) { setSchoolFilter(school.code); setPage(1); } }
  }, [location.search, schools]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setListError("");
    const schoolId = schools.find(item => item.code === schoolFilter)?.id;
    const timer = window.setTimeout(() => {
      void getSchoolAdmins({ school_id: schoolId, search: search.trim() || undefined, status: statusFilter === "Active" ? "active" : statusFilter === "Inactive" ? "inactive" : undefined, page, limit: pageSize }, controller.signal)
        .then(result => {
          if (controller.signal.aborted) return;
          const pages = Math.max(1, result.pagination.totalPages);
          if (page > pages) { setPage(pages); return; }
          setRecords(result.records.map(mapAdmin));
          setSummary(result.summary);
          setTotalItems(result.pagination.total);
          setTotalPages(pages);
        }).catch(error => { if (!controller.signal.aborted) { setRecords([]); setSummary(null); setTotalItems(0); setTotalPages(1); setListError(errorText(error)); } })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [search, schoolFilter, statusFilter, page, pageSize, refresh, schools]);
  
  function getSchoolName(id: string) { return schools.find(item => item.id === id)?.name ?? records.find(item => item.schoolId === id)?.schoolName ?? "School unavailable"; }
  function getSchoolCode(id: string) { return schools.find(item => item.id === id)?.code ?? records.find(item => item.schoolId === id)?.schoolCode ?? ""; }
  const currentPage = page;
  const visibleRecords = records;
  const stats = [
    { label: "Total Admins", value: summary?.total_admins ?? "—", icon: Users },
    { label: "Active Admins", value: summary?.active_admins ?? "—", icon: UserCheck },
    { label: "Inactive Admins", value: summary?.inactive_admins ?? "—", icon: UserX },
    { label: "Assigned Schools", value: summary?.assigned_schools ?? "—", icon: School },
  ];
  // ========================================
  // DIALOG OPERATIONS
  // ========================================
  function closeDialog() {
    if (saving) return;
    setForm({ ...emptySchoolAdminForm });
    setMode(null);
    setSelected(null);
    setError("");
  }
  useEffect(() => {
    if (!mode) return;
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) {
        setForm({ ...emptySchoolAdminForm });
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
  }, [mode, saving]);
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
    action: "view" | "edit" | "status" | "reset" | "revoke"
  ) {
    setSelected(record);
    setForm({
      schoolId: record.schoolId,
      campusId: record.campusId,
      fullName: record.fullName,
      username: record.username,
      email: record.email,
      phone: record.phone,
      password: "",
      confirmPassword: "",
    });
    setError("");
    setMode(action);
  }
  // ========================================
  // SAVE RECORDS
  // ========================================
  async function saveAdmin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError("");
    const payload = { full_name: form.fullName.trim(), username: form.username.trim(), email: form.email.trim().toLowerCase(), phone: form.phone.trim() || null };
    if (payload.full_name.length < 3 || !/^[a-zA-Z0-9_.-]{3,100}$/.test(payload.username) || !payload.email) { setError("Enter a valid name, username and email."); return; }
    if (payload.phone && !/^[+0-9 ()-]{7,30}$/.test(payload.phone)) { setError("Enter a valid phone number."); return; }
    if (mode === "add") {
      if (!schools.some(item => item.id === form.schoolId && item.status === "Active")) { setError("Select an active school."); return; }
      const problem = passwordError(form.password, form.confirmPassword);
      if (problem) { setError(problem); return; }
    }
    if (campusesLoading) { setError("Wait for campus options to load."); return; }
    if (mode === "add" && (campusError || !form.campusId)) { setError("Select a valid campus before creating an administrator."); return; }
    const campusChanged = mode === "add" || form.campusId !== selected?.campusId;
    if (campusChanged && (campusError || !campuses.some(item => item.id === form.campusId))) { setError("Select a valid campus for this school."); return; }
    setSaving(true);
    try {
      if (mode === "add") {
        await createSchoolAdmin({ ...payload, school_id: form.schoolId, password: form.password, campus_id: form.campusId || null });
        setMessage("Administrator created successfully.");
        setSearch(""); setSchoolFilter("All"); setStatusFilter("All"); setPage(1);
        navigate(location.pathname, { replace: true });
      } else if (mode === "edit" && selected) {
        // Send only changed fields; campus is never cleared from here
        const changes: UpdateSchoolAdminPayload = {};
        if (payload.full_name !== selected.fullName) changes.full_name = payload.full_name;
        if (payload.username !== selected.username) changes.username = payload.username;
        if (payload.email !== selected.email.toLowerCase()) changes.email = payload.email;
        if ((payload.phone ?? "") !== selected.phone) changes.phone = payload.phone;
        if (form.campusId && form.campusId !== selected.campusId) changes.campus_id = form.campusId;
        if (Object.keys(changes).length === 0) { setError("No changes to save."); return; }
        await updateSchoolAdmin(selected.id, changes);
        const signedOut = changes.username !== undefined || changes.email !== undefined || changes.campus_id !== undefined;
        setMessage(signedOut ? "Administrator updated. Active sessions were signed out." : "Administrator updated successfully.");
      } else return;
      setMode(null); setSelected(null); setForm({ ...emptySchoolAdminForm }); setRefresh(value => value + 1);
    } catch (error) { setError(errorText(error)); }
    finally { setSaving(false); }
  }
  async function changeStatus() {
    if (!selected || saving) return;
    setSaving(true); setError("");
    try {
      const nextStatus = selected.status === "Active" ? "inactive" : "active";
      await updateSchoolAdminStatus(selected.id, nextStatus);
      setMessage(`Administrator marked ${nextStatus}.`);
      setMode(null); setSelected(null); setForm({ ...emptySchoolAdminForm }); setRefresh(value => value + 1);
    } catch (error) { setError(errorText(error)); }
    finally { setSaving(false); }
  }
  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || saving) return;
    const problem = passwordError(form.password, form.confirmPassword);
    if (problem) { setError(problem); return; }
    setSaving(true); setError("");
    try {
      const result = await resetSchoolAdminPassword(selected.id, form.password);
      setMessage(`Password reset for ${selected.fullName}. ${result.revoked_sessions} active session(s) signed out.`);
      setMode(null); setSelected(null); setForm({ ...emptySchoolAdminForm }); setRefresh(value => value + 1);
    } catch (error) { setError(errorText(error)); }
    finally { setSaving(false); }
  }
  async function revokeSessions() {
    if (!selected || saving) return;
    setSaving(true); setError("");
    try {
      const result = await revokeSchoolAdminSessions(selected.id);
      setMessage(`${result.revoked_sessions} active session(s) signed out for ${selected.fullName}.`);
      setMode(null); setSelected(null); setForm({ ...emptySchoolAdminForm }); setRefresh(value => value + 1);
    } catch (error) { setError(errorText(error)); }
    finally { setSaving(false); }
  }
  const iconButton = "flex h-8 w-8 items-center justify-center rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50";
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
          <button
            type="button"
            title="Reset password"
            aria-label={`Reset password of ${row.fullName}`}
            onClick={() => openRecord(row, "reset")}
            className={iconButton}
          >
            <KeyRound size={16} />
          </button>
          <button
            type="button"
            title="Sign out all sessions"
            aria-label={`Sign out all sessions of ${row.fullName}`}
            onClick={() => openRecord(row, "revoke")}
            className={iconButton}
          >
            <LogOut size={16} />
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
        description="Manage school administrator accounts and school assignments."
        actions={
          <button
            type="button"
            className={primaryButton}
            onClick={openAdd}
            disabled={schoolsLoading || !!schoolError}
          >
            <Plus size={18} />
            Add Admin
          </button>
        }
      />
      {schoolError && <p role="alert" className="text-sm text-red-700">School list: {schoolError}</p>}
      {listError && <div role="alert" className="text-sm text-red-700">{listError} <button type="button" onClick={() => setRefresh(value => value + 1)}>Retry</button></div>}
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
              value={typeof item.value === "number" ? item.value : "—"}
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
              data={loading ? [] : visibleRecords}
              columns={columns}
              rowKey={row => row.id}
              emptyState={
                <div className="py-8 text-center">
                  <Users
                    size={28}
                    className="mx-auto mb-3 text-gray-400"
                  />
                  <p className="font-medium text-gray-700">
                    {loading ? <DotsLoader size="sm" label="Loading administrators..." /> : listError ? "Unable to load administrators" : "No administrators found"}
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
          totalItems={totalItems}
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
                  : mode === "reset"
                  ? "Reset Password"
                  : mode === "revoke"
                  ? "Sign Out All Sessions"
                  : "Administrator Details"}
              </h2>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={closeDialog}
                    disabled={saving}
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
                      disabled={mode === "edit" || saving}
                      value={form.schoolId}
                      className={`${inputClass} disabled:bg-gray-50`}
                      onChange={event => {
                        setForm(previous => ({
                          ...previous,
                          schoolId: event.target.value,
                          campusId: "",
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
                  <label className="block text-sm font-medium text-gray-700">
                    Campus
                    <select
                      disabled={!form.schoolId || campusesLoading || saving}
                      value={form.campusId}
                      className={`${inputClass} disabled:bg-gray-50`}
                      onChange={event => {
                        setForm(previous => ({ ...previous, campusId: event.target.value }));
                        setError("");
                      }}
                    >
                      <option value="" disabled>
                        {!form.schoolId ? "Select a school first" : campusesLoading ? "Loading campuses..." : campuses.length ? "Select Campus" : "No campuses found"}
                      </option>
                      {campuses.map(item => (
                        <option key={item.id} value={item.id}>
                          {item.name}{item.campus_code ? ` - ${item.campus_code}` : ""}{item.is_main ? " (Main)" : ""}
                        </option>
                      ))}
                    </select>
                    {campusError && <span role="alert" className="text-xs text-red-700">Campuses: {campusError}</span>}
                    {mode === "edit" && <span className="text-xs text-gray-500">Changing username, email or campus signs the administrator out of active sessions.</span>}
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
                        {field.key !== "phone" && <span className="text-red-600"> *</span>}
                        <input
                          required={field.key !== "phone"}
                          disabled={saving}
                          type={field.type}
                          value={form[field.key]}
                          maxLength={
                            field.key === "phone" ? 30
                              : field.key === "username" ? 100
                              : field.key === "email" ? 254 : 180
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
                  {mode === "add" && <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-gray-700">
                      Password <span className="text-red-600">*</span>
                      <input type="password" autoComplete="new-password" required minLength={12} disabled={saving} value={form.password} className={inputClass} onChange={event => { setForm(previous => ({ ...previous, password: event.target.value })); setError(""); }} />
                      <span className="text-xs text-gray-500">At least 12 characters; maximum 72 UTF-8 bytes.</span>
                    </label>
                    <label className="block text-sm font-medium text-gray-700">
                      Confirm Password <span className="text-red-600">*</span>
                      <input type="password" autoComplete="new-password" required disabled={saving} value={form.confirmPassword} className={inputClass} onChange={event => { setForm(previous => ({ ...previous, confirmPassword: event.target.value })); setError(""); }} />
                    </label>
                  </div>}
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
                    disabled={saving}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || campusesLoading || (mode === "add" && (!!campusError || !form.campusId))}
                    className={primaryButton}
                  >
                    {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : mode === "add"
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
                      ["Campus", selected.campusName || "—"],
                      ["Email Address", selected.email],
                      ["Mobile Number", selected.phone || "—"],
                      ["Role", "School Admin"],
                      ["Created Date", selected.createdAt],
                      ["Last Login", selected.lastLoginAt],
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
                    disabled={saving}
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
                    This changes the real administrator account status.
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
                    disabled={saving}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={changeStatus}
                    disabled={saving}
                    className={
                      selected.status === "Active"
                        ? "rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
                        : primaryButton
                    }
                  >
                    {saving ? <DotsLoader size="sm" tone="inherit" label="Updating..." /> : selected.status === "Active"
                      ? "Deactivate"
                      : "Activate"}
                  </button>
                </div>
              </>
            )}
            {/* Reset password */}
            {mode === "reset" && selected && (
              <form onSubmit={resetPassword}>
                <div className="space-y-4 p-6">
                  <p className="text-sm text-gray-700">
                    Set a new password for <strong>{selected.fullName}</strong> ({selected.username}).
                  </p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-gray-700">
                      New Password <span className="text-red-600">*</span>
                      <input type="password" autoComplete="new-password" required minLength={12} disabled={saving} value={form.password} className={inputClass} onChange={event => { setForm(previous => ({ ...previous, password: event.target.value })); setError(""); }} />
                      <span className="text-xs text-gray-500">At least 12 characters; maximum 72 UTF-8 bytes.</span>
                    </label>
                    <label className="block text-sm font-medium text-gray-700">
                      Confirm Password <span className="text-red-600">*</span>
                      <input type="password" autoComplete="new-password" required disabled={saving} value={form.confirmPassword} className={inputClass} onChange={event => { setForm(previous => ({ ...previous, confirmPassword: event.target.value })); setError(""); }} />
                    </label>
                  </div>
                  <p className="rounded-md border border-gray-200 bg-gray-50 p-3 text-xs text-gray-600">
                    All active sessions of this administrator will be signed out.
                  </p>
                  {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                </div>
                <div className="flex justify-end gap-3 border-t border-gray-200 px-6 py-4">
                  <button type="button" className={secondaryButton} onClick={closeDialog} disabled={saving}>Cancel</button>
                  <button type="submit" disabled={saving} className={primaryButton}>{saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : "Reset Password"}</button>
                </div>
              </form>
            )}
            {/* Revoke sessions */}
            {mode === "revoke" && selected && (
              <>
                <div className="space-y-4 p-6">
                  <p className="text-sm text-gray-700">
                    Sign out <strong>{selected.fullName}</strong> from all devices?
                  </p>
                  <p className="text-sm text-gray-500">
                    The account stays active; they can log in again with their password.
                  </p>
                  {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                </div>
                <div className="flex justify-end gap-3 border-t border-gray-200 px-6 py-4">
                  <button type="button" className={secondaryButton} onClick={closeDialog} disabled={saving}>Cancel</button>
                  <button type="button" onClick={revokeSessions} disabled={saving} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">
                    {saving ? <DotsLoader size="sm" tone="inherit" label="Signing out..." /> : "Sign Out All Sessions"}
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
