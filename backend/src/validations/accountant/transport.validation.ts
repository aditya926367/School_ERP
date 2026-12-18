// Transport module input rules (see transport.service.ts)
import { z } from "zod";

export const transportIdSchema = z.uuid();

export const FUEL_TYPES = ["petrol", "diesel", "cng", "electric"] as const;

export const TRANSPORT_EXPENSE_CATEGORIES = [
  "fuel",
  "tyre",
  "puncture",
  "engine_oil",
  "battery",
  "service",
  "repair",
  "insurance",
  "permit_tax",
  "cleaning",
  "driver",
  "other",
] as const;

const optionalText = (max: number) =>
  z.string().trim().max(max)
    .transform((value) => value || null)
    .nullable()
    .optional();

const isoDate = z.iso.date();

// Money / km sent as numbers or numeric text
const amount = (label: string) =>
  z.coerce.number({ error: `${label} must be a number` })
    .finite()
    .refine((value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6, `${label} can have at most 2 decimals`);

const km = (label: string) =>
  z.coerce.number({ error: `${label} must be a number` })
    .finite()
    .min(0, `${label} cannot be negative`)
    .max(9_999_999, `${label} is too large`)
    .refine((value) => Math.abs(Math.round(value * 10) - value * 10) < 1e-6, `${label} can have at most 1 decimal`);

// A receipt / fuel slip, sent as a data URL (image or PDF, up to 3 MB)
export const receiptUploadSchema = z.object({
  file_name: z.string().trim().min(1).max(200),
  data_url: z.string().min(20).max(5_000_000),
}).strict();

// ---------- Buses ----------
const vehicleFields = {
  bus_no: z.coerce.number().int().min(1, "Bus number must be 1 or more").max(9999),
  name: z.string().trim().min(1, "Bus name is required").max(100),
  model: optionalText(100),
  registration_no: z.string().trim().min(3, "Registration number is required").max(30)
    .transform((value) => value.toUpperCase().replace(/\s+/g, " ")),
  fuel_type: z.enum(FUEL_TYPES),
  seating_capacity: z.coerce.number().int().min(1).max(200).nullable().optional(),
  driver_name: optionalText(120),
  driver_phone: z.string().trim()
    .regex(/^[0-9+\- ]{7,20}$/, "Enter a valid phone number")
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null)),
};

export const vehicleSchema = z.object({
  ...vehicleFields,
  status: z.enum(["active", "inactive"]).default("active"),
}).strict();

// Only the fields sent are changed (no defaults)
export const updateVehicleSchema = z.object({
  ...vehicleFields,
  status: z.enum(["active", "inactive"]),
}).partial().strict();

// ---------- Daily running log ----------
export const dailyLogSchema = z.object({
  vehicle_id: z.uuid(),
  log_date: isoDate,
  opening_km: km("Opening km"),
  closing_km: km("Closing km"),
  fuel_litres: z.coerce.number().positive("Fuel litres must be more than 0").max(2000).nullable().optional(),
  fuel_cost: amount("Fuel cost").refine((v) => v >= 0, "Fuel cost cannot be negative").nullable().optional(),
  notes: optionalText(1000),
  receipt: receiptUploadSchema.nullable().optional(),
}).strict()
  .refine((data) => data.closing_km >= data.opening_km, {
    message: "Closing km cannot be less than opening km",
    path: ["closing_km"],
  })
  .refine((data) => (data.fuel_litres == null) === (data.fuel_cost == null), {
    message: "Enter both fuel litres and fuel cost, or neither",
    path: ["fuel_cost"],
  });

// ---------- Other expenses ----------
export const transportExpenseSchema = z.object({
  vehicle_id: z.uuid(),
  expense_date: isoDate,
  category: z.enum(TRANSPORT_EXPENSE_CATEGORIES),
  amount: amount("Amount").refine((v) => v > 0, "Amount must be more than 0").refine((v) => v <= 10_000_000, "Amount is too large"),
  vendor: optionalText(150),
  bill_no: optionalText(80),
  description: optionalText(1000),
  odometer_km: km("Odometer").nullable().optional(),
  receipt: receiptUploadSchema.nullable().optional(),
}).strict();

// ---------- Lists ----------
const listBase = {
  vehicle_id: z.uuid().optional(),
  from_date: isoDate.optional(),
  to_date: isoDate.optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const dailyLogQuerySchema = z.object(listBase).strict();

export const transportExpenseQuerySchema = z.object({
  ...listBase,
  category: z.enum(TRANSPORT_EXPENSE_CATEGORIES).optional(),
}).strict();

export const transportSummaryQuerySchema = z.object({
  from_date: isoDate,
  to_date: isoDate,
}).strict()
  .refine((data) => data.from_date <= data.to_date, {
    message: "From date must be on or before to date",
    path: ["to_date"],
  });

// One bus's costs day by day and month by month: found by its bus number
// (as the staff know it) or its id. At most two years at a time.
export const busReportQuerySchema = z.object({
  bus_no: z.coerce.number().int().min(1).max(9999).optional(),
  vehicle_id: z.uuid().optional(),
  from_date: isoDate,
  to_date: isoDate,
}).strict()
  .refine((data) => data.bus_no !== undefined || data.vehicle_id !== undefined, {
    message: "Enter a bus number",
    path: ["bus_no"],
  })
  .refine((data) => data.from_date <= data.to_date, {
    message: "From date must be on or before to date",
    path: ["to_date"],
  })
  .refine((data) => Date.parse(data.to_date) - Date.parse(data.from_date) <= 731 * 86_400_000, {
    message: "Choose a period of at most two years",
    path: ["from_date"],
  });

// ---------- Routes (admin) ----------
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM").nullable().optional()
  .or(z.literal("").transform(() => null));

const routeFields = {
  name: z.string().trim().min(1, "Route name is required").max(120),
  vehicle_id: z.uuid().nullable().optional(),
  // From where to where, how far and how long (one way)
  start_point: optionalText(150),
  end_point: optionalText(150),
  distance_km: km("Distance").max(2000, "Distance is too large").nullable().optional(),
  travel_minutes: z.coerce.number().int("Travel time must be whole minutes")
    .min(1, "Travel time must be at least 1 minute").max(600, "Travel time can be at most 10 hours")
    .nullable().optional(),
  stops: optionalText(4000),
  pickup_time: time,
  drop_time: time,
};

export const routeSchema = z.object({
  ...routeFields,
  status: z.enum(["active", "inactive"]).default("active"),
}).strict();

export const updateRouteSchema = z.object({
  ...routeFields,
  status: z.enum(["active", "inactive"]),
}).partial().strict();

// ---------- Bus: driver (from staff) + the routes it runs (admin) ----------
export const vehicleAssignmentSchema = z.object({
  driver_staff_id: z.uuid().nullable(),
  route_ids: z.array(z.uuid()).max(20, "A bus can run at most 20 routes")
    .transform((ids) => [...new Set(ids)]),
}).strict();

export const driverQuerySchema = z.object({
  // "1" = every active staff member, not only those whose role is Driver
  all: z.enum(["0", "1"]).optional(),
}).strict();

// ---------- Student assignments (admin) ----------
export const assignmentSchema = z.object({
  student_id: z.uuid(),
  route_id: z.uuid(),
  stop_name: optionalText(120),
}).strict();

export const assignmentQuerySchema = z.object({
  route_id: z.uuid().optional(),
  vehicle_id: z.uuid().optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

export const studentSearchSchema = z.object({
  search: z.string().trim().min(1).max(100),
}).strict();

export type VehicleInput = z.infer<typeof vehicleSchema>;
export type UpdateVehicleInput = z.infer<typeof updateVehicleSchema>;
export type DailyLogInput = z.infer<typeof dailyLogSchema>;
export type TransportExpenseInput = z.infer<typeof transportExpenseSchema>;
export type DailyLogQuery = z.infer<typeof dailyLogQuerySchema>;
export type TransportExpenseQuery = z.infer<typeof transportExpenseQuerySchema>;
export type TransportSummaryQuery = z.infer<typeof transportSummaryQuerySchema>;
export type BusReportQuery = z.infer<typeof busReportQuerySchema>;
export type VehicleAssignmentInput = z.infer<typeof vehicleAssignmentSchema>;
export type RouteInput = z.infer<typeof routeSchema>;
export type UpdateRouteInput = z.infer<typeof updateRouteSchema>;
export type AssignmentInput = z.infer<typeof assignmentSchema>;
export type AssignmentQuery = z.infer<typeof assignmentQuerySchema>;
export type ReceiptUpload = z.infer<typeof receiptUploadSchema>;
