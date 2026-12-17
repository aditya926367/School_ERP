// Admin > Staff Attendance
// Loads the day's register from GET /api/admin/staff-attendance and saves with
// POST /api/admin/staff-attendance/bulk (table: staff_attendance, one row per staff per day).

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Download,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  BriefcaseBusiness,
  CircleHelp,
  Save,
  RefreshCw,
  CheckCheck,
} from "lucide-react";

import DataTable from "../../components/common/DataTable";
import DotsLoader from "../../components/common/DotsLoader";
import FilterSelect from "../../components/common/FilterSelect";
import PageHeader from "../../components/common/PageHeader";
import SearchBar from "../../components/common/SearchBar";
import StatusBadge from "../../components/common/StatusBadge";
import SummaryCard from "../../components/common/SummaryCard";
import Pagination from "../../components/common/Pagination";

import {
  getStaffAttendance,
  saveStaffAttendance,
  type StaffAttendanceDay,
  type StaffAttendanceRow,
  type StaffAttendanceStatus,
} from "../../../api/admin/staffAttendanceApi";

const STATUS_OPTIONS: { value: StaffAttendanceStatus; label: string }[] = [
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
  { value: "late", label: "Late" },
  { value: "leave", label: "Leave" },
];
const PAGE_SIZES = [5, 10, 20, 50];

type Draft = { status: StaffAttendanceStatus | ""; remarks: string };
type Notice = { kind: "success" | "error"; text: string } | null;

function getToday() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

const fullName = (s: StaffAttendanceRow) => `${s.first_name} ${s.last_name ?? ""}`.trim();
const staffTypeLabel = (t: string) => (t === "teaching" ? "Teaching" : t === "non_teaching" ? "Non-teaching" : t);

function draftFromRow(row: StaffAttendanceRow): Draft {
  return { status: row.attendance_status ?? "", remarks: row.remarks ?? "" };
}

// Why a row cannot be marked on this date (null = it can)
function lockReason(row: StaffAttendanceRow, date: string): string | null {
  if (row.status !== "active") return "Inactive staff";
  if (row.joining_date && date < row.joining_date.slice(0, 10)) {
    return `Joined on ${row.joining_date.slice(0, 10)}`;
  }
  return null;
}

export default function StaffAttendance() {
  const today = getToday();

  const [date, setDate] = useState(today);
  const [staffType, setStaffType] = useState("All");
  const [department, setDepartment] = useState("All");
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [day, setDay] = useState<StaffAttendanceDay | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const load = useCallback(async (forDate: string) => {
    setLoading(true);
    setLoadError("");
    try {
      const data = await getStaffAttendance(forDate);
      setDay(data);
      setDrafts(Object.fromEntries(data.records.map((r) => [r.id, draftFromRow(r)])));
    } catch (error) {
      setDay(null);
      setDrafts({});
      setLoadError(error instanceof Error ? error.message : "Could not load staff attendance");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(date);
  }, [date, load]);

  const rows = useMemo(() => day?.records ?? [], [day]);

  // Rows whose status or remarks differ from what is saved
  const changedRows = useMemo(
    () =>
      rows.filter((r) => {
        const d = drafts[r.id];
        if (!d || !d.status || lockReason(r, date)) return false;
        return d.status !== (r.attendance_status ?? "") || d.remarks.trim() !== (r.remarks ?? "");
      }),
    [rows, drafts, date]
  );
  const dirty = changedRows.length > 0;

  // Warn before leaving the page with unsaved marks
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const departments = useMemo(
    () =>
      [...new Set(rows.map((r) => (r.department ?? "").trim()).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b)
      ),
    [rows]
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((r) => {
      const matchesType = staffType === "All" || r.staff_type === staffType;
      const matchesDepartment = department === "All" || (r.department ?? "") === department;
      const matchesSearch = `${r.staff_code} ${fullName(r)} ${r.designation ?? ""} ${r.department ?? ""}`
        .toLowerCase()
        .includes(query);
      return matchesType && matchesDepartment && matchesSearch;
    });
  }, [rows, staffType, department, search]);

  useEffect(() => {
    setCurrentPage(1);
  }, [staffType, department, search, pageSize, date]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginatedStaff = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  // Cards follow what is on screen (filters + unsaved changes)
  const count = (status: StaffAttendanceStatus | "") =>
    filtered.filter((r) => (drafts[r.id]?.status ?? "") === status).length;
  const present = count("present");
  const absent = count("absent");
  const late = count("late");
  const leave = count("leave");
  const notMarked = count("");

  function updateDraft(id: string, patch: Partial<Draft>) {
    setNotice(null);
    setDrafts((current) => ({ ...current, [id]: { ...(current[id] ?? { status: "", remarks: "" }), ...patch } }));
  }

  function changeDate(next: string) {
    if (!next || next === date) return;
    if (dirty && !window.confirm("You have unsaved attendance. Change the date and discard it?")) return;
    setNotice(null);
    setDate(next);
  }

  // Marks every not-yet-marked staff member in the current filter as Present
  function markAllPresent() {
    setNotice(null);
    setDrafts((current) => {
      const next = { ...current };
      for (const r of filtered) {
        if (lockReason(r, date)) continue;
        if (!next[r.id]?.status) next[r.id] = { ...(next[r.id] ?? { remarks: "" }), status: "present" };
      }
      return next;
    });
  }

  async function save() {
    if (saving) return;
    if (!dirty) {
      setNotice({ kind: "error", text: "Nothing to save. Mark at least one staff member first." });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const result = await saveStaffAttendance(
        date,
        changedRows.map((r) => ({
          staff_id: r.id,
          status: drafts[r.id].status as StaffAttendanceStatus,
          remarks: drafts[r.id].remarks.trim() || null,
        }))
      );
      await load(date);
      setNotice({ kind: "success", text: `Attendance saved for ${result.saved_count} staff member(s) on ${date}.` });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Could not save attendance" });
    } finally {
      setSaving(false);
    }
  }

  function exportCSV() {
    const rowsOut = [
      ["Date", "Employee ID", "Name", "Type", "Role", "Department", "Status", "Saved", "Remarks"],
      ...filtered.map((r) => {
        const d = drafts[r.id] ?? draftFromRow(r);
        const label = STATUS_OPTIONS.find((o) => o.value === d.status)?.label ?? "Not marked";
        return [
          date,
          r.staff_code,
          fullName(r),
          staffTypeLabel(r.staff_type),
          r.designation ?? "",
          r.department ?? "",
          label,
          r.attendance_status ? "Yes" : "No",
          d.remarks,
        ];
      }),
    ];
    const csv = rowsOut
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const blob = new Blob(["﻿", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `staff-attendance-${date}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const columns = [
    {
      key: "employee",
      header: "Employee",
      render: (r: StaffAttendanceRow) => (
        <div>
          <p className="font-semibold capitalize text-slate-900">{fullName(r)}</p>
          <p className="mt-1 text-xs text-slate-500">
            {r.staff_code} · {staffTypeLabel(r.staff_type)}
          </p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (r: StaffAttendanceRow) => <span className="capitalize text-slate-600">{r.designation || "—"}</span>,
    },
    {
      key: "department",
      header: "Department",
      render: (r: StaffAttendanceRow) => <span className="capitalize text-slate-600">{r.department || "—"}</span>,
    },
    {
      key: "attendanceStatus",
      header: "Attendance Status",
      render: (r: StaffAttendanceRow) => {
        const locked = lockReason(r, date);
        const d = drafts[r.id] ?? draftFromRow(r);
        return (
          <div>
            <select
              aria-label={`Attendance status for ${fullName(r)}`}
              value={d.status}
              disabled={Boolean(locked) || saving}
              onChange={(event) => updateDraft(r.id, { status: event.target.value as StaffAttendanceStatus })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100"
            >
              <option value="" disabled>
                Select status
              </option>
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            {locked && <p className="mt-1 text-xs text-slate-500">{locked}</p>}
          </div>
        );
      },
    },
    {
      key: "remarks",
      header: "Remarks",
      render: (r: StaffAttendanceRow) => {
        const d = drafts[r.id] ?? draftFromRow(r);
        return (
          <input
            value={d.remarks}
            maxLength={1000}
            disabled={Boolean(lockReason(r, date)) || saving}
            onChange={(event) => updateDraft(r.id, { remarks: event.target.value })}
            placeholder="Optional"
            className="w-full min-w-[140px] rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-100"
          />
        );
      },
    },
    {
      key: "statusLabel",
      header: "Saved Status",
      render: (r: StaffAttendanceRow) => {
        const d = drafts[r.id];
        const changed =
          d && d.status && (d.status !== (r.attendance_status ?? "") || d.remarks.trim() !== (r.remarks ?? ""));
        return (
          <div className="flex flex-col items-start gap-1">
            {r.attendance_status ? (
              <StatusBadge status={r.attendance_status} />
            ) : (
              <span className="text-xs text-slate-500">Not marked</span>
            )}
            {changed && <span className="text-[11px] font-medium text-amber-600">Unsaved change</span>}
          </div>
        );
      },
    },
  ];

  // One loader for the whole page until the first data arrives
  // (changing the date later keeps the page and its cards)
  if (loading && !day && !loadError) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading staff attendance" />
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <PageHeader title="Staff Attendance" description="Mark and save daily attendance for teachers and school staff." />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportCSV}
            disabled={filtered.length === 0}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download size={17} />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving || loading || !dirty}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? <DotsLoader size="sm" tone="inherit" decorative /> : <Save size={17} />}
            {saving ? "Saving..." : dirty ? `Save Attendance (${changedRows.length})` : "Save Attendance"}
          </button>
        </div>
      </div>

      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          className={`rounded-lg border px-4 py-3 text-sm font-medium ${
            notice.kind === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <SummaryCard label="Present" value={present} icon={<CheckCircle2 size={22} />} iconClassName="text-emerald-600" iconBackgroundClassName="bg-emerald-100" />
        <SummaryCard label="Absent" value={absent} icon={<XCircle size={22} />} iconClassName="text-red-600" iconBackgroundClassName="bg-red-100" />
        <SummaryCard label="Late Arrivals" value={late} icon={<Clock size={22} />} iconClassName="text-amber-600" iconBackgroundClassName="bg-amber-100" />
        <SummaryCard label="On Leave" value={leave} icon={<BriefcaseBusiness size={22} />} iconClassName="text-indigo-600" iconBackgroundClassName="bg-indigo-100" />
        <SummaryCard label="Not Marked" value={notMarked} icon={<CircleHelp size={22} />} iconClassName="text-slate-600" iconBackgroundClassName="bg-slate-100" />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label className="min-w-0 space-y-1">
            <span className="block text-sm font-medium text-slate-700">Attendance Date</span>
            <div className="relative">
              <CalendarDays size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={date}
                max={today}
                onChange={(event) => changeDate(event.target.value)}
                className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </label>
          <div className="min-w-0">
            <label className="mb-1 block text-sm font-medium text-slate-700">Staff Type</label>
            <FilterSelect
              value={staffType}
              onChange={setStaffType}
              options={[
                { label: "All Staff", value: "All" },
                { label: "Teaching", value: "teaching" },
                { label: "Non-teaching", value: "non_teaching" },
              ]}
              placeholder="All Staff"
              className="w-full"
            />
          </div>
          <div className="min-w-0">
            <label className="mb-1 block text-sm font-medium text-slate-700">Department</label>
            <FilterSelect
              value={department}
              onChange={setDepartment}
              options={[{ label: "All Departments", value: "All" }, ...departments.map((value) => ({ label: value, value }))]}
              placeholder="All Departments"
              className="w-full"
            />
          </div>
          <div className="min-w-0">
            <label className="mb-1 block text-sm font-medium text-slate-700">Search Staff</label>
            <SearchBar value={search} onChange={setSearch} placeholder="Name, ID, role, or department..." />
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-slate-900">Staff Register</h2>
            <p className="mt-1 text-sm text-slate-500">
              {filtered.length} staff member(s) · {date}
              {day ? ` · ${day.marked} saved, ${day.unmarked} not marked` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={markAllPresent}
              disabled={loading || saving || notMarked === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-600 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
            >
              <CheckCheck size={16} />
              Mark all unmarked Present
            </button>
            <button
              type="button"
              onClick={() => {
                if (dirty && !window.confirm("Discard unsaved changes and reload?")) return;
                void load(date);
              }}
              disabled={loading || saving}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {loading ? <DotsLoader size="sm" tone="inherit" /> : <RefreshCw size={16} />}
              Reload
            </button>
          </div>
        </div>

        {loadError ? (
          <div role="alert" className="m-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            Could not load staff attendance: {loadError}{" "}
            <button type="button" onClick={() => void load(date)} className="font-semibold underline">
              Retry
            </button>
          </div>
        ) : loading && !day ? (
          <DotsLoader block label="Loading staff" />
        ) : (
          <>
            <DataTable<StaffAttendanceRow>
              data={paginatedStaff}
              columns={columns}
              rowKey={(r) => r.id}
              tableClassName="min-w-[1000px] text-sm text-slate-800"
              emptyState={
                <div className="flex flex-col items-center gap-2 text-slate-500">
                  <Users size={22} />
                  <span>
                    {rows.length === 0 ? "No staff added yet. Add teachers or staff first." : "No staff match these filters."}
                  </span>
                </div>
              }
            />
            {filtered.length > 0 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={filtered.length}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={setPageSize}
                pageSizes={PAGE_SIZES}
              />
            )}
          </>
        )}
      </section>
    </div>
  );
}
