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
  payrollIdSchema,
  generatePayrollSchema,
  updatePayrollItemSchema,
  payrollQuerySchema,
  payrollItemsQuerySchema,
  cancelPayrollSchema,
} from "../../validations/accountant/payroll.validation";

import * as service from "../../services/payroll.service";

// ==========================================
// 1. GENERATE PAYROLL
// ==========================================

export async function generatePayrollController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.generatePayroll(
      getInvoiceActor(req),
      generatePayrollSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      201,
      "Payroll generated successfully",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. GET PAYROLL RUNS
// ==========================================

export async function getPayrollRunsController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.getPayrollRuns(
      getInvoiceActor(req),
      payrollQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Payroll records retrieved",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. GET PAYROLL DETAILS
// ==========================================

export async function getPayrollByIdController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.getPayrollById(
      getInvoiceActor(req),
      payrollIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Payroll details retrieved",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. GET PAYROLL ITEMS
// ==========================================

export async function getPayrollItemsController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.getPayrollItems(
      getInvoiceActor(req),

      payrollIdSchema.parse(
        req.params.id
      ),

      payrollItemsQuerySchema.parse(
        req.query
      )
    );

    return sendSuccess(
      res,
      200,
      "Payroll items retrieved",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. UPDATE PAYROLL ITEM
// ==========================================

export async function updatePayrollItemController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.updatePayrollItem(
      getInvoiceActor(req),

      payrollIdSchema.parse(
        req.params.id
      ),

      payrollIdSchema.parse(
        req.params.itemId
      ),

      updatePayrollItemSchema.parse(
        req.body
      )
    );

    return sendSuccess(
      res,
      200,
      "Payroll item reviewed successfully",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. SUBMIT PAYROLL
// ==========================================

export async function submitPayrollController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.submitPayroll(
      getInvoiceActor(req),
      payrollIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Payroll submitted successfully",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 7. APPROVE PAYROLL
// ==========================================

export async function approvePayrollController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.approvePayroll(
      getInvoiceActor(req),
      payrollIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Payroll approved successfully",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 8. CANCEL PAYROLL
// ==========================================

export async function cancelPayrollController(
  req: Request,
  res: Response
) {
  try {

    const body = cancelPayrollSchema.parse(
      req.body
    );

    const data = await service.cancelPayroll(
      getInvoiceActor(req),

      payrollIdSchema.parse(
        req.params.id
      ),

      body.reason
    );

    return sendSuccess(
      res,
      200,
      "Payroll cancelled successfully",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}