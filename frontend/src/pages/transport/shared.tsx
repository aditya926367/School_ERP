// Pieces shared by the Transport tabs
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { FileText, X } from "lucide-react";
import { openReceipt, RECEIPT_ACCEPT, readReceipt } from "../../../api/accountant/transportApi";
import type { ReceiptUpload, Vehicle } from "../../../api/accountant/transportApi";
import { card, inputCls } from "./utils";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="grid gap-1 text-sm font-medium text-slate-700">
      {label}
      {children}
      {hint && <span className="text-xs font-normal text-slate-500">{hint}</span>}
    </label>
  );
}

export function Modal({ title, onClose, children, wide = false }: {
  title: string; onClose: () => void; children: ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`${card} w-full ${wide ? "max-w-3xl" : "max-w-xl"} bg-white p-6`}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// Choose a receipt / slip photo or PDF; reports the file ready to upload
export function ReceiptInput({ value, onChange, disabled }: {
  value: ReceiptUpload | null; onChange: (value: ReceiptUpload | null) => void; disabled?: boolean;
}) {
  const [error, setError] = useState("");
  return (
    <div className="grid gap-1 text-sm font-medium text-slate-700">
      Receipt / slip (photo or PDF, up to 3 MB)
      {value ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800">
          <span className="flex min-w-0 items-center gap-2"><FileText size={16} className="shrink-0" /><span className="truncate">{value.file_name}</span></span>
          <button type="button" disabled={disabled} onClick={() => onChange(null)} className="text-xs font-semibold underline">Remove</button>
        </div>
      ) : (
        <input
          type="file"
          accept={RECEIPT_ACCEPT}
          capture="environment"
          disabled={disabled}
          className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            setError("");
            try {
              onChange(await readReceipt(file));
            } catch (err) {
              setError(err instanceof Error ? err.message : "The file could not be read.");
            }
          }}
        />
      )}
      {error && <span role="alert" className="text-xs font-normal text-red-700">{error}</span>}
    </div>
  );
}

// "View" link for a stored receipt
export function ReceiptLink({ fileId, fileName }: { fileId: string | null; fileName: string | null }) {
  const [error, setError] = useState("");
  if (!fileId) return <span className="text-slate-400">—</span>;
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        title={fileName ?? "Receipt"}
        onClick={() => { setError(""); openReceipt(fileId).catch((err) => setError(err instanceof Error ? err.message : "Could not open")); }}
        className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-indigo-700 hover:underline"
      >
        <FileText size={14} /> View
      </button>
      {error && <span className="text-xs text-red-700">{error}</span>}
    </span>
  );
}

// Bus picker used by the log, expense and route forms
export function BusSelect({ buses, value, onChange, disabled, allowEmpty, emptyLabel = "Select bus", required = true }: {
  buses: Vehicle[]; value: string; onChange: (value: string) => void; disabled?: boolean;
  allowEmpty?: boolean; emptyLabel?: string; required?: boolean;
}) {
  return (
    <select className={inputCls} value={value} disabled={disabled} required={required && !allowEmpty} onChange={(event) => onChange(event.target.value)}>
      <option value="">{emptyLabel}</option>
      {buses.map((bus) => (
        <option key={bus.id} value={bus.id}>
          Bus {bus.bus_no} · {bus.name} ({bus.registration_no}){bus.status === "inactive" ? " — inactive" : ""}
        </option>
      ))}
    </select>
  );
}
