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
  reconciliationQuerySchema,
} from "../../validations/accountant/finance-report.validation";

import {
  getReconciliationIssues,
} from "../../services/finance-report.service";

// ==========================================
// GET FINANCIAL RECONCILIATION ISSUES
// ==========================================

export async function getReconciliationIssuesController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await getReconciliationIssues(
        getInvoiceActor(req),

        reconciliationQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Reconciliation report retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}