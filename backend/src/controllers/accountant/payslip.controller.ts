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
  payslipIdSchema,
  payslipQuerySchema,
  personalPayslipQuerySchema,
} from "../../validations/accountant/payslip.validation";

import * as service
  from "../../services/payslip.service";

// ==========================================
// 1. GET ALL PAYSLIPS
// ==========================================

export async function getPayslipsController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getPayslips(

      getInvoiceActor(req),

      payslipQuerySchema.parse(
        req.query
      )
    );

    return sendSuccess(
      res,
      200,
      "Payslips retrieved successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. GET PAYSLIP DETAILS
// ==========================================

export async function getPayslipByIdController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getPayslipById(

        getInvoiceActor(req),

        payslipIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Payslip retrieved successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. GET PERSONAL PAYSLIPS
// ==========================================

export async function getMyPayslipsController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getMyPayslips(

        getInvoiceActor(req),

        personalPayslipQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Personal payslips retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. GET PERSONAL PAYSLIP DETAILS
// ==========================================

export async function getMyPayslipByIdController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getMyPayslipById(

        getInvoiceActor(req),

        payslipIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Personal payslip retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}