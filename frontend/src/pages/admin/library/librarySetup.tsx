// src/pages/admin/library/librarySetup.tsx
// Library rules (loan days, renewals, borrowing limits, fines).
// Data: GET/PATCH /api/library/settings.
// Book categories are managed in Category Master (/categoryMaster).
// Loan days, renewals and fine per day are also written to the circulation
// fields, which the Issue / Return module uses for due dates and fines.
import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  getLibrarySettings,
  saveLibrarySettings,
  type LibrarySettings,
  type WeekDay,
} from "../../../../api/library/libraryApi";
import {
  BORROW_LIMIT_MAX,
  errorText,
  useRemote,
} from "./libraryShared";
import { PageState, SessionBoundary } from "./libraryUi";
import DotsLoader from "../../../components/common/DotsLoader";

const ALL_DAYS: WeekDay[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const inputStyle =
  "w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 outline-none transition focus:border-[#27348b] focus:ring-2 focus:ring-[#27348b]/10";

const labelStyle = "mb-2 block text-sm font-medium text-gray-700";

type Form = {
  libraryName: string;
  openTime: string;
  closeTime: string;
  workingDays: WeekDay[];
  studentMaxBooks: string;
  studentLoanDays: string;
  staffMaxBooks: string;
  staffLoanDays: string;
  studentRenewals: string;
  staffRenewals: string;
  renewalDays: string;
  finePerDay: string;
  graceDays: string;
  maxFine: string;
};

function toForm(s: LibrarySettings): Form {
  return {
    libraryName: s.library_name ?? "",
    openTime: (s.open_time ?? "").slice(0, 5),
    closeTime: (s.close_time ?? "").slice(0, 5),
    workingDays: [...(s.working_days ?? [])],
    studentMaxBooks: String(s.student_max_books),
    studentLoanDays: String(s.student_loan_days),
    staffMaxBooks: String(s.staff_max_books),
    staffLoanDays: String(s.staff_loan_days),
    studentRenewals: String(s.student_max_renewals),
    staffRenewals: String(s.staff_max_renewals),
    renewalDays: String(s.renewal_days),
    finePerDay: String(Number(s.fine_per_day)),
    graceDays: String(s.grace_days),
    maxFine: String(Number(s.max_fine)),
  };
}

function wholeNumber(value: string, min: number, max: number): number | null {
  const n = Number(value);
  return value.trim() !== "" && Number.isInteger(n) && n >= min && n <= max ? n : null;
}

function moneyValue(value: string): number | null {
  const n = Number(value);
  return value.trim() !== "" && Number.isFinite(n) && n >= 0 && Math.round(n * 100) === n * 100 ? n : null;
}

function LibrarySetupContent() {
  const settingsReq = useRemote(getLibrarySettings, []);
  const [form, setForm] = useState<Form | null>(null);
  const [formSource, setFormSource] = useState<LibrarySettings | null>(null);

  // Fill the form when settings arrive from the server.
  if (settingsReq.data && settingsReq.data !== formSource) {
    setFormSource(settingsReq.data);
    setForm(toForm(settingsReq.data));
  }

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  function setField<K extends keyof Form>(key: K, value: Form[K]) {
    setMessage("");
    setError("");
    setForm((previous) => (previous ? { ...previous, [key]: value } : previous));
  }

  function toggleDay(day: WeekDay) {
    if (!form) return;
    const days = form.workingDays.includes(day)
      ? form.workingDays.filter((d) => d !== day)
      : [...form.workingDays, day];
    setField(
      "workingDays",
      ALL_DAYS.filter((d) => days.includes(d))
    );
  }

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form) return;
    setError("");
    setMessage("");

    if (!form.libraryName.trim()) return setError("Library name is required");
    if (!form.openTime || !form.closeTime) return setError("Opening and closing times are required");
    if (form.closeTime <= form.openTime) return setError("Closing time must be after opening time");
    if (form.workingDays.length === 0) return setError("Select at least one working day");

    const studentMaxBooks = wholeNumber(form.studentMaxBooks, 1, BORROW_LIMIT_MAX.student);
    const studentLoanDays = wholeNumber(form.studentLoanDays, 1, 365);
    const staffMaxBooks = wholeNumber(form.staffMaxBooks, 1, BORROW_LIMIT_MAX.staff);
    const staffLoanDays = wholeNumber(form.staffLoanDays, 1, 365);
    const studentRenewals = wholeNumber(form.studentRenewals, 0, 20);
    const staffRenewals = wholeNumber(form.staffRenewals, 0, 20);
    const renewalDays = wholeNumber(form.renewalDays, 1, 365);
    const finePerDay = moneyValue(form.finePerDay);
    const graceDays = wholeNumber(form.graceDays, 0, 365);
    const maxFine = moneyValue(form.maxFine);

    if (studentMaxBooks === null)
      return setError(`Students: max books must be from 1 to ${BORROW_LIMIT_MAX.student}`);
    if (studentLoanDays === null) return setError("Students: loan days must be from 1 to 365");
    if (staffMaxBooks === null)
      return setError(`Teacher Borrowing Limit must be from 1 to ${BORROW_LIMIT_MAX.staff}`);
    if (staffLoanDays === null) return setError("Teacher Loan Period must be from 1 to 365 days");
    if (studentRenewals === null) return setError("Students: max renewals must be from 0 to 20");
    if (staffRenewals === null) return setError("Teacher Renewal Limit must be from 0 to 20");
    if (renewalDays === null) return setError("Renewal period must be from 1 to 365 days");
    if (finePerDay === null) return setError("Fine per day must be 0 or more (max 2 decimals)");
    if (graceDays === null) return setError("Grace days must be from 0 to 365");
    if (maxFine === null) return setError("Maximum fine must be 0 or more (max 2 decimals)");

    setSaving(true);
    try {
      const saved = await saveLibrarySettings({
        library_name: form.libraryName.trim(),
        open_time: form.openTime,
        close_time: form.closeTime,
        working_days: form.workingDays,
        student_max_books: studentMaxBooks,
        student_loan_days: studentLoanDays,
        student_max_renewals: studentRenewals,
        staff_max_books: staffMaxBooks,
        staff_loan_days: staffLoanDays,
        staff_max_renewals: staffRenewals,
        renewal_days: renewalDays,
        fine_per_day: finePerDay,
        grace_days: graceDays,
        max_fine: maxFine,

      });
      setForm(toForm(saved));
      setMessage("Library settings saved successfully");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  function ruleRow(
    title: string,
    maxKey: "studentMaxBooks" | "staffMaxBooks",
    daysKey: "studentLoanDays" | "staffLoanDays",
    renewKey: "studentRenewals" | "staffRenewals",
    maxBooks: number
  ) {
    if (!form) return null;
    return (
      <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-4">
        <div className="pb-2 text-sm font-semibold text-gray-900">{title}s</div>
        <div>
          <label className={labelStyle}>{title} Borrowing Limit</label>
          <input type="number" min={1} max={maxBooks} value={form[maxKey]} onChange={(e) => setField(maxKey, e.target.value)} className={inputStyle} />
        </div>
        <div>
          <label className={labelStyle}>{title} Loan Period (days)</label>
          <input type="number" min={1} value={form[daysKey]} onChange={(e) => setField(daysKey, e.target.value)} className={inputStyle} />
        </div>
        <div>
          <label className={labelStyle}>{title} Renewal Limit</label>
          <input type="number" min={0} value={form[renewKey]} onChange={(e) => setField(renewKey, e.target.value)} className={inputStyle} />
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Library Setup</h1>
        <p className="mt-1 text-sm text-gray-500">Configure library rules and fines.</p>
      </div>

      <PageState loading={settingsReq.loading && !form} error={form ? "" : settingsReq.error} onRetry={() => void settingsReq.reload()}>
        {form && (
          <>
            {/* GENERAL */}
            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-lg font-semibold text-gray-900">General</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className={labelStyle}>Library name</label>
                  <input value={form.libraryName} onChange={(e) => setField("libraryName", e.target.value)} className={inputStyle} />
                </div>
                <div>
                  <label className={labelStyle}>Opening time</label>
                  <input type="time" value={form.openTime} onChange={(e) => setField("openTime", e.target.value)} className={inputStyle} />
                </div>
                <div>
                  <label className={labelStyle}>Closing time</label>
                  <input type="time" value={form.closeTime} onChange={(e) => setField("closeTime", e.target.value)} className={inputStyle} />
                </div>
              </div>
              <div className="mt-4">
                <label className={labelStyle}>Working days</label>
                <div className="flex flex-wrap gap-2">
                  {ALL_DAYS.map((day) => {
                    const active = form.workingDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        className={`h-9 rounded-lg border px-4 text-sm font-semibold transition ${
                          active
                            ? "border-[#27348b] bg-[#27348b] text-white"
                            : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* ISSUE RULES */}
            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900">Issue Rules</h2>
              <p className="mt-1 mb-4 text-sm text-gray-500">
                How many books a member can take, for how long, and how many times a loan can be renewed. Max books is the
                default limit for new members; existing members keep their own limit.
              </p>
              <div className="space-y-4">
                {ruleRow("Student", "studentMaxBooks", "studentLoanDays", "studentRenewals", BORROW_LIMIT_MAX.student)}
                <div className="border-t border-gray-200" />
                {ruleRow("Teacher", "staffMaxBooks", "staffLoanDays", "staffRenewals", BORROW_LIMIT_MAX.staff)}
                <div className="border-t border-gray-200" />
                <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-4">
                  <div className="pb-2 text-sm font-semibold text-gray-900">Renewal period</div>
                  <div>
                    <label className={labelStyle}>Days added per renewal</label>
                    <input type="number" min={1} value={form.renewalDays} onChange={(e) => setField("renewalDays", e.target.value)} className={inputStyle} />
                  </div>
                </div>
              </div>
            </div>

            {/* FINE SETTINGS */}
            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              <h2 className="mb-1 text-lg font-semibold text-gray-900">Fine Settings</h2>
              <p className="mb-4 text-sm text-gray-500">
                Charged when a book is returned after the due date and the grace days. The maximum fine is a cap per
                book issue; 0 means no maximum. Fines already created are not changed.
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className={labelStyle}>Fine per day (₹)</label>
                  <input type="number" min={0} step="0.01" value={form.finePerDay} onChange={(e) => setField("finePerDay", e.target.value)} className={inputStyle} />
                </div>
                <div>
                  <label className={labelStyle}>Grace days</label>
                  <input type="number" min={0} value={form.graceDays} onChange={(e) => setField("graceDays", e.target.value)} className={inputStyle} />
                </div>
                <div>
                  <label className={labelStyle}>Maximum fine per book (₹)</label>
                  <input type="number" min={0} step="0.01" value={form.maxFine} onChange={(e) => setField("maxFine", e.target.value)} className={inputStyle} />
                </div>
              </div>
            </div>
          </>
        )}
      </PageState>

      <p className="text-sm text-gray-500">
        Book categories are managed in{" "}
        <Link to="/categoryMaster" className="font-semibold text-[#27348b] underline">
          Category Master
        </Link>
        .
      </p>

      {/* SAVE BAR */}
      {form && (
        <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm">
            {error && <p className="font-semibold text-red-600">{error}</p>}
            {message && <p className="font-semibold text-green-700">{message}</p>}
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                if (settingsReq.data) setForm(toForm(settingsReq.data));
                setError("");
                setMessage("");
              }}
              className="h-10 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
            >
              Discard changes
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 rounded-lg bg-[#27348b] px-4 text-sm font-semibold text-white transition hover:bg-[#1f2a70] disabled:opacity-60"
            >
              {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : "Save Settings"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}

export default function LibrarySetup() {
  return (
    <SessionBoundary>
      <LibrarySetupContent />
    </SessionBoundary>
  );
}
