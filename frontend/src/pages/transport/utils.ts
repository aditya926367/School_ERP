// Plain helpers shared by the Transport tabs (components are in shared.tsx)
export { btn, card, inputCls } from "../accountant/feesShared";

// Admin sees route / student editing (the backend checks the role again)
export const isAdminUser = () => localStorage.getItem("role") === "admin";

export const ghostBtn =
  "h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60";
export const dangerBtn =
  "rounded-lg px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60";

export const busLabel = (bus: { bus_no: number | null; bus_name?: string | null; name?: string | null }) =>
  bus.bus_no == null ? "No bus" : `Bus ${bus.bus_no}${bus.bus_name ?? bus.name ? ` · ${bus.bus_name ?? bus.name}` : ""}`;

export const km = (value: string | number | null | undefined) =>
  value == null ? "—" : `${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 1 })} km`;

export const litres = (value: string | number | null | undefined) =>
  value == null ? "—" : `${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })} L`;

// 80 -> "1 h 20 min"
export const minutesLabel = (minutes: number | null | undefined) => {
  if (!minutes) return "—";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
};

// "School → Sector 12", or "" when neither end is set
export const routeEnds = (route: { start_point: string | null; end_point: string | null }) =>
  route.start_point || route.end_point ? `${route.start_point ?? "?"} → ${route.end_point ?? "?"}` : "";

// "" -> null, otherwise a number (forms keep text while typing)
export const numberOrNull = (value: string) => (value.trim() === "" ? null : Number(value));
export const textOrNull = (value: string) => (value.trim() === "" ? null : value.trim());

// First day of the current month (school time zone handled by todayISO's caller)
export const monthStart = (today: string) => `${today.slice(0, 7)}-01`;

