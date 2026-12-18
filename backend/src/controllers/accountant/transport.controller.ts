// Transport: buses, daily logs, expenses, routes, student assignments (transport.service.ts)
import type { Request, Response } from "express";

import { sendSuccess, handleAcademicError } from "../../utils/academic-response";
import { getInvoiceActor } from "./student-fee-bill.controller";

import {
  assignmentQuerySchema,
  assignmentSchema,
  busReportQuerySchema,
  dailyLogQuerySchema,
  driverQuerySchema,
  dailyLogSchema,
  routeSchema,
  studentSearchSchema,
  transportExpenseQuerySchema,
  transportExpenseSchema,
  transportIdSchema,
  transportSummaryQuerySchema,
  updateRouteSchema,
  updateVehicleSchema,
  vehicleAssignmentSchema,
  vehicleSchema,
} from "../../validations/accountant/transport.validation";

import * as service from "../../services/transport.service";

// Wraps a handler: success response or the shared error format
function handle(
  status: number,
  message: string,
  run: (req: Request) => Promise<unknown>
) {
  return async (req: Request, res: Response) => {
    try {
      return sendSuccess(res, status, message, await run(req));
    } catch (error) {
      return handleAcademicError(res, error);
    }
  };
}

const id = (req: Request) => transportIdSchema.parse(req.params.id);

// ---------- Summary ----------
export const getSummaryController = handle(200, "Transport summary retrieved", (req) =>
  service.getTransportSummary(getInvoiceActor(req), transportSummaryQuerySchema.parse(req.query)));

export const getBusReportController = handle(200, "Bus expense report retrieved", (req) =>
  service.getBusExpenseReport(getInvoiceActor(req), busReportQuerySchema.parse(req.query)));

// ---------- Buses ----------
export const listVehiclesController = handle(200, "Buses retrieved", (req) =>
  service.listVehicles(getInvoiceActor(req)));

export const createVehicleController = handle(201, "Bus added", (req) =>
  service.createVehicle(getInvoiceActor(req), vehicleSchema.parse(req.body)));

export const updateVehicleController = handle(200, "Bus updated", (req) =>
  service.updateVehicle(getInvoiceActor(req), id(req), updateVehicleSchema.parse(req.body)));

// ---------- Drivers (staff) + assigning a bus's driver and routes ----------
export const listDriversController = handle(200, "Drivers retrieved", (req) =>
  service.listDrivers(getInvoiceActor(req), driverQuerySchema.parse(req.query).all === "1"));

export const assignVehicleController = handle(200, "Driver and routes assigned", (req) =>
  service.assignVehicle(getInvoiceActor(req), id(req), vehicleAssignmentSchema.parse(req.body)));

// ---------- Daily logs ----------
export const listDailyLogsController = handle(200, "Daily logs retrieved", (req) =>
  service.listDailyLogs(getInvoiceActor(req), dailyLogQuerySchema.parse(req.query)));

export const createDailyLogController = handle(201, "Daily log saved", (req) =>
  service.createDailyLog(getInvoiceActor(req), dailyLogSchema.parse(req.body)));

export const deleteDailyLogController = handle(200, "Daily log deleted", (req) =>
  service.deleteDailyLog(getInvoiceActor(req), id(req)));

// ---------- Expenses ----------
export const listExpensesController = handle(200, "Transport expenses retrieved", (req) =>
  service.listTransportExpenses(getInvoiceActor(req), transportExpenseQuerySchema.parse(req.query)));

export const createExpenseController = handle(201, "Transport expense saved", (req) =>
  service.createTransportExpense(getInvoiceActor(req), transportExpenseSchema.parse(req.body)));

export const deleteExpenseController = handle(200, "Transport expense deleted", (req) =>
  service.deleteTransportExpense(getInvoiceActor(req), id(req)));

// ---------- Routes ----------
export const listRoutesController = handle(200, "Routes retrieved", (req) =>
  service.listRoutes(getInvoiceActor(req)));

export const createRouteController = handle(201, "Route added", (req) =>
  service.createRoute(getInvoiceActor(req), routeSchema.parse(req.body)));

export const updateRouteController = handle(200, "Route updated", (req) =>
  service.updateRoute(getInvoiceActor(req), id(req), updateRouteSchema.parse(req.body)));

// ---------- Student assignments ----------
export const listAssignmentsController = handle(200, "Transport students retrieved", (req) =>
  service.listAssignments(getInvoiceActor(req), assignmentQuerySchema.parse(req.query)));

export const searchStudentsController = handle(200, "Students retrieved", (req) =>
  service.searchStudents(getInvoiceActor(req), studentSearchSchema.parse(req.query).search));

export const assignStudentController = handle(200, "Student assigned to route", (req) =>
  service.assignStudent(getInvoiceActor(req), assignmentSchema.parse(req.body)));

export const unassignStudentController = handle(200, "Student removed from transport", (req) =>
  service.unassignStudent(getInvoiceActor(req), transportIdSchema.parse(req.params.studentId)));

// ---------- Receipt file ----------
export async function getFileController(req: Request, res: Response) {
  try {
    const file = await service.getTransportFile(getInvoiceActor(req), id(req));
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader("Cache-Control", "private, no-cache");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(file.fileName)}"`);
    return res.status(200).send(file.data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
