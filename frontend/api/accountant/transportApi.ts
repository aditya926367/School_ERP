// api/transportApi.ts
// Transport: buses, daily running (km + fuel), bus expenses with bills, routes and
// which student travels on which bus.
// Backend: /api/accountant/transport (admin + accountant; routes and student
// assignments can be changed by the admin only).
// Money and km come as text ("1500.00", "42.5"); dates as "YYYY-MM-DD".

import apiClient from "../common/apiClient";
import { API_BASE_URL } from "../../src/config/api";
import { schoolAuthFetch } from "../../src/utils/schoolAuth";

type ApiResponse<T> = { success: boolean; message?: string; data: T };
type Pagination = { page: number; limit: number; total: number; totalPages: number };

const BASE = "/accountant/transport";

function qs(params: Record<string, string | number | undefined | null>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

const get = async <T>(path: string) => (await apiClient.get<ApiResponse<T>>(`${BASE}${path}`)).data;
const post = async <T>(path: string, body: unknown) => (await apiClient.post<ApiResponse<T>>(`${BASE}${path}`, body)).data;
const patch = async <T>(path: string, body: unknown) => (await apiClient.patch<ApiResponse<T>>(`${BASE}${path}`, body)).data;
const put = async <T>(path: string, body: unknown) => (await apiClient.put<ApiResponse<T>>(`${BASE}${path}`, body)).data;
const del = async <T>(path: string) => (await apiClient.delete<ApiResponse<T>>(`${BASE}${path}`)).data;

// ---------- Lookups ----------
export type FuelType = "petrol" | "diesel" | "cng" | "electric";

export const FUEL_TYPES: { value: FuelType; label: string }[] = [
  { value: "diesel", label: "Diesel" },
  { value: "petrol", label: "Petrol" },
  { value: "cng", label: "CNG" },
  { value: "electric", label: "Electric" },
];

export type ExpenseCategory =
  | "fuel" | "tyre" | "puncture" | "engine_oil" | "battery" | "service" | "repair"
  | "insurance" | "permit_tax" | "cleaning" | "driver" | "other";

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: "tyre", label: "Tyre" },
  { value: "puncture", label: "Puncture" },
  { value: "engine_oil", label: "Engine oil" },
  { value: "battery", label: "Battery" },
  { value: "service", label: "Service / maintenance" },
  { value: "repair", label: "Repair" },
  { value: "fuel", label: "Fuel (extra fill)" },
  { value: "insurance", label: "Insurance" },
  { value: "permit_tax", label: "Permit / road tax" },
  { value: "cleaning", label: "Cleaning" },
  { value: "driver", label: "Driver / helper" },
  { value: "other", label: "Other" },
];

export const categoryLabel = (value: string) =>
  EXPENSE_CATEGORIES.find((c) => c.value === value)?.label ?? value;

export const fuelLabel = (value: string) =>
  FUEL_TYPES.find((f) => f.value === value)?.label ?? value;

// ---------- Buses ----------
export type Vehicle = {
  id: string;
  bus_no: number;
  name: string;
  model: string | null;
  registration_no: string;
  fuel_type: FuelType;
  seating_capacity: number | null;
  // The driver from Admin > Staff (assigned on Transport > Assign driver & route);
  // older buses may only have a typed name and no driver_staff_id
  driver_staff_id: string | null;
  driver_staff_code: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  status: "active" | "inactive";
  last_closing_km: string | null;
  last_log_date: string | null;
  route_names: string[];
  student_count: number;
};

export type VehicleFields = {
  bus_no: number;
  name: string;
  model: string | null;
  registration_no: string;
  fuel_type: FuelType;
  seating_capacity: number | null;
  status: "active" | "inactive";
};

export const getVehicles = () => get<Vehicle[]>("/vehicles");
export const createVehicle = (fields: VehicleFields) => post<Vehicle>("/vehicles", fields);
export const updateVehicle = (id: string, fields: Partial<VehicleFields>) => patch<Vehicle>(`/vehicles/${id}`, fields);

// ---------- Drivers (Admin > Staff) + a bus's driver and routes (admin) ----------
export type Driver = {
  id: string;
  staff_code: string;
  name: string;
  phone: string | null;
  designation: string | null;
  vehicle_id: string | null; // the bus this person drives now
  bus_no: number | null;
};

// all = every active staff member, not only those whose role is Driver
export const getDrivers = (all = false) => get<Driver[]>(`/drivers${qs({ all: all ? 1 : undefined })}`);
export const assignVehicle = (id: string, fields: { driver_staff_id: string | null; route_ids: string[] }) =>
  put<{ bus: Vehicle; moved: string[] }>(`/vehicles/${id}/assignment`, fields);

// ---------- Receipt upload ----------
export type ReceiptUpload = { file_name: string; data_url: string };

export const RECEIPT_MAX_BYTES = 3 * 1024 * 1024;
export const RECEIPT_ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";

// Reads a chosen file for upload; throws a readable message for a bad file
export function readReceipt(file: File): Promise<ReceiptUpload> {
  if (!RECEIPT_ACCEPT.split(",").includes(file.type)) {
    return Promise.reject(new Error("Receipt must be a JPG, PNG, WEBP image or a PDF."));
  }
  if (file.size > RECEIPT_MAX_BYTES) {
    return Promise.reject(new Error("Receipt must be 3 MB or smaller."));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ file_name: file.name, data_url: String(reader.result) });
    reader.onerror = () => reject(new Error("The receipt file could not be read."));
    reader.readAsDataURL(file);
  });
}

// Opens a stored receipt in a new tab (it needs the login token, so it is fetched first)
export async function openReceipt(fileId: string) {
  const tab = window.open("", "_blank");
  const res = await schoolAuthFetch(`${API_BASE_URL}${BASE}/files/${fileId}`);
  if (!res.ok) {
    tab?.close();
    throw new Error("The receipt could not be opened.");
  }
  const url = URL.createObjectURL(await res.blob());
  if (tab) tab.location.href = url;
  else window.location.href = url;
  // Give the new tab time to load it before the link is released
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// ---------- Daily running log ----------
export type DailyLog = {
  id: string;
  vehicle_id: string;
  bus_no: number;
  bus_name: string;
  fuel_type: FuelType;
  log_date: string;
  opening_km: string;
  closing_km: string;
  distance_km: string;
  fuel_litres: string | null;
  fuel_cost: string | null;
  receipt_file_id: string | null;
  receipt_file_name: string | null;
  notes: string | null;
  recorded_by_name: string | null;
};

export type DailyLogFields = {
  vehicle_id: string;
  log_date: string;
  opening_km: number;
  closing_km: number;
  fuel_litres: number | null;
  fuel_cost: number | null;
  notes: string | null;
  receipt: ReceiptUpload | null;
};

export type ListFilters = {
  vehicle_id?: string;
  from_date?: string;
  to_date?: string;
  page?: number;
  limit?: number;
};

export const getDailyLogs = (filters: ListFilters) =>
  get<{ records: DailyLog[]; totals: { distance_km: string; fuel_litres: string; fuel_cost: string }; pagination: Pagination }>(
    `/daily-logs${qs(filters)}`
  );
export const createDailyLog = (fields: DailyLogFields) => post<DailyLog>("/daily-logs", fields);
export const deleteDailyLog = (id: string) => del<{ id: string }>(`/daily-logs/${id}`);

// ---------- Other expenses ----------
export type TransportExpense = {
  id: string;
  vehicle_id: string;
  bus_no: number;
  bus_name: string;
  expense_date: string;
  category: ExpenseCategory;
  amount: string;
  vendor: string | null;
  bill_no: string | null;
  description: string | null;
  odometer_km: string | null;
  receipt_file_id: string | null;
  receipt_file_name: string | null;
  recorded_by_name: string | null;
};

export type TransportExpenseFields = {
  vehicle_id: string;
  expense_date: string;
  category: ExpenseCategory;
  amount: number;
  vendor: string | null;
  bill_no: string | null;
  description: string | null;
  odometer_km: number | null;
  receipt: ReceiptUpload | null;
};

export const getTransportExpenses = (filters: ListFilters & { category?: ExpenseCategory }) =>
  get<{ records: TransportExpense[]; totals: { amount: string }; pagination: Pagination }>(`/expenses${qs(filters)}`);
export const createTransportExpense = (fields: TransportExpenseFields) => post<TransportExpense>("/expenses", fields);
export const deleteTransportExpense = (id: string) => del<{ id: string }>(`/expenses/${id}`);

// ---------- Summary ----------
export type BusSummary = {
  id: string;
  bus_no: number;
  name: string;
  registration_no: string;
  fuel_type: FuelType;
  status: string;
  days: number;
  distance_km: string;
  fuel_litres: string;
  fuel_cost: string;
  other_expenses: string;
  total_cost: string;
  cost_per_km: string | null;
  km_per_litre: string | null;
};

export type TransportSummary = {
  from_date: string;
  to_date: string;
  totals: {
    distance_km: string;
    fuel_litres: string;
    fuel_cost: string;
    other_expenses: string;
    total_cost: string;
    cost_per_km: string | null;
  };
  buses: BusSummary[];
  categories: { category: ExpenseCategory; amount: string; count: number }[];
};

export const getTransportSummary = (from_date: string, to_date: string) =>
  get<TransportSummary>(`/summary${qs({ from_date, to_date })}`);

// ---------- One bus: costs per day and per month ----------
export type BusCostTotals = {
  days_run: number;
  expense_entries: number;
  distance_km: string;
  fuel_litres: string;
  fuel_cost: string;
  other_expenses: string;
  total_cost: string;
  cost_per_km: string | null;
  km_per_litre: string | null;
};

export type BusCostDay = {
  date: string;
  ran: boolean;
  distance_km: string;
  fuel_litres: string;
  fuel_cost: string;
  other_expenses: string;
  expense_entries: number;
  categories: ExpenseCategory[];
  total_cost: string;
};

export type BusExpenseReport = {
  bus: Vehicle;
  from_date: string;
  to_date: string;
  totals: BusCostTotals;
  months: (BusCostTotals & { month: string })[]; // month = "YYYY-MM", newest first
  days: BusCostDay[]; // newest first; only days the bus ran or had an expense
  categories: { category: ExpenseCategory; amount: string; count: number }[];
};

// Look a bus up by its number (1, 2, 3 ...)
export const getBusExpenseReport = (bus_no: number, from_date: string, to_date: string) =>
  get<BusExpenseReport>(`/bus-report${qs({ bus_no, from_date, to_date })}`);

// ---------- Routes ----------
export type Route = {
  id: string;
  name: string;
  vehicle_id: string | null;
  bus_no: number | null;
  bus_name: string | null;
  seating_capacity: number | null;
  driver_name: string | null;
  driver_phone: string | null;
  start_point: string | null;
  end_point: string | null;
  distance_km: string | null; // one way
  travel_minutes: number | null; // one way
  stops: string | null;
  pickup_time: string | null;
  drop_time: string | null;
  status: "active" | "inactive";
  student_count: number;
};

export type RouteFields = {
  name: string;
  vehicle_id: string | null;
  start_point: string | null;
  end_point: string | null;
  distance_km: number | null;
  travel_minutes: number | null;
  stops: string | null;
  pickup_time: string | null;
  drop_time: string | null;
  status: "active" | "inactive";
};

export const getRoutes = () => get<Route[]>("/routes");
export const createRoute = (fields: RouteFields) => post<Route>("/routes", fields);
export const updateRoute = (id: string, fields: Partial<RouteFields>) => patch<Route>(`/routes/${id}`, fields);

// ---------- Students on buses ----------
export type Assignment = {
  id: string;
  student_id: string;
  admission_no: string;
  student_name: string;
  class_name: string | null;
  section_name: string | null;
  route_id: string;
  route_name: string;
  vehicle_id: string | null;
  bus_no: number | null;
  bus_name: string | null;
  stop_name: string | null;
};

export type StudentOption = {
  id: string;
  admission_no: string;
  student_name: string;
  class_name: string | null;
  section_name: string | null;
  current_route_name: string | null;
};

export const getAssignments = (filters: { route_id?: string; vehicle_id?: string; search?: string; page?: number; limit?: number }) =>
  get<{ records: Assignment[]; pagination: Pagination }>(`/assignments${qs(filters)}`);
export const searchTransportStudents = (search: string) => get<StudentOption[]>(`/students${qs({ search })}`);
export const assignStudent = (fields: { student_id: string; route_id: string; stop_name: string | null }) =>
  put<{ student_id: string; route_id: string }>("/assignments", fields);
export const unassignStudent = (studentId: string) => del<{ student_id: string }>(`/assignments/${studentId}`);
