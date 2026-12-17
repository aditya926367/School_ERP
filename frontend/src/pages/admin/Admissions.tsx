// Admin > Admissions: applications are read from and saved to /api/admin/admissions.
// An approved application is turned into a student with POST /:id/convert.

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import DataTable from "../../components/common/DataTable";
import FilterSelect from "../../components/common/FilterSelect";
import PageHeader from "../../components/common/PageHeader";
import Pagination from "../../components/common/Pagination";
import SearchBar from "../../components/common/SearchBar";
import StatusBadge from "../../components/common/StatusBadge";
import SummaryCard from "../../components/common/SummaryCard";
import ActionButtons from "../../components/common/ActionButtons";
import DotsLoader from "../../components/common/DotsLoader";
import { Plus, Users, Clock, CheckCircle, XCircle, X, FileText, UserCheck } from "lucide-react";

import {
  getAdmissions,
  countAdmissions,
  createAdmission,
  updateAdmission,
  updateAdmissionStatus,
  convertAdmission,
} from "../../../api/admin/admissionApi";
import type { Admission, AdmissionStatus, AdmissionInput } from "../../../api/admin/admissionApi";
import { getStudentFormOptions } from "../../../api/admin/studentApi";
import type { StudentFormOptions, StudentGender } from "../../../api/admin/studentApi";

const STATUS_LABELS: Record<AdmissionStatus, string> = {
  submitted: "Submitted",
  under_review: "Under Review",
  approved: "Approved",
  rejected: "Rejected",
  converted: "Enrolled",
  withdrawn: "Withdrawn",
};

const STATUS_BY_LABEL = Object.fromEntries(
  Object.entries(STATUS_LABELS).map(([value, label]) => [label, value as AdmissionStatus])
) as Record<string, AdmissionStatus>;

// Status buttons shown in the details panel (converted is set only by enrolling)
const SETTABLE_STATUSES: Exclude<AdmissionStatus, "converted">[] = [
  "submitted",
  "under_review",
  "approved",
  "rejected",
  "withdrawn",
];

const PAGE_SIZES = [5, 10, 20, 50];

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

const emptyForm = {
  applicant_name: "",
  date_of_birth: "",
  applying_for_class: "",
  parent_name: "",
  parent_phone: "",
  parent_email: "",
  remarks: "",
};

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function errorText(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

// A unique application number, e.g. ADM-2026-483920
function newApplicationNo() {
  return `ADM-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
}

function blankToNull(value: string) {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

type Counts = { total: number; pending: number; approved: number; rejected: number };

export default function Admissions() {
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [counts, setCounts] = useState<Counts>({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [loadedKey, setLoadedKey] = useState("");
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [options, setOptions] = useState<StudentFormOptions | null>(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Admission | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [selected, setSelected] = useState<Admission | null>(null);
  const [actionError, setActionError] = useState("");
  const [busyStatus, setBusyStatus] = useState<string | null>(null);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  // Wait for typing to pause before searching
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Classes, sections and the current academic year (for the form and enrolment)
  useEffect(() => {
    getStudentFormOptions()
      .then(setOptions)
      .catch(() => setOptions(null));
  }, []);

  // Applications for the current page
  // Loading until the answer for these exact filters arrives
  const requestKey = JSON.stringify([debouncedSearch, statusFilter, page, pageSize, reloadKey]);
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    getAdmissions({
      search: debouncedSearch || undefined,
      status: statusFilter === "All" ? undefined : STATUS_BY_LABEL[statusFilter],
      page,
      limit: pageSize,
    })
      .then((data) => {
        if (cancelled) return;
        setAdmissions(data.admissions);
        setTotalItems(data.pagination.total);
        setTotalPages(Math.max(1, data.pagination.totalPages));
        setLoadError("");
      })
      .catch((err) => {
        if (!cancelled) setLoadError(errorText(err, "Could not load applications"));
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, statusFilter, page, pageSize, reloadKey, requestKey]);

  // Summary card counts
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      countAdmissions(),
      Promise.all([countAdmissions("submitted"), countAdmissions("under_review")]),
      Promise.all([countAdmissions("approved"), countAdmissions("converted")]),
      countAdmissions("rejected"),
    ])
      .then(([total, [submitted, review], [approved, converted], rejected]) => {
        if (!cancelled) {
          setCounts({ total, pending: submitted + review, approved: approved + converted, rejected });
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
  }

  function openAddForm() {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setShowForm(true);
  }

  function openEditForm(admission: Admission) {
    setEditing(admission);
    setForm({
      applicant_name: admission.applicant_name,
      date_of_birth: admission.date_of_birth?.slice(0, 10) ?? "",
      applying_for_class: admission.applying_for_class ?? "",
      parent_name: admission.parent_name ?? "",
      parent_phone: admission.parent_phone ?? "",
      parent_email: admission.parent_email ?? "",
      remarks: admission.remarks ?? "",
    });
    setFormError("");
    setShowForm(true);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setFormError("");

    const fields: Omit<AdmissionInput, "application_no"> = {
      applicant_name: form.applicant_name.trim(),
      date_of_birth: blankToNull(form.date_of_birth),
      applying_for_class: blankToNull(form.applying_for_class),
      parent_name: blankToNull(form.parent_name),
      parent_phone: blankToNull(form.parent_phone),
      parent_email: blankToNull(form.parent_email),
      remarks: blankToNull(form.remarks),
    };

    try {
      if (editing) {
        await updateAdmission(editing.id, fields);
      } else {
        await createAdmission({
          ...fields,
          application_no: newApplicationNo(),
          academic_year_id: options?.current_academic_year?.id ?? null,
        });
        setPage(1);
      }
      closeForm();
      reload();
    } catch (err) {
      setFormError(errorText(err, "Could not save the application"));
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(admission: Admission, status: Exclude<AdmissionStatus, "converted">) {
    if (admission.status === status) return;
    setBusyStatus(status);
    setActionError("");
    try {
      const updated = await updateAdmissionStatus(admission.id, status);
      setSelected((prev) => (prev ? { ...prev, ...updated } : prev));
      reload();
    } catch (err) {
      setActionError(errorText(err, "Could not update the status"));
    } finally {
      setBusyStatus(null);
    }
  }

  const classNames = options?.classes.map((c) => c.name) ?? [];

  return (
    <div className="min-h-screen space-y-6 bg-gray-50 p-4 sm:p-6">
      <PageHeader
        breadcrumb="School Management / Admissions"
        title="Student Admissions"
        description="Review applications and manage new student enrollment."
        actions={
          <button
            onClick={openAddForm}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-medium text-white "
          >
            <Plus size={18} />
            New Application
          </button>
        }
      />

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Total Applications"
          value={counts.total}
          icon={<Users size={22} />}
          iconClassName="text-indigo-600"
          iconBackgroundClassName="bg-indigo-50"
        />
        <SummaryCard
          label="Pending Review"
          value={counts.pending}
          icon={<Clock size={22} />}
          iconClassName="text-amber-600"
          iconBackgroundClassName="bg-amber-50"
        />
        <SummaryCard
          label="Approved / Enrolled"
          value={counts.approved}
          icon={<CheckCircle size={22} />}
          iconClassName="text-emerald-600"
          iconBackgroundClassName="bg-emerald-50"
        />
        <SummaryCard
          label="Rejected"
          value={counts.rejected}
          icon={<XCircle size={22} />}
          iconClassName="text-red-600"
          iconBackgroundClassName="bg-red-50"
        />
      </div>

      {/* Application directory */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-4">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900">Admission Applications</h2>
              <p className="mt-1 text-sm text-slate-500">Search, review and update applications.</p>
            </div>
            {loading && <DotsLoader size="sm" />}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <SearchBar
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              placeholder="Search by student, application no. or parent"
            />
            <FilterSelect
              value={statusFilter}
              onChange={(value) => {
                setStatusFilter(value);
                setPage(1);
              }}
              placeholder="All statuses"
              options={Object.values(STATUS_LABELS)}
            />
          </div>
        </div>

        {loadError && (
          <div role="alert" className="m-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            Could not load applications: {loadError}{" "}
            <button type="button" onClick={reload} className="font-medium underline">
              Try again
            </button>
          </div>
        )}

        <DataTable
          data={admissions}
          rowKey={(admission: Admission) => admission.id}
          tableClassName="min-w-[900px]"
          columns={[
            {
              key: "application",
              header: "Application",
              render: (admission: Admission) => (
                <span className="text-sm font-medium text-indigo-700">{admission.application_no}</span>
              ),
            },
            {
              key: "student",
              header: "Student",
              render: (admission: Admission) => (
                <div>
                  <p className="text-sm font-medium capitalize text-slate-900">{admission.applicant_name}</p>
                  <p className="mt-1 text-xs text-slate-500">DOB {formatDate(admission.date_of_birth)}</p>
                </div>
              ),
            },
            {
              key: "class",
              header: "Class",
              render: (admission: Admission) => (
                <span className="text-sm text-slate-600">{admission.applying_for_class || "—"}</span>
              ),
            },
            {
              key: "parent",
              header: "Parent / Guardian",
              render: (admission: Admission) => (
                <div>
                  <p className="text-sm text-slate-800">{admission.parent_name || "—"}</p>
                  <p className="mt-1 text-xs text-slate-500">{admission.parent_phone || ""}</p>
                </div>
              ),
            },
            {
              key: "appliedDate",
              header: "Applied On",
              render: (admission: Admission) => (
                <span className="text-sm text-slate-600">{formatDate(admission.application_date)}</span>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (admission: Admission) => <StatusBadge status={STATUS_LABELS[admission.status] ?? admission.status} />,
            },
            {
              key: "actions",
              header: "Actions",
              className: "text-right",
              render: (admission: Admission) => (
                <ActionButtons
                  onView={() => {
                    setActionError("");
                    setSelected(admission);
                  }}
                  onEdit={() => openEditForm(admission)}
                  showDelete={false}
                  viewTitle={`View ${admission.applicant_name}`}
                  editTitle={`Edit ${admission.applicant_name}`}
                />
              ),
            },
          ]}
          emptyState={
            loading ? (
              <DotsLoader block label="Loading applications" />
            ) : (
              <div>
                <FileText size={32} className="mx-auto text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">No applications found</p>
                <p className="mt-1 text-sm text-slate-500">Try another search or status filter.</p>
              </div>
            )
          }
        />

        <Pagination
          currentPage={Math.min(page, totalPages)}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          pageSizes={PAGE_SIZES}
          itemLabel="applications"
        />
      </section>

      {/* Add / edit application form */}
      {showForm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-auto w-full max-w-3xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {editing ? `Edit Application ${editing.application_no}` : "New Admission Application"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">Enter the student and guardian information.</p>
              </div>

              <button onClick={closeForm} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Close form">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6 p-5">
              <div>
                <h3 className="mb-3 font-semibold text-slate-800">Student Information</h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium text-slate-700">
                    Student Full Name *
                    <input
                      required
                      maxLength={200}
                      value={form.applicant_name}
                      onChange={(e) => setForm({ ...form, applicant_name: e.target.value })}
                      className={inputClass}
                      placeholder="Enter student name"
                    />
                  </label>

                  <label className="text-sm font-medium text-slate-700">
                    Date of Birth
                    <input
                      type="date"
                      max={new Date().toISOString().slice(0, 10)}
                      value={form.date_of_birth}
                      onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                      className={inputClass}
                    />
                  </label>

                  <label className="text-sm font-medium text-slate-700">
                    Class Applying For *
                    <select
                      required
                      value={form.applying_for_class}
                      onChange={(e) => setForm({ ...form, applying_for_class: e.target.value })}
                      className={inputClass}
                    >
                      <option value="">Select class</option>
                      {/* Keep an older value that is no longer a class name */}
                      {form.applying_for_class && !classNames.includes(form.applying_for_class) && (
                        <option value={form.applying_for_class}>{form.applying_for_class}</option>
                      )}
                      {classNames.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              <div>
                <h3 className="mb-3 font-semibold text-slate-800">Parent / Guardian Information</h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium text-slate-700">
                    Parent / Guardian Name *
                    <input
                      required
                      maxLength={180}
                      value={form.parent_name}
                      onChange={(e) => setForm({ ...form, parent_name: e.target.value })}
                      className={inputClass}
                      placeholder="Enter guardian name"
                    />
                  </label>

                  <label className="text-sm font-medium text-slate-700">
                    Phone Number *
                    <input
                      required
                      type="tel"
                      pattern="[0-9]{10}"
                      title="Enter a 10-digit phone number"
                      value={form.parent_phone}
                      onChange={(e) => setForm({ ...form, parent_phone: e.target.value })}
                      className={inputClass}
                      placeholder="10-digit phone number"
                    />
                  </label>

                  <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                    Email Address
                    <input
                      type="email"
                      value={form.parent_email}
                      onChange={(e) => setForm({ ...form, parent_email: e.target.value })}
                      className={inputClass}
                      placeholder="parent@example.com"
                    />
                  </label>

                  <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                    Remarks
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={form.remarks}
                      onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                      className={inputClass}
                      placeholder="Previous school, documents received, notes…"
                    />
                  </label>
                </div>
              </div>

              {formError && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2 text-sm font-medium text-white hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-60"
                >
                  {saving ? <DotsLoader size="sm" tone="inherit" label="Saving" /> : editing ? "Save Changes" : "Submit Application"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View application details */}
      {selected && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-auto w-full max-w-xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Application Details</h2>
                <p className="mt-1 text-sm text-slate-500">{selected.application_no}</p>
              </div>

              <button
                onClick={() => setSelected(null)}
                className="rounded-lg p-2 hover:bg-slate-100"
                aria-label="Close details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {[
                ["Student", selected.applicant_name],
                ["Date of Birth", formatDate(selected.date_of_birth)],
                ["Class", selected.applying_for_class || "Not provided"],
                ["Parent / Guardian", selected.parent_name || "Not provided"],
                ["Phone", selected.parent_phone || "Not provided"],
                ["Email", selected.parent_email || "Not provided"],
                ["Academic Year", selected.academic_years?.name || "Not set"],
                ["Applied On", formatDate(selected.application_date)],
                ["Remarks", selected.remarks || "—"],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex flex-col gap-1 border-b border-slate-100 pb-3 sm:flex-row sm:justify-between"
                >
                  <span className="text-sm text-slate-500">{label}</span>
                  <span className="whitespace-pre-line text-sm font-medium text-slate-900 sm:text-right">{value}</span>
                </div>
              ))}

              {selected.status === "converted" ? (
                <div className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
                  Enrolled as student
                  {selected.students ? ` ${selected.students.admission_no}` : ""}. Manage them from Admin &gt;
                  Students.
                </div>
              ) : (
                <div>
                  <p className="mb-2 text-sm font-medium text-slate-700">Update application status</p>

                  <div className="flex flex-wrap gap-2">
                    {SETTABLE_STATUSES.map((status) => (
                      <button
                        key={status}
                        disabled={busyStatus !== null}
                        onClick={() => changeStatus(selected, status)}
                        className={`rounded-lg border px-3 py-2 text-sm font-medium disabled:opacity-60 ${
                          selected.status === status
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                            : "border-slate-300 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {busyStatus === status ? <DotsLoader size="sm" tone="inherit" label="Saving" /> : STATUS_LABELS[status]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selected.status === "approved" && (
                <EnrollForm
                  admission={selected}
                  options={options}
                  onDone={() => {
                    setSelected(null);
                    reload();
                  }}
                />
              )}

              {actionError && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {actionError}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  onClick={() => setSelected(null)}
                  className="rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2 text-sm font-medium text-white hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Turns an approved application into a student enrolled in a class and section
function EnrollForm({
  admission,
  options,
  onDone,
}: {
  admission: Admission;
  options: StudentFormOptions | null;
  onDone: () => void;
}) {
  const [firstName, ...rest] = admission.applicant_name.trim().split(/\s+/);
  const matchingClass = options?.classes.find(
    (c) => c.name.toLowerCase() === (admission.applying_for_class ?? "").toLowerCase()
  );

  const [form, setForm] = useState({
    admission_no: options?.next_admission_no ?? "",
    first_name: firstName ?? "",
    last_name: rest.join(" "),
    gender: "" as StudentGender | "",
    class_id: matchingClass?.id ?? "",
    section_id: "",
    roll_no: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const year = options?.current_academic_year;
  const sections = options?.classes.find((c) => c.id === form.class_id)?.sections ?? [];

  async function handleEnroll(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!year) {
      setError("Set a current academic year before enrolling students.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await convertAdmission(admission.id, {
        admission_no: form.admission_no.trim(),
        first_name: form.first_name.trim(),
        last_name: blankToNull(form.last_name),
        date_of_birth: admission.date_of_birth?.slice(0, 10) ?? null,
        gender: form.gender || null,
        enrollment: {
          academic_year_id: year.id,
          class_id: form.class_id,
          section_id: form.section_id,
          roll_no: blankToNull(form.roll_no),
        },
      });
      onDone();
    } catch (err) {
      setError(errorText(err, "Could not enroll the student"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleEnroll} className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-4">
      <div className="flex items-center gap-2">
        <UserCheck size={18} className="text-emerald-700" />
        <h3 className="font-medium text-slate-800">Enroll as student{year ? ` · ${year.name}` : ""}</h3>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">
          Admission No *
          <input
            required
            value={form.admission_no}
            onChange={(e) => setForm({ ...form, admission_no: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Gender
          <select
            value={form.gender}
            onChange={(e) => setForm({ ...form, gender: e.target.value as StudentGender | "" })}
            className={inputClass}
          >
            <option value="">Select gender</option>
            {(options?.genders ?? []).map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          First Name *
          <input
            required
            value={form.first_name}
            onChange={(e) => setForm({ ...form, first_name: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Last Name
          <input
            value={form.last_name}
            onChange={(e) => setForm({ ...form, last_name: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Class *
          <select
            required
            value={form.class_id}
            onChange={(e) => setForm({ ...form, class_id: e.target.value, section_id: "", roll_no: "" })}
            className={inputClass}
          >
            <option value="">Select class</option>
            {(options?.classes ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Section *
          <select
            required
            value={form.section_id}
            onChange={(e) => {
              const section = sections.find((s) => s.id === e.target.value);
              setForm({ ...form, section_id: e.target.value, roll_no: section?.next_roll_no ?? "" });
            }}
            className={inputClass}
          >
            <option value="">Select section</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.capacity ? ` (${s.student_count}/${s.capacity})` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Roll No
          <input
            value={form.roll_no}
            onChange={(e) => setForm({ ...form, roll_no: e.target.value })}
            className={inputClass}
          />
        </label>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {saving ? "Enrolling…" : "Enroll Student"}
        </button>
      </div>
    </form>
  );
}
