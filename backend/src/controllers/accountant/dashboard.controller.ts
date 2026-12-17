import type {
  Request,
  Response,
} from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getInvoiceActor,
} from "./student-fee-bill.controller";

import {
  accountantDashboardQuerySchema,
} from "../../validations/accountant/accountant-dashboard.validation";

import {
  getAccountantDashboard,
} from "../../services/accountant-dashboard.service";

// ==========================================
// ACCOUNTANT DASHBOARD
// ==========================================

export async function getAccountantDashboardController(
  req: Request,
  res: Response
) {

  try {

    const actor =
      getInvoiceActor(req);

    const filters =
      accountantDashboardQuerySchema.parse(
        req.query
      );

    const data =
      await getAccountantDashboard(
        actor,
        filters
      );

    return sendSuccess(
      res,
      200,
      "Accountant dashboard retrieved successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(
      res,
      error
    );
  }
}