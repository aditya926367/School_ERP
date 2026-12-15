// Shared components for the Parent portal pages (child picker, page
// states). Formatting helpers are in utils/parentFormat.tsx.
import type { ReactNode } from "react";
import { AlertCircle, RefreshCw, UserRound } from "lucide-react";
import DotsLoader from "../common/DotsLoader";
import { childLabel, titleCase, type ParentSelection } from "../../utils/parentFormat";

// ---------- page states ----------

export function PageTitle({ title, subtitle, children }: { title: string; subtitle: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        <p className="mt-1 text-sm text-gray-500">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

export function ErrorBox({ message, onRetry, pending = false }: { message: string; onRetry?: () => void; pending?: boolean }) {
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
      <span className="flex items-start gap-2">
        <AlertCircle size={18} className="mt-0.5 shrink-0" />
        {message}
      </span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={pending}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-300 bg-white px-3 py-1.5 font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? <DotsLoader size="sm" tone="inherit" decorative /> : <RefreshCw size={15} />} {pending ? "Retrying" : "Retry"}
        </button>
      )}
    </div>
  );
}

// Small inline indicator while cached data is being refreshed
export function RefreshingNote({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span role="status" className="inline-flex items-center gap-2 text-xs text-gray-500">
      <DotsLoader size="sm" decorative /> Updating…
    </span>
  );
}

// Status of data shown from the cache: "Updating…" while it is refreshed,
// or a short note with Retry when the refresh failed (the shown data stays)
export function ResourceStatus({ r }: { r: { data: unknown; refreshing: boolean; error: unknown; pending: boolean; retry: () => void } }) {
  if (r.data !== null && r.error && !r.pending) {
    return (
      <span role="alert" className="inline-flex items-center gap-2 text-xs text-amber-700">
        Could not refresh; showing the last loaded data.
        <button type="button" onClick={r.retry} className="font-medium underline">
          Retry
        </button>
      </span>
    );
  }
  return <RefreshingNote show={r.refreshing} />;
}

export function InfoBox({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{children}</div>
  );
}

export function EmptyState({ text }: { text: string }) {
  return <p className="rounded-lg bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">{text}</p>;
}

export function PageLoader({ label }: { label: string }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <DotsLoader block size="lg" label={label} />
    </div>
  );
}

// Picker for the shared selected child (hidden text when only one child)
export function ChildPicker({ selection }: { selection: ParentSelection }) {
  const { children, selectedId, select, refreshError } = selection;
  if (!children || children.length === 0) return null;
  const only = children.length === 1 ? children[0] : null;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3">
      <div className="rounded-lg bg-blue-100 p-2 text-blue-700">
        <UserRound size={20} />
      </div>
      <div className="min-w-0">
        {only ? (
          <>
            <p className="text-xs text-gray-500">Child</p>
            <p className="truncate text-sm font-semibold text-gray-900">{childLabel(only)}</p>
          </>
        ) : (
          <>
            <label htmlFor="parent-child" className="block text-xs text-gray-500">
              Select Child
            </label>
            <select
              id="parent-child"
              value={selectedId}
              onChange={(event) => select(event.target.value)}
              className="mt-1 max-w-[16rem] bg-transparent text-sm font-semibold text-gray-900 outline-none"
            >
              {children.map((child) => (
                <option key={child.id} value={child.id}>
                  {childLabel(child)}
                </option>
              ))}
            </select>
          </>
        )}
      </div>
      {refreshError ? (
        <span role="alert" className="inline-flex items-center gap-2 text-xs text-amber-700">
          Could not confirm your linked children right now.
          <button type="button" onClick={selection.retry} disabled={selection.pending} className="font-medium underline disabled:opacity-50">
            Retry
          </button>
        </span>
      ) : null}
    </div>
  );
}

export function StatCard({ label, value, hint, tone = "gray", icon }: { label: string; value: ReactNode; hint?: string; tone?: "gray" | "green" | "red" | "amber" | "blue"; icon?: ReactNode }) {
  const toneClass = {
    gray: "text-gray-900",
    green: "text-green-700",
    red: "text-red-600",
    amber: "text-amber-700",
    blue: "text-blue-700",
  }[tone];
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-gray-500">{label}</p>
          <p className={`mt-2 truncate text-2xl font-bold ${toneClass}`}>{value}</p>
          {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
        </div>
        {icon}
      </div>
    </div>
  );
}

export function StatusPill({ status }: { status: string | null | undefined }) {
  const s = (status ?? "").toLowerCase();
  const tone =
    ["present", "paid", "success", "evaluated", "pass", "published", "submitted"].includes(s)
      ? "bg-green-50 text-green-700"
      : ["absent", "overdue", "fail", "unpaid", "failed", "cancelled"].includes(s)
        ? "bg-red-50 text-red-700"
        : ["late", "partially_paid", "pending", "leave", "closed"].includes(s)
          ? "bg-amber-50 text-amber-700"
          : "bg-gray-100 text-gray-700";
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}>{titleCase(status)}</span>;
}
