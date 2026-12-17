// Admin > Academic Calendar
// Holidays and events of an academic year. Loaded from and saved to the
// backend (/api/admin/holidays); academic years and types come from
// /api/admin/holidays/options, so nothing is hardcoded here.

import DotsLoader from "../../components/common/DotsLoader";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { CalendarCheck, CalendarDays, CalendarRange, LayoutGrid, List, Plus, X } from "lucide-react";

import HolidayMonthGrid from "./HolidayMonthGrid";
import type { CalendarHoliday } from "./HolidayMonthGrid";

import Pagination from "../../components/common/Pagination";
import DataTable from "../../components/common/DataTable";
import type { DataTableColumn } from "../../components/common/DataTable";
import SummaryCard from "../../components/common/SummaryCard";
import { EditButton, DeleteButton } from "../../components/common/ActionButtons";

import {
  createHoliday,
  deleteHoliday,
  getCalendarOptions,
  getHolidays,
  updateHoliday,
} from "../../../api/admin/holidayApi";
import type { ApiHoliday, CalendarOptions, HolidayInput } from "../../../api/admin/holidayApi";

// end is set only for more than one day
type Holiday = CalendarHoliday;

type HolidayForm = {
  title: string;
  start: string;
  end: string;
  type: string;
  description: string;
};

const PAGE_SIZES = [5, 10, 20, 50];

const TYPE_STYLES = [
  "bg-indigo-50 text-indigo-700",
  "bg-emerald-50 text-emerald-700",
  "bg-violet-50 text-violet-700",
  "bg-amber-50 text-amber-700",
  "bg-pink-50 text-pink-700",
];

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 disabled:bg-slate-100";

function toHoliday(row: ApiHoliday): Holiday {
  const start = row.holiday_date.slice(0, 10);
  const end = row.end_date ? row.end_date.slice(0, 10) : null;
  return {
    id: row.id,
    title: row.title,
    start,
    end: end && end !== start ? end : null,
    type: row.holiday_type,
    description: row.description ?? "",
  };
}

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function dayCount(holiday: Holiday) {
  if (!holiday.end) return 1;
  const ms = new Date(`${holiday.end}T00:00:00Z`).getTime() - new Date(`${holiday.start}T00:00:00Z`).getTime();
  return Math.round(ms / 86400000) + 1;
}

function todayIso() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

// Month names for the filter, from the browser's locale (no hardcoded list)
function monthLabel(month: string) {
  return new Date(2000, Number(month) - 1, 1).toLocaleDateString("en-IN", { month: "long" });
}

// Month the grid opens on: this month if it is inside the year, else the year's first month
function defaultMonth(year: { start_date: string; end_date: string } | undefined) {
  const now = todayIso().slice(0, 7);
  if (!year) return now;
  const first = year.start_date.slice(0, 7);
  const last = year.end_date.slice(0, 7);
  return now >= first && now <= last ? now : first;
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong";
}

export default function HolidaysCalendar() {
  const [options, setOptions] = useState<CalendarOptions | null>(null);
  const [optionsError, setOptionsError] = useState("");
  const [yearId, setYearId] = useState("");

  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; rows: Holiday[]; error: string }>({
    key: "",
    rows: [],
    error: "",
  });

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<"calendar" | "list">("calendar");
  const [calendarMonth, setCalendarMonth] = useState(() => todayIso().slice(0, 7));
  const [pageSize, setPageSize] = useState(10);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<HolidayForm>({ title: "", start: "", end: "", type: "", description: "" });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Academic years + types
  useEffect(() => {
    let cancelled = false;
    getCalendarOptions()
      .then((data) => {
        if (cancelled) return;
        setOptions(data);
        const current = data.academic_years.find((y) => y.is_current) ?? data.academic_years[0];
        setYearId(current?.id ?? "");
        setCalendarMonth(defaultMonth(current));
      })
      .catch((err) => {
        if (!cancelled) setOptionsError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Holidays of the selected year
  const requestKey = `${yearId}:${reloadKey}`;
  useEffect(() => {
    if (!yearId) return;
    let cancelled = false;
    getHolidays(yearId)
      .then((rows) => {
        if (!cancelled) setLoaded({ key: requestKey, rows: rows.map(toHoliday), error: "" });
      })
      .catch((err) => {
        if (!cancelled) setLoaded({ key: requestKey, rows: [], error: errorText(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [yearId, requestKey]);

  const loading = Boolean(yearId) && loaded.key !== requestKey;
  // One loader while the years or the holidays are still coming
  const pageLoading = (!options && !optionsError) || loading;
  const holidays = useMemo(() => (loaded.key.startsWith(`${yearId}:`) ? loaded.rows : []), [loaded, yearId]);
  const year = options?.academic_years.find((y) => y.id === yearId) ?? null;
  const yearClosed = year?.status === "completed";

  const typeLabel = useMemo(() => {
    const map = new Map(options?.holiday_types.map((t) => [t.value, t.label]) ?? []);
    return (value: string) => map.get(value) ?? value.charAt(0).toUpperCase() + value.slice(1);
  }, [options]);

  const typeStyle = useMemo(() => {
    const order = options?.holiday_types.map((t) => t.value) ?? [];
    return (value: string) => {
      const index = order.indexOf(value);
      return TYPE_STYLES[(index >= 0 ? index : order.length) % TYPE_STYLES.length];
    };
  }, [options]);

  // Months that fall inside the selected academic year, in order
  const monthOptions = useMemo(() => {
    if (!year) return [];
    const result: { value: string; label: string }[] = [];
    const cursor = new Date(`${year.start_date.slice(0, 7)}-01T00:00:00`);
    const last = new Date(`${year.end_date.slice(0, 7)}-01T00:00:00`);
    while (cursor <= last && result.length < 24) {
      const ym = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
      result.push({ value: ym, label: `${monthLabel(ym.slice(5))} ${cursor.getFullYear()}` });
      cursor.setMonth(cursor.getMonth() + 1);
    }
    return result;
  }, [year]);

  // Search + type apply to both views; the month filter only to the list
  const searched = useMemo(() => {
    const query = search.trim().toLowerCase();
    return holidays.filter((h) => {
      if (typeFilter && h.type !== typeFilter) return false;
      if (!query) return true;
      return [h.title, h.description, typeLabel(h.type), h.start].join(" ").toLowerCase().includes(query);
    });
  }, [holidays, search, typeFilter, typeLabel]);

  const filtered = useMemo(() => {
    if (!monthFilter) return searched;
    const from = `${monthFilter}-01`;
    const to = `${monthFilter}-31`;
    return searched.filter((h) => (h.end ?? h.start) >= from && h.start <= to);
  }, [searched, monthFilter]);

  // Count in the section header: records in the list, or in the month shown
  const visibleCount = useMemo(() => {
    if (view === "list") return filtered.length;
    const from = `${calendarMonth}-01`;
    const to = `${calendarMonth}-31`;
    return searched.filter((h) => (h.end ?? h.start) >= from && h.start <= to).length;
  }, [view, filtered, searched, calendarMonth]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const today = todayIso();
  const summary = useMemo(() => {
    const upcoming = holidays.filter((h) => (h.end ?? h.start) >= today);
    return {
      total: holidays.length,
      days: holidays.reduce((sum, h) => sum + dayCount(h), 0),
      upcoming: upcoming.length,
      next: upcoming[0] ?? null,
    };
  }, [holidays, today]);

  function openAddForm(date = "") {
    setEditingId(null);
    setForm({
      title: "",
      start: date,
      end: "",
      type: options?.holiday_types[0]?.value ?? "",
      description: "",
    });
    setFormError("");
    setIsFormOpen(true);
  }

  function openEditForm(holiday: Holiday) {
    setEditingId(holiday.id);
    setForm({
      title: holiday.title,
      start: holiday.start,
      end: holiday.end ?? "",
      type: holiday.type,
      description: holiday.description,
    });
    setFormError("");
    setIsFormOpen(true);
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditingId(null);
    setFormError("");
  }

  async function handleDelete(holiday: Holiday) {
    if (!window.confirm(`Delete "${holiday.title}"?`)) return;
    setNotice(null);
    try {
      await deleteHoliday(holiday.id);
      setNotice({ type: "success", text: `"${holiday.title}" deleted` });
      setReloadKey((k) => k + 1);
    } catch (err) {
      setNotice({ type: "error", text: errorText(err) });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !year) return;

    const title = form.title.trim();
    if (!title || !form.start) {
      setFormError("Title and date are required.");
      return;
    }
    if (!form.type) {
      setFormError("Select a type.");
      return;
    }
    if (form.end && form.end < form.start) {
      setFormError("End date cannot be before the start date.");
      return;
    }
    const lastDay = form.end || form.start;
    if (form.start < year.start_date.slice(0, 10) || lastDay > year.end_date.slice(0, 10)) {
      setFormError(
        `Dates must be within ${year.name} (${formatDate(year.start_date)} to ${formatDate(year.end_date)}).`
      );
      return;
    }

    const input: HolidayInput = {
      title,
      holiday_date: form.start,
      end_date: form.end && form.end !== form.start ? form.end : null,
      holiday_type: form.type,
      description: form.description.trim() || null,
      academic_year_id: year.id,
    };

    setSaving(true);
    setFormError("");
    try {
      if (editingId) await updateHoliday(editingId, input);
      else await createHoliday(input);
      setNotice({ type: "success", text: editingId ? `"${title}" updated` : `"${title}" added` });
      closeForm();
      setReloadKey((k) => k + 1);
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  const columns: DataTableColumn<Holiday>[] = [
    {
      key: "title",
      header: "Holiday / Event",
      render: (h) => (
        <div>
          <p className="font-medium text-slate-800">{h.title}</p>
          {h.description && <p className="mt-1 text-xs text-slate-500">{h.description}</p>}
        </div>
      ),
    },
    {
      key: "date",
      header: "Date",
      render: (h) => (
        <div className="whitespace-nowrap text-sm text-slate-600">
          {formatDate(h.start)}
          {h.end && <> - {formatDate(h.end)}</>}
          {(h.end ?? h.start) < today && <span className="ml-2 text-xs text-slate-400">(past)</span>}
        </div>
      ),
    },
    {
      key: "days",
      header: "Days",
      render: (h) => <span className="text-sm text-slate-600">{dayCount(h)}</span>,
    },
    {
      key: "type",
      header: "Type",
      render: (h) => (
        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${typeStyle(h.type)}`}>
          {typeLabel(h.type)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "w-28",
      headerClassName: "text-right",
      cellClassName: "text-right",
      render: (h) => (
        <div className="flex items-center justify-end gap-2">
          <EditButton onClick={yearClosed ? undefined : () => openEditForm(h)} />
          <DeleteButton onClick={yearClosed ? undefined : () => void handleDelete(h)} />
        </div>
      ),
    },
  ];

  const noYears = options !== null && options.academic_years.length === 0;

  // One loader for the whole page until the first data arrives
  // (later year changes keep the page and show the table loader instead)
  if ((!options && !optionsError) || (loading && loaded.key === "")) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading calendar" />
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600/10 text-indigo-700">
            <CalendarDays size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">Academic Calendar</h1>
            <p className="mt-1 text-sm text-slate-500">Holidays and school events for each academic year.</p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {options && options.academic_years.length > 0 && (
            <select
              value={yearId}
              onChange={(e) => {
                setYearId(e.target.value);
                setCalendarMonth(defaultMonth(options.academic_years.find((y) => y.id === e.target.value)));
                setMonthFilter("");
                setPage(1);
              }}
              aria-label="Academic year"
              className={`${inputClass} sm:w-48`}
            >
              {options.academic_years.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                  {y.is_current ? " (current)" : ""}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => openAddForm()}
            disabled={!year || yearClosed}
            title={yearClosed ? "This academic year is completed" : undefined}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-medium text-white transition hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-60"
          >
            <Plus size={18} />
            Add Holiday / Event
          </button>
        </div>
      </header>

      {optionsError && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {optionsError}
        </p>
      )}

      {noYears && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          No academic year exists yet. Add one first (Admin &gt; Students, Add Student form, or Academic
          Years), then add holidays here.
        </p>
      )}

      {yearClosed && (
        <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          {year?.name} is completed, so its calendar is read-only.
        </p>
      )}

      {notice && (
        <div
          role={notice.type === "error" ? "alert" : "status"}
          className={`flex items-start justify-between gap-3 rounded-lg p-3 text-sm ${
            notice.type === "error" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss" className="opacity-70 hover:opacity-100">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard
          label="Holidays & events"
          value={summary.total}
          icon={<CalendarDays size={22} />}
          iconBackgroundClassName="bg-indigo-600/10"
          iconClassName="text-indigo-700"
        />
        <SummaryCard
          label="Total days"
          value={summary.days}
          icon={<CalendarRange size={22} />}
          iconBackgroundClassName="bg-emerald-50"
          iconClassName="text-emerald-600"
        />
        <SummaryCard
          label={summary.next ? `Next: ${summary.next.title} (${formatDate(summary.next.start)})` : "Upcoming"}
          value={summary.upcoming}
          icon={<CalendarCheck size={22} />}
          iconBackgroundClassName="bg-violet-50"
          iconClassName="text-violet-600"
        />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-800">
              {year ? `Calendar ${year.name}` : "Calendar"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {pageLoading
                ? ""
                : `${visibleCount} ${visibleCount === 1 ? "record" : "records"}${view === "calendar" ? " this month" : ""}`}
            </p>
          </div>

          <div
            className={`grid grid-cols-1 gap-3 ${
              view === "list" ? "sm:grid-cols-[auto_1fr_1fr_1fr]" : "sm:grid-cols-[auto_1fr_1fr]"
            }`}
          >
            <div className="inline-flex rounded-lg border border-slate-300 p-0.5" role="group" aria-label="View">
              {(
                [
                  ["calendar", "Calendar", LayoutGrid],
                  ["list", "List", List],
                ] as const
              ).map(([value, label, Icon]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setView(value)}
                  aria-pressed={view === value}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                    view === value ? "bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 text-white" : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search..."
              aria-label="Search holidays"
              className={inputClass}
            />
            {view === "list" && (
            <select
              value={monthFilter}
              onChange={(e) => {
                setMonthFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by month"
              className={inputClass}
            >
              <option value="">All months</option>
              {monthOptions.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            )}
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by type"
              className={inputClass}
            >
              <option value="">All types</option>
              {options?.holiday_types.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loaded.error && loaded.key === requestKey ? (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {loaded.error}
          </p>
        ) : view === "calendar" && year ? (
          pageLoading ? (
            <DotsLoader block label="Loading calendar" />
          ) : (
            <HolidayMonthGrid
              month={calendarMonth}
              holidays={searched}
              today={today}
              minDate={year.start_date.slice(0, 10)}
              maxDate={year.end_date.slice(0, 10)}
              readOnly={yearClosed}
              typeStyle={typeStyle}
              typeLabel={typeLabel}
              onMonthChange={setCalendarMonth}
              onDayClick={(date) => openAddForm(date)}
              onHolidayClick={(h) => {
                if (!yearClosed) openEditForm(h);
              }}
            />
          )
        ) : (
          <>
          <DataTable
            data={pageRows}
            columns={columns}
            rowKey={(h) => h.id}
            emptyState={
              pageLoading ? (
                <DotsLoader block label="Loading calendar" />
              ) : (
              <p className="text-sm text-slate-500">
                {holidays.length === 0
                    ? "No holidays or events yet for this year. Click \"Add Holiday / Event\"."
                    : "Nothing matches your filters."}
              </p>
              )
            }
          />

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          pageSizes={PAGE_SIZES}
        />
          </>
        )}
      </section>

      {isFormOpen && year && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="holiday-form-title"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 id="holiday-form-title" className="text-lg font-semibold text-slate-800">
                  {editingId ? "Edit Holiday / Event" : "Add Holiday / Event"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {year.name}: {formatDate(year.start_date)} to {formatDate(year.end_date)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                aria-label="Close form"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              {formError && (
                <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {formError}
                </p>
              )}

              <div>
                <label htmlFor="holiday-title" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Title *
                </label>
                <input
                  id="holiday-title"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  className={inputClass}
                  placeholder="e.g. Republic Day"
                  maxLength={160}
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="holiday-start" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Date *
                  </label>
                  <input
                    id="holiday-start"
                    type="date"
                    value={form.start}
                    min={year.start_date.slice(0, 10)}
                    max={year.end_date.slice(0, 10)}
                    onChange={(e) => setForm((f) => ({ ...f, start: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="holiday-end" className="mb-1.5 block text-sm font-medium text-slate-700">
                    End date
                  </label>
                  <input
                    id="holiday-end"
                    type="date"
                    value={form.end}
                    min={form.start || year.start_date.slice(0, 10)}
                    max={year.end_date.slice(0, 10)}
                    onChange={(e) => setForm((f) => ({ ...f, end: e.target.value }))}
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-slate-500">Only for more than one day (e.g. vacations).</p>
                </div>
              </div>

              <div>
                <label htmlFor="holiday-type" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Type *
                </label>
                <select
                  id="holiday-type"
                  value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                  className={inputClass}
                >
                  {/* keep an older saved type selectable */}
                  {form.type && !options?.holiday_types.some((t) => t.value === form.type) && (
                    <option value={form.type}>{typeLabel(form.type)}</option>
                  )}
                  {options?.holiday_types.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="holiday-description" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  id="holiday-description"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className={`${inputClass} resize-y`}
                  rows={3}
                  placeholder="Optional details"
                  maxLength={2000}
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-medium text-white hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-60"
                >
                  {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : editingId ? "Save Changes" : "Add"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
