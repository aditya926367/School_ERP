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
} from "../accountant/student-fee-bill.controller";

import {
  financeReportQuerySchema,
  cashReportQuerySchema,
} from "../../validations/accountant/finance-report.validation";

import * as service
  from "../../services/finance-report.service";

// ==========================================
// 1. FINANCE DASHBOARD SUMMARY
// ==========================================

export async function getFinanceSummaryController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getFinanceSummary(
        getInvoiceActor(req),

        financeReportQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Finance summary retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. DAILY COLLECTION REPORT
// ==========================================

export async function getDailyCollectionReportController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getDailyCollectionReport(
        getInvoiceActor(req),

        cashReportQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Daily collection report retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. PAYMENT MODE REPORT
// ==========================================

export async function getPaymentModeReportController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getPaymentModeReport(
        getInvoiceActor(req),

        cashReportQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Payment mode report retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. CLASS-WISE FINANCIAL REPORT
// ==========================================

export async function getClassWiseFinanceReportController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getClassWiseFinanceReport(
        getInvoiceActor(req),

        financeReportQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Class-wise finance report retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. FINANCIAL SUMMARY
// ==========================================

export async function getFinancialSummaryController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getFinancialSummary(
        getInvoiceActor(req),

        cashReportQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Financial summary retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}