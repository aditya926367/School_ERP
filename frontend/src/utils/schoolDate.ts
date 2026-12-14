// Date-input helpers for attendance (no timezone maths: values are the
// YYYY-MM-DD strings the date box and the API use).

// A complete, real calendar date typed as YYYY-MM-DD (a 4-digit year, no
// rollover such as 2026-02-30). Anything else is still being typed.
export function isCompleteIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

// Why a typed date cannot be used yet ("" = it can). Only complete dates
// inside the academic year and not after the school's today are loaded.
export function attendanceDateProblem(value: string, min: string, max: string, schoolToday: string) {
  if (!value || !isCompleteIsoDate(value)) return "Enter a complete date.";
  if (value > schoolToday) return "Attendance cannot be marked for a future date.";
  if (min && value < min) return `Choose a date on or after ${min} (start of the academic year).`;
  if (max && value > max) return `Choose a date on or before ${max}.`;
  return "";
}
