import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Plus, CheckCircle2, X, Loader2 } from "lucide-react";
import ActionButtons from "../../components/common/ActionButtons";
import Pagination from "../../components/common/Pagination";
import {
  getAcademicYears,
  createAcademicYear,
  updateAcademicYear,
  setCurrentAcademicYear,
  deleteAcademicYear,
  createAcademicTerm,
  updateAcademicTerm,
  deleteAcademicTerm,
} from "../../../api/academicYearApi";
import type {
  AcademicTerm,
  AcademicYear,
  AcademicYearStatus,
} from "../../../api/academicYearApi";

interface YearForm {
  name: string;
  startDate: string;
  endDate: string;
  status: AcademicYearStatus;
}

interface TermForm {
  name: string;
  startDate: string;
  endDate: string;
}

const emptyYearForm: YearForm = { name: "", startDate: "", endDate: "", status: "planned" };
const emptyTermForm: TermForm = { name: "", startDate: "", endDate: "" };

const STATUS_OPTIONS: { value: AcademicYearStatus; label: string }[] = [
  { value: "planned", label: "Planned" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
];

const statusStyle: Record<string, string> = {
  planned: "bg-blue-50 text-blue-700",
  active: "bg-emerald-50 text-emerald-700",
  completed: "bg-gray-100 text-gray-600",
};

const inputClass =
  "w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[#27348b] focus:ring-2 focus:ring-[#27348b]/10";

// API dates come as "2026-04-01T00:00:00.000Z"
const day = (value: string) => value.slice(0, 10);

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

type Notice = { kind: "success" | "error"; text: string } | null;

function AcademicYears() {
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [showYearForm, setShowYearForm] = useState(false);
  const [showTermForm, setShowTermForm] = useState(false);
  const [editingYearId, setEditingYearId] = useState<string | null>(null);
  const [editingTermId, setEditingTermId] = useState<string | null>(null);
  const [selectedYearId, setSelectedYearId] = useState<string | null>(null);

  const [yearForm, setYearForm] = useState<YearForm>(emptyYearForm);
  const [termForm, setTermForm] = useState<TermForm>(emptyTermForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(2);

  const totalPages = Math.max(1, Math.ceil(academicYears.length / pageSize));
  const page = Math.min(currentPage, totalPages);
  const paginatedAcademicYears = academicYears.slice((page - 1) * pageSize, page * pageSize);

  const reload = useCallback(async () => {
    const data = await getAcademicYears();
    setAcademicYears(data);
  }, []);

  useEffect(() => {
    let cancelled = false;
    getAcademicYears()
      .then((data) => {
        if (!cancelled) setAcademicYears(data);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(errorText(error, "Could not load academic years."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedYear = academicYears.find((y) => y.id === selectedYearId) ?? null;

  // ---------- Year form ----------

  const closeYearForm = () => {
    if (saving) return;
    setShowYearForm(false);
    setEditingYearId(null);
    setYearForm(emptyYearForm);
    setFormError("");
  };

  const openAddYearForm = () => {
    setEditingYearId(null);
    setYearForm(emptyYearForm);
    setFormError("");
    setNotice(null);
    setShowYearForm(true);
  };

  const handleEditYear = (year: AcademicYear) => {
    setEditingYearId(year.id);
    setYearForm({
      name: year.name,
      startDate: day(year.start_date),
      endDate: day(year.end_date),
      status: (STATUS_OPTIONS.some((s) => s.value === year.status)
        ? year.status
        : "planned") as AcademicYearStatus,
    });
    setFormError("");
    setNotice(null);
    setShowYearForm(true);
  };

  const handleSaveYear = async () => {
    const name = yearForm.name.trim();

    if (!name || !yearForm.startDate || !yearForm.endDate) {
      setFormError("Please fill in all academic year fields.");
      return;
    }
    if (yearForm.endDate <= yearForm.startDate) {
      setFormError("End date must be after the start date.");
      return;
    }
    if (
      academicYears.some(
        (year) => year.name.toLowerCase() === name.toLowerCase() && year.id !== editingYearId
      )
    ) {
      setFormError("This academic year already exists.");
      return;
    }

    const payload = {
      name,
      start_date: yearForm.startDate,
      end_date: yearForm.endDate,
      status: yearForm.status,
    };

    setSaving(true);
    setFormError("");
    try {
      if (editingYearId) {
        await updateAcademicYear(editingYearId, payload);
      } else {
        await createAcademicYear(payload);
      }
      await reload();
      setNotice({ kind: "success", text: editingYearId ? "Academic year updated." : "Academic year added." });
      setShowYearForm(false);
      setEditingYearId(null);
      setYearForm(emptyYearForm);
    } catch (error) {
      setFormError(errorText(error, "Could not save the academic year."));
    } finally {
      setSaving(false);
    }
  };

  const deleteYear = async (year: AcademicYear) => {
    if (!window.confirm(`Delete academic year "${year.name}" and all its terms?`)) return;

    setBusyId(year.id);
    try {
      await deleteAcademicYear(year.id);
      await reload();
      setNotice({ kind: "success", text: `Academic year "${year.name}" deleted.` });
      if (selectedYearId === year.id) {
        setSelectedYearId(null);
        setShowTermForm(false);
        setEditingTermId(null);
      }
    } catch (error) {
      setNotice({ kind: "error", text: errorText(error, "Could not delete the academic year.") });
    } finally {
      setBusyId(null);
    }
  };

  const setCurrentYear = async (year: AcademicYear) => {
    if (
      !window.confirm(
        `Make "${year.name}" the current academic year? Students, attendance, timetable and fees will use this year.`
      )
    )
      return;

    setBusyId(year.id);
    try {
      await setCurrentAcademicYear(year.id);
      await reload();
      setNotice({ kind: "success", text: `"${year.name}" is now the current academic year.` });
    } catch (error) {
      setNotice({ kind: "error", text: errorText(error, "Could not change the current year.") });
    } finally {
      setBusyId(null);
    }
  };

  // ---------- Term form ----------

  const closeTermForm = () => {
    if (saving) return;
    setShowTermForm(false);
    setEditingTermId(null);
    setTermForm(emptyTermForm);
    setFormError("");
  };

  const openAddTermForm = (yearId: string) => {
    setSelectedYearId(yearId);
    setEditingTermId(null);
    setTermForm(emptyTermForm);
    setFormError("");
    setNotice(null);
    setShowTermForm(true);
  };

  const handleEditTerm = (yearId: string, term: AcademicTerm) => {
    setSelectedYearId(yearId);
    setEditingTermId(term.id);
    setTermForm({ name: term.name, startDate: day(term.start_date), endDate: day(term.end_date) });
    setFormError("");
    setNotice(null);
    setShowTermForm(true);
  };

  const handleSaveTerm = async () => {
    const name = termForm.name.trim();

    if (!selectedYear || !name || !termForm.startDate || !termForm.endDate) {
      setFormError("Please fill in all term fields.");
      return;
    }
    if (termForm.endDate <= termForm.startDate) {
      setFormError("Term end date must be after the start date.");
      return;
    }
    if (
      termForm.startDate < day(selectedYear.start_date) ||
      termForm.endDate > day(selectedYear.end_date)
    ) {
      setFormError(
        `Term dates must be within ${selectedYear.name} (${day(selectedYear.start_date)} to ${day(selectedYear.end_date)}).`
      );
      return;
    }
    if (
      selectedYear.academic_terms.some(
        (term) => term.name.toLowerCase() === name.toLowerCase() && term.id !== editingTermId
      )
    ) {
      setFormError("A term with this name already exists in this academic year.");
      return;
    }

    const payload = { name, start_date: termForm.startDate, end_date: termForm.endDate };

    setSaving(true);
    setFormError("");
    try {
      if (editingTermId) {
        await updateAcademicTerm(selectedYear.id, editingTermId, payload);
      } else {
        await createAcademicTerm(selectedYear.id, payload);
      }
      await reload();
      setNotice({ kind: "success", text: editingTermId ? "Term updated." : "Term added." });
      setShowTermForm(false);
      setEditingTermId(null);
      setTermForm(emptyTermForm);
    } catch (error) {
      setFormError(errorText(error, "Could not save the term."));
    } finally {
      setSaving(false);
    }
  };

  const deleteTerm = async (year: AcademicYear, term: AcademicTerm) => {
    if (!window.confirm(`Delete "${term.name}" from academic year "${year.name}"?`)) return;

    setBusyId(term.id);
    try {
      await deleteAcademicTerm(year.id, term.id);
      await reload();
      setNotice({ kind: "success", text: `Term "${term.name}" deleted.` });
    } catch (error) {
      setNotice({ kind: "error", text: errorText(error, "Could not delete the term.") });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      {/* Page Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Academic Years & Terms</h1>
          <p className="mt-1 text-sm text-gray-500">Manage academic years and their term dates.</p>
        </div>

        <button
          type="button"
          onClick={openAddYearForm}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#1f2a70] disabled:opacity-60"
        >
          <Plus size={18} />
          Add Academic Year
        </button>
      </div>

      {loadError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          className={`rounded-lg border px-4 py-3 text-sm ${
            notice.kind === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-green-200 bg-green-50 text-green-700"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Academic Year Cards */}
      <div className="space-y-6">
        {loading && (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white py-10 text-sm text-gray-500">
            <Loader2 size={18} className="animate-spin" />
            Loading academic years...
          </div>
        )}

        {!loading &&
          paginatedAcademicYears.map((year) => (
            <div key={year.id} className="rounded-xl border border-gray-200 bg-white shadow-sm">
              {/* Year Header */}
              <div className="flex flex-col gap-4 border-b border-gray-200 px-6 py-5 md:flex-row md:items-center md:justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#27348b]/10 text-[#27348b]">
                    <CalendarDays size={21} />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-gray-800">{year.name}</h2>

                      {year.is_current && (
                        <span className="flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700">
                          <CheckCircle2 size={13} />
                          Current
                        </span>
                      )}

                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                          statusStyle[year.status] ?? "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {year.status}
                      </span>
                    </div>

                    <p className="mt-1 text-sm text-gray-500">
                      {day(year.start_date)} → {day(year.end_date)}
                    </p>
                  </div>
                </div>

                {/* Academic Year Actions */}
                <div className="flex items-center justify-end gap-2">
                  {busyId === year.id && <Loader2 size={16} className="animate-spin text-gray-400" />}

                  {!year.is_current && (
                    <button
                      type="button"
                      onClick={() => void setCurrentYear(year)}
                      disabled={busyId !== null}
                      className="rounded-lg border border-green-200 px-3 py-2 text-xs font-medium text-green-700 transition hover:bg-green-50 disabled:opacity-50"
                    >
                      Set as Current
                    </button>
                  )}

                  <ActionButtons
                    onEdit={() => handleEditYear(year)}
                    onDelete={() => void deleteYear(year)}
                    showView={false}
                  />
                </div>
              </div>

              {/* Terms */}
              <div className="p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-800">Terms</h3>
                    <p className="mt-1 text-xs text-gray-500">Manage terms within this academic year.</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openAddTermForm(year.id)}
                    className="flex items-center gap-1.5 rounded-lg border border-[#27348b] px-3 py-2 text-xs font-medium text-[#27348b] transition hover:bg-[#27348b]/5"
                  >
                    <Plus size={15} />
                    Add Term
                  </button>
                </div>

                {year.academic_terms.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 py-8 text-center">
                    <p className="text-sm text-gray-500">No terms added yet.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-gray-200">
                    <table className="w-full min-w-[600px] text-left">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500">Term</th>
                          <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500">Start Date</th>
                          <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500">End Date</th>
                          <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">Actions</th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-gray-200">
                        {year.academic_terms.map((term) => (
                          <tr key={term.id}>
                            <td className="px-4 py-3 text-sm font-medium text-gray-800">{term.name}</td>
                            <td className="px-4 py-3 text-sm text-gray-600">{day(term.start_date)}</td>
                            <td className="px-4 py-3 text-sm text-gray-600">{day(term.end_date)}</td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-2">
                                {busyId === term.id && <Loader2 size={14} className="animate-spin text-gray-400" />}
                                <ActionButtons
                                  onEdit={() => handleEditTerm(year.id, term)}
                                  onDelete={() => void deleteTerm(year, term)}
                                  showView={false}
                                />
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ))}

        {!loading && academicYears.length > 0 && (
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={academicYears.length}
            pageSize={pageSize}
            onPageChange={(p) => setCurrentPage(p)}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
            pageSizes={[2, 5, 10, 25]}
          />
        )}

        {!loading && !loadError && academicYears.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white py-10 text-center">
            <p className="text-sm text-gray-500">No academic years available. Add an academic year to get started.</p>
          </div>
        )}
      </div>

      {/* Add/Edit Academic Year Modal */}
      {showYearForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-800">
                  {editingYearId ? "Edit Academic Year" : "Add Academic Year"}
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  {editingYearId ? "Update the academic year details." : "Create a new academic year."}
                </p>
              </div>

              <button
                type="button"
                onClick={closeYearForm}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                aria-label="Close academic year form"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-5 p-6">
              {formError && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="year-name" className="mb-2 block text-sm font-medium text-gray-700">
                  Academic Year<span className="ml-0.5 text-red-500">*</span>
                </label>
                <input
                  id="year-name"
                  type="text"
                  maxLength={40}
                  placeholder="Example: 2027-2028"
                  value={yearForm.name}
                  onChange={(e) => setYearForm({ ...yearForm, name: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="year-start" className="mb-2 block text-sm font-medium text-gray-700">
                    Start Date<span className="ml-0.5 text-red-500">*</span>
                  </label>
                  <input
                    id="year-start"
                    type="date"
                    value={yearForm.startDate}
                    onChange={(e) => setYearForm({ ...yearForm, startDate: e.target.value })}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="year-end" className="mb-2 block text-sm font-medium text-gray-700">
                    End Date<span className="ml-0.5 text-red-500">*</span>
                  </label>
                  <input
                    id="year-end"
                    type="date"
                    value={yearForm.endDate}
                    onChange={(e) => setYearForm({ ...yearForm, endDate: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="year-status" className="mb-2 block text-sm font-medium text-gray-700">
                  Status<span className="ml-0.5 text-red-500">*</span>
                </label>
                <select
                  id="year-status"
                  value={yearForm.status}
                  onChange={(e) => setYearForm({ ...yearForm, status: e.target.value as AcademicYearStatus })}
                  className={inputClass}
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-200 px-6 py-4">
              <button
                type="button"
                onClick={closeYearForm}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void handleSaveYear()}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1f2a70] disabled:opacity-60"
              >
                {saving && <Loader2 size={16} className="animate-spin" />}
                {editingYearId ? "Save Changes" : "Add Academic Year"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Term Modal */}
      {showTermForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-800">
                  {editingTermId ? "Edit Term" : "Add Term"}
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  {selectedYear
                    ? `${selectedYear.name}: ${day(selectedYear.start_date)} to ${day(selectedYear.end_date)}`
                    : "Add a term to the selected academic year."}
                </p>
              </div>

              <button
                type="button"
                onClick={closeTermForm}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                aria-label="Close term form"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-5 p-6">
              {formError && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="term-name" className="mb-2 block text-sm font-medium text-gray-700">
                  Term Name<span className="ml-0.5 text-red-500">*</span>
                </label>
                <input
                  id="term-name"
                  type="text"
                  maxLength={80}
                  placeholder="Example: Term 1"
                  value={termForm.name}
                  onChange={(e) => setTermForm({ ...termForm, name: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="term-start" className="mb-2 block text-sm font-medium text-gray-700">
                    Start Date<span className="ml-0.5 text-red-500">*</span>
                  </label>
                  <input
                    id="term-start"
                    type="date"
                    min={selectedYear ? day(selectedYear.start_date) : undefined}
                    max={selectedYear ? day(selectedYear.end_date) : undefined}
                    value={termForm.startDate}
                    onChange={(e) => setTermForm({ ...termForm, startDate: e.target.value })}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="term-end" className="mb-2 block text-sm font-medium text-gray-700">
                    End Date<span className="ml-0.5 text-red-500">*</span>
                  </label>
                  <input
                    id="term-end"
                    type="date"
                    min={selectedYear ? day(selectedYear.start_date) : undefined}
                    max={selectedYear ? day(selectedYear.end_date) : undefined}
                    value={termForm.endDate}
                    onChange={(e) => setTermForm({ ...termForm, endDate: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-200 px-6 py-4">
              <button
                type="button"
                onClick={closeTermForm}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void handleSaveTerm()}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1f2a70] disabled:opacity-60"
              >
                {saving && <Loader2 size={16} className="animate-spin" />}
                {editingTermId ? "Save Changes" : "Add Term"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AcademicYears;
