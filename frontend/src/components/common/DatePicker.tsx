import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import "./DatePicker.css";

// Native date fields retain their form bindings and keyboard editing.
export default function DatePicker() {
  const [field, setField] = useState<HTMLInputElement | null>(null);

  useEffect(() => {
    function open(event: MouseEvent | KeyboardEvent) {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || input.type !== "date" ||
          input.readOnly || input.matches(":disabled") || event.defaultPrevented) return;
      if (event instanceof KeyboardEvent && !(event.altKey && event.key === "ArrowDown") && event.key !== "F4") return;
      event.preventDefault();
      setField(input);
    }
    document.addEventListener("click", open);
    document.addEventListener("keydown", open);
    return () => {
      document.removeEventListener("click", open);
      document.removeEventListener("keydown", open);
    };
  }, []);

  return field && <Calendar field={field} close={() => setField(null)} />;
}

const iso = (date: Date) => date.toISOString().slice(0, 10);

function updateInput(input: HTMLInputElement, date: Date | null) {
  if (!input.isConnected || input.disabled || input.readOnly) return;
  input.valueAsDate = date;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function Calendar({ field, close }: { field: HTMLInputElement; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const now = new Date();
  // Date input valueAsDate represents midnight UTC, even in local time zones.
  const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const min = field.min || "0001-01-01";
  const max = field.max || "9999-12-31";
  const clamp = (date: Date) => new Date(iso(date) < min ? min : iso(date) > max ? max : iso(date));
  const [draft, setDraft] = useState(() => clamp(field.valueAsDate ?? today));

  useEffect(() => {
    const popup = dialog.current!;
    popup.showModal();
    return () => popup.close();
  }, []);

  function commit(date: Date | null) {
    updateInput(field, date);
    close();
  }

  const month = draft.getUTCMonth();
  const year = draft.getUTCFullYear();
  const day = draft.getUTCDate();
  const first = new Date(draft);
  first.setUTCDate(1);
  function shift(months: number) {
    const next = new Date(first);
    next.setUTCMonth(month + months + 1, 0);
    next.setUTCDate(Math.min(day, next.getUTCDate()));
    if (next.getUTCFullYear() < 1 || next.getUTCFullYear() > 9999) return draft;
    return clamp(next);
  }
  const last = new Date(first);
  last.setUTCMonth(month + 1, 0);
  const format = (options: Intl.DateTimeFormatOptions) =>
    draft.toLocaleDateString("en-US", { ...options, timeZone: "UTC" });

  function navigation(unit: "month" | "year", label: string) {
    const step = unit === "month" ? 1 : 12;
    return <div className="flex items-center justify-between text-xl font-semibold uppercase">
      <button type="button" aria-label={"Previous " + unit} disabled={shift(-step).getTime() === draft.getTime()}
        onClick={() => setDraft(shift(-step))}><ChevronLeft /></button>
      {label}
      <button type="button" aria-label={"Next " + unit} disabled={shift(step).getTime() === draft.getTime()}
        onClick={() => setDraft(shift(step))}><ChevronRight /></button>
    </div>;
  }

  return <dialog ref={dialog} aria-label="Choose date" className="date-popup m-auto overflow-y-auto rounded-xl bg-white text-slate-900 shadow-2xl backdrop:bg-slate-950/45"
    onCancel={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="date-popup-header relative px-4 py-3 text-center">
      <button type="button" className="absolute right-2 top-1" aria-label="Close calendar" onClick={close}><X size={18} /></button>
      <div className="text-sm font-medium">{format({ weekday: "long" })}</div>
      {navigation("month", format({ month: "short" }))}
      <div className="text-5xl font-bold">{String(day).padStart(2, "0")}</div>
      {navigation("year", String(year))}
    </div>
    <div className="px-4 pb-3">
      <div aria-live="polite" className="py-3 text-center font-bold uppercase">{format({ month: "long", year: "numeric" })}</div>
      <div className="date-popup-weekdays grid grid-cols-7 py-2 text-center text-xs font-bold">
        {Array.from("SMTWTFS", (letter, index) => <span key={index}>{letter}</span>)}
      </div>
      <div className="grid grid-cols-7 text-sm font-semibold tabular-nums">
        {Array.from({ length: last.getUTCDate() }, (_, i) => {
          const date = new Date(first);
          date.setUTCDate(i + 1);
          const value = iso(date);
          return <div key={value} className="grid place-items-center border-b border-slate-100 py-1"
            style={i === 0 ? { gridColumnStart: first.getUTCDay() + 1 } : undefined}>
            <button type="button" aria-label={value} aria-pressed={day === i + 1}
              disabled={value < min || value > max} onClick={() => setDraft(date)}>
              {value.slice(-2)}
            </button>
          </div>;
        })}
      </div>
      <div className="mt-2 flex items-center gap-1 text-sm font-semibold text-slate-600">
        {!field.required && <button type="button" onClick={() => commit(null)}>Clear</button>}
        <button type="button" disabled={iso(today) < min || iso(today) > max} onClick={() => setDraft(today)}>Today</button>
        <button type="button" className="ml-auto" onClick={close}>Cancel</button>
        <button type="button" className="text-orange-700" disabled={iso(draft) < min || iso(draft) > max} onClick={() => commit(draft)}>OK</button>
      </div>
    </div>
  </dialog>;
}
