import type {
  Request,
  Response,
} from "express";

import { getSchoolId } from "../../utils/tenant";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  StudentError,
} from "../../services/student.service";

import type {
  FinanceActor,
} from "../../services/fee-assignment.service";

import {
  receiptIdSchema,
  paymentHistoryQuerySchema,
  personalPaymentHistorySchema,
} from "../../validations/accountant/receipt.validation";

import * as service
  from "../../services/receipt.service";

// ==========================================
// AUTHENTICATED ACTOR
// ==========================================

function getActor(
  req: Request
): FinanceActor {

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
// 1. GET PAYMENT HISTORY
// ==========================================

export async function getPaymentHistoryController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getPaymentHistory(
        getActor(req),

        paymentHistoryQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Payment history retrieved",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. COLLECTION SUMMARY
// ==========================================

export async function getCollectionSummaryController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getCollectionSummary(
        getActor(req),

        paymentHistoryQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Collection summary retrieved",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. GET FEE RECEIPT
// ==========================================

export async function getReceiptController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getReceipt(
        getActor(req),

        receiptIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Fee receipt retrieved",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. STUDENT PAYMENT HISTORY
// ==========================================

export async function getMyPaymentHistoryController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getPersonalPaymentHistory(
        getActor(req),

        personalPaymentHistorySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Student payment history retrieved",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. STUDENT RECEIPT
// ==========================================

export async function getMyReceiptController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getPersonalReceipt(
        getActor(req),

        receiptIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Student receipt retrieved",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. PARENT: CHILD PAYMENT HISTORY
// ==========================================

export async function getChildPaymentHistoryController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getPersonalPaymentHistory(
        getActor(req),

        personalPaymentHistorySchema.parse(
          req.query
        ),

        receiptIdSchema.parse(
          req.params.studentId
        )
      );

    return sendSuccess(
      res,
      200,
      "Child payment history retrieved",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 7. PARENT: CHILD RECEIPT
// ==========================================

export async function getChildReceiptController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getPersonalReceipt(
        getActor(req),

        receiptIdSchema.parse(
          req.params.id
        ),

        receiptIdSchema.parse(
          req.params.studentId
        )
      );

    return sendSuccess(
      res,
      200,
      "Child fee receipt retrieved",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}