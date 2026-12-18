// ==========================================
// TRANSPORT
// ==========================================
// Tables (migration 20261217120000_transport_module):
//   transport_vehicles            buses (bus no. 1, 2, 3 ..., name, model, fuel type)
//   transport_daily_logs          one row per bus per day: opening / closing km, fuel filled + slip
//   transport_expenses            every other bus cost (tyre, puncture, oil, battery, service ...) + bill
//   transport_routes              routes, each served by one bus       (admin edits)
//   transport_student_assignments which student travels on which route (admin edits)
//
// Accountant + admin: buses, daily logs, expenses, receipts.
// Admin only: routes and student assignments (the accountant can view them).
// Fuel cost + expenses = transport outflow in the finance report (transportOutflow below).

import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";
import { StudentError } from "./student.service";
import { createAuditLog } from "./audit-log.service";

import type { FinanceActor } from "./fee-assignment.service";
import type {
  AssignmentInput,
  BusReportQuery,
  AssignmentQuery,
  DailyLogInput,
  DailyLogQuery,
  ReceiptUpload,
  RouteInput,
  TransportExpenseInput,
  TransportExpenseQuery,
  TransportSummaryQuery,
  UpdateRouteInput,
  UpdateVehicleInput,
  VehicleAssignmentInput,
  VehicleInput,
} from "../validations/accountant/transport.validation";

const MODULE = "Transport";

// ==========================================
// ACCESS
// ==========================================

function requireTransportAccess(actor: FinanceActor) {
  if (!actor.roles.includes("admin") && !actor.roles.includes("accountant")) {
    throw new StudentError(403, "Transport access required");
  }
}

function requireAdmin(actor: FinanceActor, message = "Only the admin can change routes and student assignments") {
  if (!actor.roles.includes("admin")) {
    throw new StudentError(403, message);
  }
}

// ==========================================
// DATES
// ==========================================

// Today in the school's time zone (India)
function todayDate(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function requireNotFuture(date: string, label: string) {
  if (date > todayDate()) {
    throw new StudentError(400, `${label} cannot be in the future`);
  }
}

function dateRange(column: Prisma.Sql, from?: string, to?: string) {
  const parts: Prisma.Sql[] = [];
  if (from) parts.push(Prisma.sql`${column} >= ${from}::date`);
  if (to) parts.push(Prisma.sql`${column} <= ${to}::date`);
  return parts;
}

// ==========================================
// RECEIPTS (fuel slips, bills)
// ==========================================

const RECEIPT_MAX_BYTES = 3 * 1024 * 1024;
const RECEIPT_MIMES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

function decodeReceipt(receipt: ReceiptUpload) {
  const match = /^data:([a-z]+\/[a-z0-9.+-]+);base64,(.+)$/i.exec(receipt.data_url);
  if (!match) throw new StudentError(400, "The receipt file could not be read");

  const mime = match[1]!.toLowerCase();
  if (!RECEIPT_MIMES.includes(mime)) {
    throw new StudentError(400, "Receipt must be a JPG, PNG, WEBP image or a PDF");
  }

  const data = Buffer.from(match[2]!, "base64");
  if (data.length === 0) throw new StudentError(400, "The receipt file is empty");
  if (data.length > RECEIPT_MAX_BYTES) {
    throw new StudentError(400, "Receipt must be 3 MB or smaller");
  }

  // The content must really be the type it claims to be
  const valid =
    (mime === "image/jpeg" && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) ||
    (mime === "image/png" && data.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) ||
    (mime === "image/webp" &&
      data.subarray(0, 4).toString("ascii") === "RIFF" &&
      data.subarray(8, 12).toString("ascii") === "WEBP") ||
    (mime === "application/pdf" && data.subarray(0, 5).toString("ascii") === "%PDF-");
  if (!valid) throw new StudentError(400, "The receipt file content does not match its type");

  const fileName = receipt.file_name.replace(/[^\w.\- ]+/g, "_").slice(0, 200) || "receipt";
  return { mime, data, fileName };
}

async function saveReceipt(
  tx: Prisma.TransactionClient,
  actor: FinanceActor,
  receipt: ReceiptUpload | null | undefined
) {
  if (!receipt) return null;
  const file = decodeReceipt(receipt);
  const saved = await tx.file_assets.create({
    data: {
      school_id: actor.schoolId,
      uploaded_by_user_id: actor.userId,
      file_name: file.fileName,
      mime_type: file.mime,
      file_size: file.data.length,
      file_data: file.data,
    },
    select: { id: true },
  });
  return saved.id;
}

async function deleteFile(tx: Prisma.TransactionClient, schoolId: string, fileId: string | null) {
  if (!fileId) return;
  await tx.$executeRaw`
    DELETE FROM school_erp.file_assets
    WHERE school_id = ${schoolId}::uuid AND id = ${fileId}::uuid
  `;
}

// A receipt can be opened only if it belongs to a transport record of this school
export async function getTransportFile(actor: FinanceActor, fileId: string) {
  requireTransportAccess(actor);
  const rows = await prisma.$queryRaw<{ file_name: string; mime_type: string; file_data: Uint8Array }[]>`
    SELECT f.file_name, f.mime_type, f.file_data
    FROM school_erp.file_assets f
    WHERE f.school_id = ${actor.schoolId}::uuid
      AND f.id = ${fileId}::uuid
      AND (
        EXISTS (
          SELECT 1 FROM school_erp.transport_daily_logs l
          WHERE l.school_id = f.school_id AND l.fuel_receipt_file_id = f.id
        )
        OR EXISTS (
          SELECT 1 FROM school_erp.transport_expenses e
          WHERE e.school_id = f.school_id AND e.receipt_file_id = f.id
        )
      )
  `;
  const file = rows[0];
  if (!file) throw new StudentError(404, "Receipt not found");
  return { fileName: file.file_name, mimeType: file.mime_type, data: Buffer.from(file.file_data) };
}

// ==========================================
// BUSES
// ==========================================

interface VehicleRow {
  id: string;
  bus_no: number;
  name: string;
  model: string | null;
  registration_no: string;
  fuel_type: string;
  seating_capacity: number | null;
  driver_staff_id: string | null;
  driver_staff_code: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  status: string;
  last_closing_km: string | null;
  last_log_date: Date | null;
  route_names: string[];
  student_count: number;
}

const vehicleSelect = Prisma.sql`
  SELECT
    v.id, v.bus_no, v.name, v.model, v.registration_no, v.fuel_type,
    v.seating_capacity, v.status,
    -- The driver assigned from Admin > Staff; older buses may only have the typed name
    v.driver_staff_id,
    ds.staff_code AS driver_staff_code,
    CASE WHEN ds.id IS NOT NULL THEN TRIM(CONCAT_WS(' ', ds.first_name, ds.last_name)) ELSE v.driver_name END AS driver_name,
    CASE WHEN ds.id IS NOT NULL THEN ds.phone ELSE v.driver_phone END AS driver_phone,
    last_log.closing_km::text AS last_closing_km,
    last_log.log_date AS last_log_date,
    ARRAY(
      SELECT r.name FROM school_erp.transport_routes r
      WHERE r.school_id = v.school_id AND r.vehicle_id = v.id AND r.status = 'active'
      ORDER BY r.name
    ) AS route_names,
    (
      SELECT COUNT(*)::integer
      FROM school_erp.transport_student_assignments a
      JOIN school_erp.transport_routes r ON r.school_id = a.school_id AND r.id = a.route_id
      JOIN school_erp.students s ON s.school_id = a.school_id AND s.id = a.student_id
      WHERE a.school_id = v.school_id AND r.vehicle_id = v.id AND s.status = 'active'
    ) AS student_count
  FROM school_erp.transport_vehicles v
  LEFT JOIN school_erp.staff ds ON ds.school_id = v.school_id AND ds.id = v.driver_staff_id
  LEFT JOIN LATERAL (
    SELECT l.closing_km, l.log_date
    FROM school_erp.transport_daily_logs l
    WHERE l.school_id = v.school_id AND l.vehicle_id = v.id
    ORDER BY l.log_date DESC
    LIMIT 1
  ) last_log ON true
`;

function formatVehicle(row: VehicleRow) {
  return {
    ...row,
    last_log_date: row.last_log_date ? row.last_log_date.toISOString().slice(0, 10) : null,
  };
}

export async function listVehicles(actor: FinanceActor) {
  requireTransportAccess(actor);
  const rows = await prisma.$queryRaw<VehicleRow[]>`
    ${vehicleSelect}
    WHERE v.school_id = ${actor.schoolId}::uuid
    ORDER BY v.bus_no
  `;
  return rows.map(formatVehicle);
}

async function readVehicle(tx: Prisma.TransactionClient, schoolId: string, vehicleId: string) {
  const rows = await tx.$queryRaw<VehicleRow[]>`
    ${vehicleSelect}
    WHERE v.school_id = ${schoolId}::uuid AND v.id = ${vehicleId}::uuid
  `;
  if (!rows[0]) throw new StudentError(404, "Bus not found");
  return formatVehicle(rows[0]);
}

async function checkVehicleUnique(
  tx: Prisma.TransactionClient,
  schoolId: string,
  data: { bus_no?: number; registration_no?: string },
  exceptId: string | null
) {
  if (data.bus_no !== undefined) {
    const taken = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM school_erp.transport_vehicles
      WHERE school_id = ${schoolId}::uuid AND bus_no = ${data.bus_no}
        AND (${exceptId}::uuid IS NULL OR id <> ${exceptId}::uuid)
    `;
    if (taken[0]) throw new StudentError(409, `Bus number ${data.bus_no} already exists`);
  }
  if (data.registration_no !== undefined) {
    const taken = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM school_erp.transport_vehicles
      WHERE school_id = ${schoolId}::uuid AND registration_no = ${data.registration_no}
        AND (${exceptId}::uuid IS NULL OR id <> ${exceptId}::uuid)
    `;
    if (taken[0]) throw new StudentError(409, `Registration number ${data.registration_no} is already used by another bus`);
  }
}

export async function createVehicle(actor: FinanceActor, data: VehicleInput) {
  requireTransportAccess(actor);
  return prisma.$transaction(async (tx) => {
    await checkVehicleUnique(tx, actor.schoolId, data, null);
    const rows = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO school_erp.transport_vehicles (
        school_id, bus_no, name, model, registration_no, fuel_type,
        seating_capacity, driver_name, driver_phone, status, created_by_user_id
      ) VALUES (
        ${actor.schoolId}::uuid, ${data.bus_no}, ${data.name}, ${data.model ?? null},
        ${data.registration_no}, ${data.fuel_type}, ${data.seating_capacity ?? null},
        ${data.driver_name ?? null}, ${data.driver_phone ?? null}, ${data.status},
        ${actor.userId}::uuid
      )
      RETURNING id
    `;
    const id = rows[0]!.id;
    await createAuditLog(tx, actor, {
      action: "CREATE",
      module: MODULE,
      description: `Added bus ${data.bus_no} (${data.name}, ${data.registration_no})`,
      entity_type: "transport_vehicle",
      entity_id: id,
      new_values: data,
    });
    return readVehicle(tx, actor.schoolId, id);
  }, { isolationLevel: "Serializable" });
}

export async function updateVehicle(actor: FinanceActor, vehicleId: string, data: UpdateVehicleInput) {
  requireTransportAccess(actor);
  return prisma.$transaction(async (tx) => {
    const before = await readVehicle(tx, actor.schoolId, vehicleId);
    await checkVehicleUnique(tx, actor.schoolId, data, vehicleId);

    // Only the fields sent are changed
    const sets: Prisma.Sql[] = [];
    const set = <T>(column: string, value: T | undefined, cast = "") => {
      if (value !== undefined) sets.push(Prisma.sql`${Prisma.raw(column)} = ${value}${Prisma.raw(cast)}`);
    };
    set("bus_no", data.bus_no);
    set("name", data.name);
    set("model", data.model);
    set("registration_no", data.registration_no);
    set("fuel_type", data.fuel_type);
    set("seating_capacity", data.seating_capacity);
    set("driver_name", data.driver_name);
    set("driver_phone", data.driver_phone);
    set("status", data.status);
    if (!sets.length) return before;

    await tx.$executeRaw`
      UPDATE school_erp.transport_vehicles
      SET ${Prisma.join(sets, ", ")}, updated_at = CURRENT_TIMESTAMP
      WHERE school_id = ${actor.schoolId}::uuid AND id = ${vehicleId}::uuid
    `;
    await createAuditLog(tx, actor, {
      action: "UPDATE",
      module: MODULE,
      description: `Updated bus ${data.bus_no ?? before.bus_no} (${data.name ?? before.name})`,
      entity_type: "transport_vehicle",
      entity_id: vehicleId,
      old_values: before,
      new_values: data,
    });
    return readVehicle(tx, actor.schoolId, vehicleId);
  }, { isolationLevel: "Serializable" });
}

// ==========================================
// DRIVERS (from Admin > Staff) + ASSIGNING A BUS'S DRIVER AND ROUTES
// ==========================================

// Active staff who can drive: role (designation) containing "driver",
// or every active staff member with all = true. Shows which bus each now drives.
export async function listDrivers(actor: FinanceActor, all: boolean) {
  requireTransportAccess(actor);
  return prisma.$queryRaw<{
    id: string; staff_code: string; name: string; phone: string | null; designation: string | null;
    vehicle_id: string | null; bus_no: number | null;
  }[]>`
    SELECT
      s.id, s.staff_code,
      TRIM(CONCAT_WS(' ', s.first_name, s.last_name)) AS name,
      s.phone, s.designation,
      v.id AS vehicle_id, v.bus_no
    FROM school_erp.staff s
    LEFT JOIN school_erp.transport_vehicles v ON v.school_id = s.school_id AND v.driver_staff_id = s.id
    WHERE s.school_id = ${actor.schoolId}::uuid
      AND s.status = 'active'
      AND (${all} OR s.designation ILIKE '%driver%')
    ORDER BY s.first_name, s.last_name
  `;
}

// Sets the bus's driver and exactly which routes it runs.
// A driver drives one bus: choosing someone who drives another bus moves them here.
// A route runs on one bus: choosing a route of another bus moves it here.
export async function assignVehicle(actor: FinanceActor, vehicleId: string, data: VehicleAssignmentInput) {
  requireAdmin(actor, "Only the admin can assign drivers and routes to buses");
  return prisma.$transaction(async (tx) => {
    const before = await readVehicle(tx, actor.schoolId, vehicleId);
    const moved: string[] = [];

    if (data.driver_staff_id && data.driver_staff_id !== before.driver_staff_id) {
      if (before.status !== "active") throw new StudentError(400, `Bus ${before.bus_no} is inactive`);
      const staff = await tx.$queryRaw<{ name: string; status: string }[]>`
        SELECT TRIM(CONCAT_WS(' ', first_name, last_name)) AS name, status
        FROM school_erp.staff
        WHERE school_id = ${actor.schoolId}::uuid AND id = ${data.driver_staff_id}::uuid
      `;
      if (!staff[0]) throw new StudentError(404, "Driver not found in staff");
      if (staff[0].status !== "active") throw new StudentError(400, `${staff[0].name} is not active staff`);

      const other = await tx.$queryRaw<{ bus_no: number }[]>`
        UPDATE school_erp.transport_vehicles
        SET driver_staff_id = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE school_id = ${actor.schoolId}::uuid AND driver_staff_id = ${data.driver_staff_id}::uuid
          AND id <> ${vehicleId}::uuid
        RETURNING bus_no
      `;
      if (other[0]) moved.push(`${staff[0].name} moved from bus ${other[0].bus_no}`);
    }
    if (data.driver_staff_id !== before.driver_staff_id) {
      await tx.$executeRaw`
        UPDATE school_erp.transport_vehicles
        SET driver_staff_id = ${data.driver_staff_id}::uuid, updated_at = CURRENT_TIMESTAMP
        WHERE school_id = ${actor.schoolId}::uuid AND id = ${vehicleId}::uuid
      `;
    }

    const routes = data.route_ids.length
      ? await tx.$queryRaw<{ id: string; name: string; status: string; vehicle_id: string | null; bus_no: number | null }[]>`
          SELECT r.id, r.name, r.status, r.vehicle_id, v.bus_no
          FROM school_erp.transport_routes r
          LEFT JOIN school_erp.transport_vehicles v ON v.school_id = r.school_id AND v.id = r.vehicle_id
          WHERE r.school_id = ${actor.schoolId}::uuid AND r.id = ANY(${data.route_ids}::uuid[])
        `
      : [];
    if (routes.length !== data.route_ids.length) throw new StudentError(404, "Route not found");
    for (const route of routes) {
      if (route.vehicle_id === vehicleId) continue;
      if (route.status !== "active") throw new StudentError(400, `Route ${route.name} is inactive`);
      if (before.status !== "active") throw new StudentError(400, `Bus ${before.bus_no} is inactive`);
      if (route.bus_no != null) moved.push(`${route.name} moved from bus ${route.bus_no}`);
    }

    // Routes no longer on this bus are left without a bus; the chosen ones run on it
    await tx.$executeRaw`
      UPDATE school_erp.transport_routes
      SET vehicle_id = NULL, updated_at = CURRENT_TIMESTAMP
      WHERE school_id = ${actor.schoolId}::uuid AND vehicle_id = ${vehicleId}::uuid
        AND NOT (id = ANY(${data.route_ids}::uuid[]))
    `;
    if (data.route_ids.length) {
      await tx.$executeRaw`
        UPDATE school_erp.transport_routes
        SET vehicle_id = ${vehicleId}::uuid, updated_at = CURRENT_TIMESTAMP
        WHERE school_id = ${actor.schoolId}::uuid AND id = ANY(${data.route_ids}::uuid[])
          AND vehicle_id IS DISTINCT FROM ${vehicleId}::uuid
      `;
    }

    const after = await readVehicle(tx, actor.schoolId, vehicleId);
    await createAuditLog(tx, actor, {
      action: "UPDATE",
      module: MODULE,
      description: `Assigned driver ${after.driver_name ?? "none"} and routes ${after.route_names.join(", ") || "none"} to bus ${after.bus_no}`,
      entity_type: "transport_vehicle",
      entity_id: vehicleId,
      old_values: { driver_staff_id: before.driver_staff_id, route_names: before.route_names },
      new_values: data,
    });
    return { bus: after, moved };
  }, { isolationLevel: "Serializable" });
}

async function requireActiveVehicle(tx: Prisma.TransactionClient, schoolId: string, vehicleId: string) {
  const rows = await tx.$queryRaw<{ bus_no: number; name: string; status: string }[]>`
    SELECT bus_no, name, status FROM school_erp.transport_vehicles
    WHERE school_id = ${schoolId}::uuid AND id = ${vehicleId}::uuid
  `;
  const bus = rows[0];
  if (!bus) throw new StudentError(404, "Bus not found");
  if (bus.status !== "active") throw new StudentError(409, `Bus ${bus.bus_no} is inactive`);
  return bus;
}

// ==========================================
// DAILY RUNNING LOG
// ==========================================

const logSelect = Prisma.sql`
  SELECT
    l.id, l.vehicle_id, v.bus_no, v.name AS bus_name, v.fuel_type,
    to_char(l.log_date, 'YYYY-MM-DD') AS log_date,
    l.opening_km::text AS opening_km,
    l.closing_km::text AS closing_km,
    l.distance_km::text AS distance_km,
    l.fuel_litres::text AS fuel_litres,
    l.fuel_cost::text AS fuel_cost,
    l.fuel_receipt_file_id AS receipt_file_id,
    f.file_name AS receipt_file_name,
    l.notes,
    u.full_name AS recorded_by_name,
    l.created_at
  FROM school_erp.transport_daily_logs l
  JOIN school_erp.transport_vehicles v ON v.school_id = l.school_id AND v.id = l.vehicle_id
  LEFT JOIN school_erp.file_assets f ON f.school_id = l.school_id AND f.id = l.fuel_receipt_file_id
  LEFT JOIN school_erp.users u ON u.school_id = l.school_id AND u.id = l.recorded_by_user_id
`;

export async function listDailyLogs(actor: FinanceActor, filters: DailyLogQuery) {
  requireTransportAccess(actor);
  const conditions = [
    Prisma.sql`l.school_id = ${actor.schoolId}::uuid`,
    ...dateRange(Prisma.sql`l.log_date`, filters.from_date, filters.to_date),
  ];
  if (filters.vehicle_id) conditions.push(Prisma.sql`l.vehicle_id = ${filters.vehicle_id}::uuid`);
  const where = Prisma.join(conditions, " AND ");

  return prisma.$transaction(async (tx) => {
    const records = await tx.$queryRaw`
      ${logSelect}
      WHERE ${where}
      ORDER BY l.log_date DESC, v.bus_no
      LIMIT ${filters.limit} OFFSET ${(filters.page - 1) * filters.limit}
    `;
    const totals = await tx.$queryRaw<{ total: number; distance: string; litres: string; cost: string }[]>`
      SELECT
        COUNT(*)::integer AS total,
        COALESCE(SUM(l.distance_km), 0)::text AS distance,
        COALESCE(SUM(l.fuel_litres), 0)::text AS litres,
        COALESCE(SUM(l.fuel_cost), 0)::text AS cost
      FROM school_erp.transport_daily_logs l
      WHERE ${where}
    `;
    const t = totals[0]!;
    return {
      records,
      totals: { distance_km: t.distance, fuel_litres: t.litres, fuel_cost: t.cost },
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total: t.total,
        totalPages: Math.ceil(t.total / filters.limit),
      },
    };
  }, { isolationLevel: "RepeatableRead" });
}

export async function createDailyLog(actor: FinanceActor, data: DailyLogInput) {
  requireTransportAccess(actor);
  requireNotFuture(data.log_date, "Log date");

  return prisma.$transaction(async (tx) => {
    const bus = await requireActiveVehicle(tx, actor.schoolId, data.vehicle_id);

    const existing = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM school_erp.transport_daily_logs
      WHERE school_id = ${actor.schoolId}::uuid
        AND vehicle_id = ${data.vehicle_id}::uuid
        AND log_date = ${data.log_date}::date
    `;
    if (existing[0]) {
      throw new StudentError(409, `Bus ${bus.bus_no} already has a log for ${data.log_date}. Delete it first to enter it again.`);
    }

    // The odometer cannot go backwards from the previous day's reading
    const previous = await tx.$queryRaw<{ closing_km: string; log_date: string }[]>`
      SELECT closing_km::text, to_char(log_date, 'YYYY-MM-DD') AS log_date
      FROM school_erp.transport_daily_logs
      WHERE school_id = ${actor.schoolId}::uuid
        AND vehicle_id = ${data.vehicle_id}::uuid
        AND log_date < ${data.log_date}::date
      ORDER BY log_date DESC
      LIMIT 1
    `;
    if (previous[0] && data.opening_km < Number(previous[0].closing_km)) {
      throw new StudentError(
        400,
        `Opening km (${data.opening_km}) is less than the closing km on ${previous[0].log_date} (${previous[0].closing_km})`
      );
    }

    const fileId = await saveReceipt(tx, actor, data.receipt);
    const rows = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO school_erp.transport_daily_logs (
        school_id, vehicle_id, log_date, opening_km, closing_km,
        fuel_litres, fuel_cost, fuel_receipt_file_id, notes, recorded_by_user_id
      ) VALUES (
        ${actor.schoolId}::uuid, ${data.vehicle_id}::uuid, ${data.log_date}::date,
        ${data.opening_km}, ${data.closing_km},
        ${data.fuel_litres ?? null}, ${data.fuel_cost ?? null},
        ${fileId}::uuid, ${data.notes ?? null}, ${actor.userId}::uuid
      )
      RETURNING id
    `;
    const id = rows[0]!.id;
    const { receipt: _receipt, ...logged } = data;
    await createAuditLog(tx, actor, {
      action: "CREATE",
      module: MODULE,
      description: `Daily log for bus ${bus.bus_no} on ${data.log_date}: ${(data.closing_km - data.opening_km).toFixed(1)} km${data.fuel_cost != null ? `, fuel ₹${data.fuel_cost}` : ""}`,
      entity_type: "transport_daily_log",
      entity_id: id,
      new_values: { ...logged, receipt_attached: !!fileId },
    });
    const created = await tx.$queryRaw<unknown[]>`
      ${logSelect}
      WHERE l.school_id = ${actor.schoolId}::uuid AND l.id = ${id}::uuid
    `;
    return created[0];
  }, { isolationLevel: "Serializable" });
}

export async function deleteDailyLog(actor: FinanceActor, logId: string) {
  requireTransportAccess(actor);
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string; fuel_receipt_file_id: string | null; log_date: string; bus_no: number; fuel_cost: string | null }[]>`
      DELETE FROM school_erp.transport_daily_logs l
      USING school_erp.transport_vehicles v
      WHERE l.school_id = ${actor.schoolId}::uuid
        AND l.id = ${logId}::uuid
        AND v.school_id = l.school_id AND v.id = l.vehicle_id
      RETURNING l.id, l.fuel_receipt_file_id, to_char(l.log_date, 'YYYY-MM-DD') AS log_date, v.bus_no, l.fuel_cost::text AS fuel_cost
    `;
    const row = rows[0];
    if (!row) throw new StudentError(404, "Daily log not found");
    await deleteFile(tx, actor.schoolId, row.fuel_receipt_file_id);
    await createAuditLog(tx, actor, {
      action: "DELETE",
      module: MODULE,
      description: `Deleted the daily log of bus ${row.bus_no} on ${row.log_date}`,
      entity_type: "transport_daily_log",
      entity_id: row.id,
      old_values: row,
    });
    return { id: row.id };
  });
}

// ==========================================
// OTHER EXPENSES
// ==========================================

const expenseSelect = Prisma.sql`
  SELECT
    e.id, e.vehicle_id, v.bus_no, v.name AS bus_name,
    to_char(e.expense_date, 'YYYY-MM-DD') AS expense_date,
    e.category,
    e.amount::text AS amount,
    e.vendor, e.bill_no, e.description,
    e.odometer_km::text AS odometer_km,
    e.receipt_file_id,
    f.file_name AS receipt_file_name,
    u.full_name AS recorded_by_name,
    e.created_at
  FROM school_erp.transport_expenses e
  JOIN school_erp.transport_vehicles v ON v.school_id = e.school_id AND v.id = e.vehicle_id
  LEFT JOIN school_erp.file_assets f ON f.school_id = e.school_id AND f.id = e.receipt_file_id
  LEFT JOIN school_erp.users u ON u.school_id = e.school_id AND u.id = e.recorded_by_user_id
`;

export async function listTransportExpenses(actor: FinanceActor, filters: TransportExpenseQuery) {
  requireTransportAccess(actor);
  const conditions = [
    Prisma.sql`e.school_id = ${actor.schoolId}::uuid`,
    ...dateRange(Prisma.sql`e.expense_date`, filters.from_date, filters.to_date),
  ];
  if (filters.vehicle_id) conditions.push(Prisma.sql`e.vehicle_id = ${filters.vehicle_id}::uuid`);
  if (filters.category) conditions.push(Prisma.sql`e.category = ${filters.category}`);
  const where = Prisma.join(conditions, " AND ");

  return prisma.$transaction(async (tx) => {
    const records = await tx.$queryRaw`
      ${expenseSelect}
      WHERE ${where}
      ORDER BY e.expense_date DESC, e.created_at DESC
      LIMIT ${filters.limit} OFFSET ${(filters.page - 1) * filters.limit}
    `;
    const totals = await tx.$queryRaw<{ total: number; amount: string }[]>`
      SELECT COUNT(*)::integer AS total, COALESCE(SUM(e.amount), 0)::text AS amount
      FROM school_erp.transport_expenses e
      WHERE ${where}
    `;
    const t = totals[0]!;
    return {
      records,
      totals: { amount: t.amount },
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total: t.total,
        totalPages: Math.ceil(t.total / filters.limit),
      },
    };
  }, { isolationLevel: "RepeatableRead" });
}

export async function createTransportExpense(actor: FinanceActor, data: TransportExpenseInput) {
  requireTransportAccess(actor);
  requireNotFuture(data.expense_date, "Expense date");

  return prisma.$transaction(async (tx) => {
    const bus = await requireActiveVehicle(tx, actor.schoolId, data.vehicle_id);
    const fileId = await saveReceipt(tx, actor, data.receipt);
    const rows = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO school_erp.transport_expenses (
        school_id, vehicle_id, expense_date, category, amount, vendor,
        bill_no, description, odometer_km, receipt_file_id, recorded_by_user_id
      ) VALUES (
        ${actor.schoolId}::uuid, ${data.vehicle_id}::uuid, ${data.expense_date}::date,
        ${data.category}, ${data.amount}, ${data.vendor ?? null},
        ${data.bill_no ?? null}, ${data.description ?? null}, ${data.odometer_km ?? null},
        ${fileId}::uuid, ${actor.userId}::uuid
      )
      RETURNING id
    `;
    const id = rows[0]!.id;
    const { receipt: _receipt, ...logged } = data;
    await createAuditLog(tx, actor, {
      action: "CREATE",
      module: MODULE,
      description: `Bus ${bus.bus_no} expense: ${data.category.replace("_", " ")} ₹${data.amount} on ${data.expense_date}`,
      entity_type: "transport_expense",
      entity_id: id,
      new_values: { ...logged, receipt_attached: !!fileId },
    });
    const created = await tx.$queryRaw<unknown[]>`
      ${expenseSelect}
      WHERE e.school_id = ${actor.schoolId}::uuid AND e.id = ${id}::uuid
    `;
    return created[0];
  }, { isolationLevel: "Serializable" });
}

export async function deleteTransportExpense(actor: FinanceActor, expenseId: string) {
  requireTransportAccess(actor);
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string; receipt_file_id: string | null; expense_date: string; bus_no: number; category: string; amount: string }[]>`
      DELETE FROM school_erp.transport_expenses e
      USING school_erp.transport_vehicles v
      WHERE e.school_id = ${actor.schoolId}::uuid
        AND e.id = ${expenseId}::uuid
        AND v.school_id = e.school_id AND v.id = e.vehicle_id
      RETURNING e.id, e.receipt_file_id, to_char(e.expense_date, 'YYYY-MM-DD') AS expense_date,
        v.bus_no, e.category, e.amount::text AS amount
    `;
    const row = rows[0];
    if (!row) throw new StudentError(404, "Expense not found");
    await deleteFile(tx, actor.schoolId, row.receipt_file_id);
    await createAuditLog(tx, actor, {
      action: "DELETE",
      module: MODULE,
      description: `Deleted bus ${row.bus_no} expense: ${row.category.replace("_", " ")} ₹${row.amount} on ${row.expense_date}`,
      entity_type: "transport_expense",
      entity_id: row.id,
      old_values: row,
    });
    return { id: row.id };
  });
}

// ==========================================
// SUMMARY (per bus) + FINANCE REPORT TOTAL
// ==========================================

export async function getTransportSummary(actor: FinanceActor, filters: TransportSummaryQuery) {
  requireTransportAccess(actor);
  const { from_date: from, to_date: to } = filters;

  return prisma.$transaction(async (tx) => {
    const buses = await tx.$queryRaw<{
      id: string; bus_no: number; name: string; registration_no: string; fuel_type: string; status: string;
      days: number; distance_km: string; fuel_litres: string; fuel_cost: string; other_expenses: string;
    }[]>`
      SELECT
        v.id, v.bus_no, v.name, v.registration_no, v.fuel_type, v.status,
        COALESCE(l.days, 0)::integer AS days,
        COALESCE(l.distance, 0)::text AS distance_km,
        COALESCE(l.litres, 0)::text AS fuel_litres,
        COALESCE(l.cost, 0)::text AS fuel_cost,
        COALESCE(e.total, 0)::text AS other_expenses
      FROM school_erp.transport_vehicles v
      LEFT JOIN (
        SELECT vehicle_id, COUNT(*) AS days, SUM(distance_km) AS distance,
          SUM(fuel_litres) AS litres, SUM(fuel_cost) AS cost
        FROM school_erp.transport_daily_logs
        WHERE school_id = ${actor.schoolId}::uuid
          AND log_date BETWEEN ${from}::date AND ${to}::date
        GROUP BY vehicle_id
      ) l ON l.vehicle_id = v.id
      LEFT JOIN (
        SELECT vehicle_id, SUM(amount) AS total
        FROM school_erp.transport_expenses
        WHERE school_id = ${actor.schoolId}::uuid
          AND expense_date BETWEEN ${from}::date AND ${to}::date
        GROUP BY vehicle_id
      ) e ON e.vehicle_id = v.id
      WHERE v.school_id = ${actor.schoolId}::uuid
      ORDER BY v.bus_no
    `;

    const categories = await tx.$queryRaw<{ category: string; amount: string; count: number }[]>`
      SELECT category, SUM(amount)::text AS amount, COUNT(*)::integer AS count
      FROM school_erp.transport_expenses
      WHERE school_id = ${actor.schoolId}::uuid
        AND expense_date BETWEEN ${from}::date AND ${to}::date
      GROUP BY category
      ORDER BY SUM(amount) DESC
    `;

    const zero = new Prisma.Decimal(0);
    const sum = (key: "distance_km" | "fuel_litres" | "fuel_cost" | "other_expenses") =>
      buses.reduce((total, bus) => total.plus(bus[key]), zero);
    const fuelCost = sum("fuel_cost");
    const other = sum("other_expenses");
    const distance = sum("distance_km");
    const total = fuelCost.plus(other);

    return {
      from_date: from,
      to_date: to,
      totals: {
        distance_km: distance.toFixed(1),
        fuel_litres: sum("fuel_litres").toFixed(2),
        fuel_cost: fuelCost.toFixed(2),
        other_expenses: other.toFixed(2),
        total_cost: total.toFixed(2),
        cost_per_km: distance.greaterThan(0) ? total.dividedBy(distance).toFixed(2) : null,
      },
      buses: buses.map((bus) => {
        const busTotal = new Prisma.Decimal(bus.fuel_cost).plus(bus.other_expenses);
        const km = new Prisma.Decimal(bus.distance_km);
        const litres = new Prisma.Decimal(bus.fuel_litres);
        return {
          ...bus,
          total_cost: busTotal.toFixed(2),
          cost_per_km: km.greaterThan(0) ? busTotal.dividedBy(km).toFixed(2) : null,
          km_per_litre: litres.greaterThan(0) ? km.dividedBy(litres).toFixed(2) : null,
        };
      }),
      categories,
    };
  }, { isolationLevel: "RepeatableRead" });
}

// ==========================================
// ONE BUS: COSTS PER DAY AND PER MONTH
// ==========================================
// Fuel comes from the daily logs, everything else from transport_expenses.
// A day appears when the bus ran or had an expense.

export async function getBusExpenseReport(actor: FinanceActor, filters: BusReportQuery) {
  requireTransportAccess(actor);
  const { from_date: from, to_date: to } = filters;

  return prisma.$transaction(async (tx) => {
    const found = filters.vehicle_id
      ? await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM school_erp.transport_vehicles
          WHERE school_id = ${actor.schoolId}::uuid AND id = ${filters.vehicle_id}::uuid`
      : await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM school_erp.transport_vehicles
          WHERE school_id = ${actor.schoolId}::uuid AND bus_no = ${filters.bus_no}`;
    if (!found[0]) {
      throw new StudentError(404, filters.vehicle_id ? "Bus not found" : `No bus with number ${filters.bus_no}`);
    }
    const bus = await readVehicle(tx, actor.schoolId, found[0].id);

    const days = await tx.$queryRaw<{
      date: string; ran: boolean; distance_km: string; fuel_litres: string; fuel_cost: string;
      other_expenses: string; expense_entries: number; categories: string[];
    }[]>`
      WITH l AS (
        SELECT log_date AS d, SUM(distance_km) AS distance, SUM(fuel_litres) AS litres, SUM(fuel_cost) AS fuel
        FROM school_erp.transport_daily_logs
        WHERE school_id = ${actor.schoolId}::uuid AND vehicle_id = ${bus.id}::uuid
          AND log_date BETWEEN ${from}::date AND ${to}::date
        GROUP BY log_date
      ), e AS (
        SELECT expense_date AS d, SUM(amount) AS total, COUNT(*) AS entries,
          ARRAY_AGG(DISTINCT category::text) AS categories
        FROM school_erp.transport_expenses
        WHERE school_id = ${actor.schoolId}::uuid AND vehicle_id = ${bus.id}::uuid
          AND expense_date BETWEEN ${from}::date AND ${to}::date
        GROUP BY expense_date
      )
      SELECT
        to_char(COALESCE(l.d, e.d), 'YYYY-MM-DD') AS date,
        (l.d IS NOT NULL) AS ran,
        COALESCE(l.distance, 0)::text AS distance_km,
        COALESCE(l.litres, 0)::text AS fuel_litres,
        COALESCE(l.fuel, 0)::text AS fuel_cost,
        COALESCE(e.total, 0)::text AS other_expenses,
        COALESCE(e.entries, 0)::integer AS expense_entries,
        COALESCE(e.categories, ARRAY[]::text[]) AS categories
      FROM l FULL OUTER JOIN e ON e.d = l.d
      ORDER BY date DESC
    `;

    const categories = await tx.$queryRaw<{ category: string; amount: string; count: number }[]>`
      SELECT category, SUM(amount)::text AS amount, COUNT(*)::integer AS count
      FROM school_erp.transport_expenses
      WHERE school_id = ${actor.schoolId}::uuid AND vehicle_id = ${bus.id}::uuid
        AND expense_date BETWEEN ${from}::date AND ${to}::date
      GROUP BY category
      ORDER BY SUM(amount) DESC
    `;

    type Day = (typeof days)[number];
    type Totals = {
      days: number; entries: number;
      distance: Prisma.Decimal; litres: Prisma.Decimal; fuel: Prisma.Decimal; other: Prisma.Decimal;
    };
    const zero = new Prisma.Decimal(0);
    const blank = (): Totals => ({ days: 0, entries: 0, distance: zero, litres: zero, fuel: zero, other: zero });
    const add = (t: Totals, day: Day) => {
      t.days += day.ran ? 1 : 0;
      t.entries += day.expense_entries;
      t.distance = t.distance.plus(day.distance_km);
      t.litres = t.litres.plus(day.fuel_litres);
      t.fuel = t.fuel.plus(day.fuel_cost);
      t.other = t.other.plus(day.other_expenses);
    };
    const shape = (t: Totals) => {
      const total = t.fuel.plus(t.other);
      return {
        days_run: t.days,
        expense_entries: t.entries,
        distance_km: t.distance.toFixed(1),
        fuel_litres: t.litres.toFixed(2),
        fuel_cost: t.fuel.toFixed(2),
        other_expenses: t.other.toFixed(2),
        total_cost: total.toFixed(2),
        cost_per_km: t.distance.greaterThan(0) ? total.dividedBy(t.distance).toFixed(2) : null,
        km_per_litre: t.litres.greaterThan(0) ? t.distance.dividedBy(t.litres).toFixed(2) : null,
      };
    };

    const all = blank();
    const months = new Map<string, Totals>();
    for (const day of days) {
      add(all, day);
      const key = day.date.slice(0, 7);
      const month = months.get(key) ?? blank();
      add(month, day);
      months.set(key, month);
    }

    return {
      bus,
      from_date: from,
      to_date: to,
      totals: shape(all),
      // Newest first, like the days
      months: [...months.entries()].map(([month, t]) => ({ month, ...shape(t) })),
      days: days.map((day) => ({
        ...day,
        total_cost: new Prisma.Decimal(day.fuel_cost).plus(day.other_expenses).toFixed(2),
      })),
      categories,
    };
  }, { isolationLevel: "RepeatableRead" });
}

// Transport outflow for the finance report: fuel from the daily logs + all bus expenses
export async function transportOutflow(
  tx: Prisma.TransactionClient,
  schoolId: string,
  from: string,
  to: string | Prisma.Sql
) {
  const rows = await tx.$queryRaw<{ total: string }[]>`
    SELECT (
      COALESCE((
        SELECT SUM(fuel_cost) FROM school_erp.transport_daily_logs
        WHERE school_id = ${schoolId}::uuid AND log_date BETWEEN ${from}::date AND ${to}::date
      ), 0)
      + COALESCE((
        SELECT SUM(amount) FROM school_erp.transport_expenses
        WHERE school_id = ${schoolId}::uuid AND expense_date BETWEEN ${from}::date AND ${to}::date
      ), 0)
    )::text AS total
  `;
  return rows[0]?.total ?? "0";
}

// ==========================================
// ROUTES (admin edits, accountant views)
// ==========================================

const routeSelect = Prisma.sql`
  SELECT
    r.id, r.name, r.vehicle_id, v.bus_no, v.name AS bus_name, v.seating_capacity,
    CASE WHEN ds.id IS NOT NULL THEN TRIM(CONCAT_WS(' ', ds.first_name, ds.last_name)) ELSE v.driver_name END AS driver_name,
    CASE WHEN ds.id IS NOT NULL THEN ds.phone ELSE v.driver_phone END AS driver_phone,
    r.start_point, r.end_point,
    r.distance_km::text AS distance_km,
    r.travel_minutes,
    r.stops,
    to_char(r.pickup_time, 'HH24:MI') AS pickup_time,
    to_char(r.drop_time, 'HH24:MI') AS drop_time,
    r.status,
    (
      SELECT COUNT(*)::integer
      FROM school_erp.transport_student_assignments a
      JOIN school_erp.students s ON s.school_id = a.school_id AND s.id = a.student_id
      WHERE a.school_id = r.school_id AND a.route_id = r.id AND s.status = 'active'
    ) AS student_count
  FROM school_erp.transport_routes r
  LEFT JOIN school_erp.transport_vehicles v ON v.school_id = r.school_id AND v.id = r.vehicle_id
  LEFT JOIN school_erp.staff ds ON ds.school_id = v.school_id AND ds.id = v.driver_staff_id
`;

export async function listRoutes(actor: FinanceActor) {
  requireTransportAccess(actor);
  return prisma.$queryRaw`
    ${routeSelect}
    WHERE r.school_id = ${actor.schoolId}::uuid
    ORDER BY r.status, r.name
  `;
}

async function readRoute(tx: Prisma.TransactionClient, schoolId: string, routeId: string) {
  const rows = await tx.$queryRaw<{ id: string; name: string; status: string }[]>`
    ${routeSelect}
    WHERE r.school_id = ${schoolId}::uuid AND r.id = ${routeId}::uuid
  `;
  if (!rows[0]) throw new StudentError(404, "Route not found");
  return rows[0];
}

async function checkRoute(
  tx: Prisma.TransactionClient,
  schoolId: string,
  data: { name?: string; vehicle_id?: string | null },
  exceptId: string | null
) {
  if (data.name !== undefined) {
    const taken = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM school_erp.transport_routes
      WHERE school_id = ${schoolId}::uuid AND lower(name) = lower(${data.name})
        AND (${exceptId}::uuid IS NULL OR id <> ${exceptId}::uuid)
    `;
    if (taken[0]) throw new StudentError(409, `A route named "${data.name}" already exists`);
  }
  if (data.vehicle_id) await requireActiveVehicle(tx, schoolId, data.vehicle_id);
}

export async function createRoute(actor: FinanceActor, data: RouteInput) {
  requireAdmin(actor);
  return prisma.$transaction(async (tx) => {
    await checkRoute(tx, actor.schoolId, data, null);
    const rows = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO school_erp.transport_routes (
        school_id, name, vehicle_id, start_point, end_point, distance_km, travel_minutes,
        stops, pickup_time, drop_time, status
      )
      VALUES (
        ${actor.schoolId}::uuid, ${data.name}, ${data.vehicle_id ?? null}::uuid,
        ${data.start_point ?? null}, ${data.end_point ?? null},
        ${data.distance_km ?? null}::numeric, ${data.travel_minutes ?? null}::integer,
        ${data.stops ?? null},
        ${data.pickup_time ?? null}::time, ${data.drop_time ?? null}::time, ${data.status}
      )
      RETURNING id
    `;
    const id = rows[0]!.id;
    await createAuditLog(tx, actor, {
      action: "CREATE",
      module: MODULE,
      description: `Added route ${data.name}`,
      entity_type: "transport_route",
      entity_id: id,
      new_values: data,
    });
    return readRoute(tx, actor.schoolId, id);
  }, { isolationLevel: "Serializable" });
}

export async function updateRoute(actor: FinanceActor, routeId: string, data: UpdateRouteInput) {
  requireAdmin(actor);
  return prisma.$transaction(async (tx) => {
    const before = await readRoute(tx, actor.schoolId, routeId);
    await checkRoute(tx, actor.schoolId, data, routeId);

    const sets: Prisma.Sql[] = [];
    if (data.name !== undefined) sets.push(Prisma.sql`name = ${data.name}`);
    if (data.vehicle_id !== undefined) sets.push(Prisma.sql`vehicle_id = ${data.vehicle_id}::uuid`);
    if (data.start_point !== undefined) sets.push(Prisma.sql`start_point = ${data.start_point}`);
    if (data.end_point !== undefined) sets.push(Prisma.sql`end_point = ${data.end_point}`);
    if (data.distance_km !== undefined) sets.push(Prisma.sql`distance_km = ${data.distance_km}::numeric`);
    if (data.travel_minutes !== undefined) sets.push(Prisma.sql`travel_minutes = ${data.travel_minutes}::integer`);
    if (data.stops !== undefined) sets.push(Prisma.sql`stops = ${data.stops}`);
    if (data.pickup_time !== undefined) sets.push(Prisma.sql`pickup_time = ${data.pickup_time}::time`);
    if (data.drop_time !== undefined) sets.push(Prisma.sql`drop_time = ${data.drop_time}::time`);
    if (data.status !== undefined) sets.push(Prisma.sql`status = ${data.status}`);
    if (!sets.length) return before;

    await tx.$executeRaw`
      UPDATE school_erp.transport_routes
      SET ${Prisma.join(sets, ", ")}, updated_at = CURRENT_TIMESTAMP
      WHERE school_id = ${actor.schoolId}::uuid AND id = ${routeId}::uuid
    `;
    await createAuditLog(tx, actor, {
      action: "UPDATE",
      module: MODULE,
      description: `Updated route ${data.name ?? before.name}`,
      entity_type: "transport_route",
      entity_id: routeId,
      old_values: before as Record<string, unknown>,
      new_values: data,
    });
    return readRoute(tx, actor.schoolId, routeId);
  }, { isolationLevel: "Serializable" });
}

// ==========================================
// STUDENT ASSIGNMENTS (admin edits, accountant views)
// ==========================================

// The student's class / section in the current academic year
const currentClass = Prisma.sql`
  LEFT JOIN LATERAL (
    SELECT c.name AS class_name, sec.name AS section_name
    FROM school_erp.student_enrollments en
    JOIN school_erp.academic_years y ON y.school_id = en.school_id AND y.id = en.academic_year_id
    JOIN school_erp.classes c ON c.school_id = en.school_id AND c.id = en.class_id
    LEFT JOIN school_erp.sections sec ON sec.school_id = en.school_id AND sec.id = en.section_id
    WHERE en.school_id = s.school_id AND en.student_id = s.id
      AND en.status = 'active' AND y.is_current = true
    LIMIT 1
  ) cls ON true
`;

export async function listAssignments(actor: FinanceActor, filters: AssignmentQuery) {
  requireTransportAccess(actor);
  const conditions = [
    Prisma.sql`a.school_id = ${actor.schoolId}::uuid`,
    Prisma.sql`s.status = 'active'`,
  ];
  if (filters.route_id) conditions.push(Prisma.sql`a.route_id = ${filters.route_id}::uuid`);
  if (filters.vehicle_id) conditions.push(Prisma.sql`r.vehicle_id = ${filters.vehicle_id}::uuid`);
  if (filters.search) {
    const like = `%${filters.search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    conditions.push(Prisma.sql`(
      s.admission_no ILIKE ${like}
      OR (s.first_name || ' ' || COALESCE(s.last_name, '')) ILIKE ${like}
    )`);
  }
  const where = Prisma.join(conditions, " AND ");
  const from = Prisma.sql`
    FROM school_erp.transport_student_assignments a
    JOIN school_erp.students s ON s.school_id = a.school_id AND s.id = a.student_id
    JOIN school_erp.transport_routes r ON r.school_id = a.school_id AND r.id = a.route_id
    LEFT JOIN school_erp.transport_vehicles v ON v.school_id = r.school_id AND v.id = r.vehicle_id
  `;

  return prisma.$transaction(async (tx) => {
    const records = await tx.$queryRaw`
      SELECT
        a.id, a.student_id, s.admission_no,
        trim(s.first_name || ' ' || COALESCE(s.last_name, '')) AS student_name,
        cls.class_name, cls.section_name,
        a.route_id, r.name AS route_name, v.id AS vehicle_id, v.bus_no, v.name AS bus_name,
        a.stop_name, a.assigned_at
      ${from}
      ${currentClass}
      WHERE ${where}
      ORDER BY v.bus_no NULLS LAST, r.name, s.first_name
      LIMIT ${filters.limit} OFFSET ${(filters.page - 1) * filters.limit}
    `;
    const counts = await tx.$queryRaw<{ total: number }[]>`
      SELECT COUNT(*)::integer AS total ${from} WHERE ${where}
    `;
    const total = counts[0]?.total ?? 0;
    return {
      records,
      pagination: { page: filters.page, limit: filters.limit, total, totalPages: Math.ceil(total / filters.limit) },
    };
  }, { isolationLevel: "RepeatableRead" });
}

// Active students for the "assign to route" search box (admin)
export async function searchStudents(actor: FinanceActor, search: string) {
  requireAdmin(actor);
  const like = `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  return prisma.$queryRaw`
    SELECT
      s.id, s.admission_no,
      trim(s.first_name || ' ' || COALESCE(s.last_name, '')) AS student_name,
      cls.class_name, cls.section_name,
      r.name AS current_route_name
    FROM school_erp.students s
    ${currentClass}
    LEFT JOIN school_erp.transport_student_assignments a ON a.school_id = s.school_id AND a.student_id = s.id
    LEFT JOIN school_erp.transport_routes r ON r.school_id = a.school_id AND r.id = a.route_id
    WHERE s.school_id = ${actor.schoolId}::uuid
      AND s.status = 'active'
      AND (
        s.admission_no ILIKE ${like}
        OR (s.first_name || ' ' || COALESCE(s.last_name, '')) ILIKE ${like}
      )
    ORDER BY s.first_name, s.admission_no
    LIMIT 20
  `;
}

// Put a student on a route (or move them to another one)
export async function assignStudent(actor: FinanceActor, data: AssignmentInput) {
  requireAdmin(actor);
  return prisma.$transaction(async (tx) => {
    const students = await tx.$queryRaw<{ name: string; admission_no: string }[]>`
      SELECT trim(first_name || ' ' || COALESCE(last_name, '')) AS name, admission_no
      FROM school_erp.students
      WHERE school_id = ${actor.schoolId}::uuid AND id = ${data.student_id}::uuid AND status = 'active'
    `;
    const student = students[0];
    if (!student) throw new StudentError(404, "Active student not found");

    const route = await readRoute(tx, actor.schoolId, data.route_id);
    if (route.status !== "active") throw new StudentError(409, `Route ${route.name} is inactive`);

    await tx.$executeRaw`
      INSERT INTO school_erp.transport_student_assignments (
        school_id, student_id, route_id, stop_name, assigned_by_user_id
      ) VALUES (
        ${actor.schoolId}::uuid, ${data.student_id}::uuid, ${data.route_id}::uuid,
        ${data.stop_name ?? null}, ${actor.userId}::uuid
      )
      ON CONFLICT (school_id, student_id) DO UPDATE SET
        route_id = EXCLUDED.route_id,
        stop_name = EXCLUDED.stop_name,
        assigned_by_user_id = EXCLUDED.assigned_by_user_id,
        assigned_at = CURRENT_TIMESTAMP
    `;
    await createAuditLog(tx, actor, {
      action: "UPDATE",
      module: MODULE,
      description: `Assigned ${student.name} (${student.admission_no}) to route ${route.name}`,
      entity_type: "transport_student_assignment",
      entity_id: data.student_id,
      new_values: data,
    });
    return { student_id: data.student_id, route_id: data.route_id };
  }, { isolationLevel: "Serializable" });
}

export async function unassignStudent(actor: FinanceActor, studentId: string) {
  requireAdmin(actor);
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ route_id: string }[]>`
      DELETE FROM school_erp.transport_student_assignments
      WHERE school_id = ${actor.schoolId}::uuid AND student_id = ${studentId}::uuid
      RETURNING route_id
    `;
    if (!rows[0]) throw new StudentError(404, "This student is not on any route");
    await createAuditLog(tx, actor, {
      action: "DELETE",
      module: MODULE,
      description: "Removed a student from transport",
      entity_type: "transport_student_assignment",
      entity_id: studentId,
      old_values: rows[0],
    });
    return { student_id: studentId };
  });
}
