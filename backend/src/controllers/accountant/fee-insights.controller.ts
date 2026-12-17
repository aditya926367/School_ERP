import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";
import { sendSuccess, handleAcademicError } from "../../utils/academic-response";
import { getInvoiceActor } from "./student-fee-bill.controller";
import { getFeeStudents, getPayrollStaff } from "../../services/fee-options.service";
import {
  getFeeLogs,
  getFeeProjection,
  getReconciliationDays,
  saveBankAmount,
  clearBankAmount,
} from "../../services/fee-insights.service";
import {
  feeStudentQuerySchema,
  feeLogQuerySchema,
  feeProjectionQuerySchema,
  reconciliationRangeSchema,
  reconciliationDateSchema,
  saveBankAmountSchema,
} from "../../validations/accountant/fee-insights.validation";

// GET /api/accountant/fee-students
export async function getFeeStudentsController(req: Request, res: Response) {
  try {
    const data = await getFeeStudents(getSchoolId(req), feeStudentQuerySchema.parse(req.query));
    return sendSuccess(res, 200, "Students retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/accountant/payroll-staff
export async function getPayrollStaffController(req: Request, res: Response) {
  try {
    const data = await getPayrollStaff(getSchoolId(req));
    return sendSuccess(res, 200, "Staff retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/accountant/fee-logs
export async function getFeeLogsController(req: Request, res: Response) {
  try {
    const data = await getFeeLogs(getSchoolId(req), feeLogQuerySchema.parse(req.query));
    return sendSuccess(res, 200, "Fee logs retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/accountant/fee-projection
export async function getFeeProjectionController(req: Request, res: Response) {
  try {
    const data = await getFeeProjection(getSchoolId(req), feeProjectionQuerySchema.parse(req.query));
    return sendSuccess(res, 200, "Monthly projection retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/accountant/fee-reconciliations
export async function getReconciliationDaysController(req: Request, res: Response) {
  try {
    const data = await getReconciliationDays(getSchoolId(req), reconciliationRangeSchema.parse(req.query));
    return sendSuccess(res, 200, "Reconciliation retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PUT /api/accountant/fee-reconciliations/:date
export async function saveBankAmountController(req: Request, res: Response) {
  try {
    const data = await saveBankAmount(
      getInvoiceActor(req),
      reconciliationDateSchema.parse(req.params.date),
      saveBankAmountSchema.parse(req.body)
    );
    return sendSuccess(res, 200, "Bank amount saved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// DELETE /api/accountant/fee-reconciliations/:date
export async function clearBankAmountController(req: Request, res: Response) {
  try {
    const data = await clearBankAmount(getInvoiceActor(req), reconciliationDateSchema.parse(req.params.date));
    return sendSuccess(res, 200, "Bank amount cleared", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
