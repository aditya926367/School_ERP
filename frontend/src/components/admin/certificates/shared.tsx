// Student search box shared by the admin certificate and award pages.

import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { getStudentRecords } from "../../../../api/admin/studentApi";
import type { StudentRecord } from "../../../../api/admin/studentApi";
import { errorText, inputClass, studentName } from "./utils";

// Search box that finds students by name or admission no. and returns the chosen one
export function StudentPicker({
  value,
  onChange,
  disabled,
}: {
  value: StudentRecord | null;
  onChange: (student: StudentRecord | null) => void;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Results are shown only for a query of 2+ characters (see `shown` below)
  const searching = query.trim().length >= 2;

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      getStudentRecords({ search: q, status: "active", limit: 10 })
        .then((data) => {
          if (!cancelled) {
            setResults(data.students);
            setError("");
          }
        })
        .catch((err) => !cancelled && setError(errorText(err, "Search failed")))
        .finally(() => !cancelled && setLoading(false));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2.5">
        <div>
          <p className="text-sm font-semibold capitalize text-slate-900">{studentName(value)}</p>
          <p className="text-xs text-slate-600">
            {value.admission_no}
            {value.enrollment ? ` · ${value.enrollment.class_name}${value.enrollment.section_name ? ` ${value.enrollment.section_name}` : ""}` : " · not enrolled this year"}
          </p>
        </div>
        {!disabled && (
          <button type="button" onClick={() => onChange(null)} className="rounded p-1 text-slate-500 hover:bg-white" aria-label="Change student">
            <X size={16} />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <Search size={16} className="absolute left-3 top-3 text-slate-400" />
      <input
        disabled={disabled}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Type a name or admission no."
        className={`${inputClass} pl-9`}
      />
      {searching && (
        <div className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {loading && <p className="px-3 py-2 text-sm text-slate-500">Searching…</p>}
          {error && <p className="px-3 py-2 text-sm text-red-600">{error}</p>}
          {!loading && !error && results.length === 0 && <p className="px-3 py-2 text-sm text-slate-500">No active student found.</p>}
          {results.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                onChange(s);
                setQuery("");
                setResults([]);
              }}
              className="block w-full px-3 py-2 text-left hover:bg-slate-50"
            >
              <span className="block text-sm font-medium capitalize text-slate-900">{studentName(s)}</span>
              <span className="block text-xs text-slate-500">
                {s.admission_no}
                {s.enrollment ? ` · ${s.enrollment.class_name}${s.enrollment.section_name ? ` ${s.enrollment.section_name}` : ""}` : ""}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
