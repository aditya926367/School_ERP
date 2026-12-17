// Parent portal helpers: error text, formatting and the standard
// "which child" page states. Data always comes from the API; nothing here
// invents values (a missing value is shown as missing, never as 0).
import type { ReactNode } from "react";
import { ApiError } from "../../api/common/apiClient";
import { ParentAccessChangedError, ParentTimeoutError } from "./parentDataCache";
import type { ParentChildSummary } from "../../api/parent/parentPortalApi";
import { ErrorBox, InfoBox, PageLoader } from "../components/parent/ParentPortalUi";

export type ParentSelection = {
  loading: boolean;
  error: unknown;
  children: ParentChildSummary[] | null;
  selectedId: string;
  select: (id: string) => void;
  retry: () => void;
  pending?: boolean;
  // The shown list could not be confirmed now (not an authorization failure)
  refreshError?: unknown;
};

export const NOT_RECORDED = "Not recorded";

export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Your session has ended. Please sign in again.";
    if (error.status === 403) {
      return /feature|module|disabled|not enabled/i.test(error.message)
        ? "This section is not enabled for your school."
        : "You don't have access to this information.";
    }
    if (error.status === 404) return error.message || "Not found.";
    if (error.status >= 500) return fallback;
    return error.message || fallback;
  }
  if (error instanceof ParentAccessChangedError) return error.message;
  if (error instanceof ParentTimeoutError) return "The server is taking too long to respond. Please retry.";
  if (error instanceof TypeError) return "Could not reach the server. Check your connection and try again.";
  return fallback;
}

export function childLabel(child: ParentChildSummary) {
  const e = child.enrollment;
  const cls = e?.class_name ? `Class ${e.class_name}${e.section_name ? ` – ${e.section_name}` : ""}` : "";
  return cls ? `${child.name} (${cls})` : child.name;
}

export function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

// ---------- formatting ----------

export function formatMoney(value: string | number | null | undefined, currency = "INR") {
  if (value === null || value === undefined || value === "") return "—";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, minimumFractionDigits: 2 }).format(amount);
  } catch {
    return amount.toFixed(2);
  }
}

// Dates from the API are calendar dates ("2026-12-01" or "...T00:00:00.000Z");
// show the calendar date itself, not a timezone-shifted one.
export function dateOnly(value: string | null | undefined) {
  return value ? value.slice(0, 10) : "";
}

export function formatDate(value: string | null | undefined) {
  const day = dateOnly(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return "—";
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatDateTime(value: string | null | undefined, timeZone?: string) {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  try {
    return parsed.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", ...(timeZone ? { timeZone } : {}) });
  } catch {
    return parsed.toLocaleString("en-IN");
  }
}

export function titleCase(value: string | null | undefined) {
  if (!value) return "—";
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// Standard states before a child-specific page can show data.
// Returns an element to render, or null when a child is selected.
export function childGate(selection: ParentSelection, what: string): ReactNode | null {
  if (selection.loading) return <PageLoader label={`Loading ${what}`} />;
  if (selection.error) {
    return <ErrorBox message={errorMessage(selection.error, "Could not load your children.")} onRetry={selection.retry} pending={selection.pending} />;
  }
  if (!selection.children || selection.children.length === 0) {
    return <InfoBox>No children are linked to your account yet. Please contact the school office.</InfoBox>;
  }
  return null;
}

