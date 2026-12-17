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
  salaryPaymentIdSchema,
  createSalaryPaymentSchema,
  salaryPaymentQuerySchema,
  pendingSalaryQuerySchema,
} from "../../validations/accountant/salary-payment.validation";

import * as service
  from "../../services/salary-payment.service";

// ==========================================
// 1. RECORD SALARY PAYMENT
// ==========================================

export async function createSalaryPaymentController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.createSalaryPayment(

        getInvoiceActor(req),

        createSalaryPaymentSchema.parse(
          req.body
        )
      );

    return sendSuccess(

      res,

      data.replayed ? 200 : 201,

      data.replayed

        ? "Salary payment already recorded"

        : "Salary payment recorded successfully",

      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. GET PENDING SALARIES
// ==========================================

export async function getPendingSalariesController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getPendingSalaries(

        getInvoiceActor(req),

        pendingSalaryQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Pending salaries retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. SALARY PAYMENT SUMMARY
// ==========================================

export async function getSalaryPaymentSummaryController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getSalaryPaymentSummary(

        getInvoiceActor(req),

        pendingSalaryQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Salary payment summary retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. SALARY PAYMENT HISTORY
// ==========================================

export async function getSalaryPaymentsController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getSalaryPayments(

        getInvoiceActor(req),

        salaryPaymentQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Salary payment history retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. GET SALARY PAYMENT DETAILS
// ==========================================

export async function getSalaryPaymentByIdController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getSalaryPaymentById(

        getInvoiceActor(req),

        salaryPaymentIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Salary payment details retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}