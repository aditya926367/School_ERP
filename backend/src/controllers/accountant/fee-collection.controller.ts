

import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import { StudentError } from "../../services/student.service";

import type { FinanceActor } from "../../services/fee-assignment.service";

import {
  paymentIdSchema,
  collectPaymentSchema,
  outstandingInvoiceQuerySchema,
} from "../../validations/accountant/fee-collection.validation";

import * as service from "../../services/fee-collection.service";

// ==========================================
// AUTHENTICATED FINANCE ACTOR
// ==========================================

function getActor(req: Request): FinanceActor {
  if (!req.user?.userId) {
    throw new StudentError(
      401,
      "Authentication required"
    );
  }

  return {
    schoolId: getSchoolId(req),
    userId: req.user.userId,
    roles: req.user.roles,
  };
}

// ==========================================
// 1. COLLECT PAYMENT
// ==========================================

export async function collectPaymentController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.collectPayment(
      getActor(req),
      collectPaymentSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      data.replayed ? 200 : 201,
      data.replayed
        ? "Payment was already recorded"
        : "Payment collected successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. GET OUTSTANDING INVOICES
// ==========================================

export async function getOutstandingInvoicesController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getOutstandingInvoices(
      getActor(req),
      paymentIdSchema.parse(req.params.studentId),
      outstandingInvoiceQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Outstanding invoices retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. GET PAYMENT DETAILS
// ==========================================

export async function getPaymentByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getPaymentById(
      getActor(req),
      paymentIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Payment details retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}