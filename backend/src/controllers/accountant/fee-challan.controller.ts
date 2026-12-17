import type {
  Request,
  Response,
} from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  invoiceIdSchema,
} from "../../validations/accountant/student-fee-bill.validation";

import {
  getInvoiceActor,
} from "./student-fee-bill.controller";

import {
  getFeeChallan,
} from "../../services/student-fee-bill.service";

// ==========================================
// ADMIN / ACCOUNTANT / STUDENT
// ==========================================

export async function getFeeChallanController(
  req: Request,
  res: Response
) {
  try {
    const data = await getFeeChallan(
      getInvoiceActor(req),

      invoiceIdSchema.parse(
        req.params.id
      )
    );

    return sendSuccess(
      res,
      200,
      "Fee challan retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// PARENT: CHILD FEE CHALLAN
// ==========================================

export async function getChildFeeChallanController(
  req: Request,
  res: Response
) {
  try {
    const data = await getFeeChallan(
      getInvoiceActor(req),

      invoiceIdSchema.parse(
        req.params.id
      ),

      invoiceIdSchema.parse(
        req.params.studentId
      )
    );

    return sendSuccess(
      res,
      200,
      "Child fee challan retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}