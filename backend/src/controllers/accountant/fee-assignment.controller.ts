import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import { StudentError } from "../../services/student.service";

import {
  feeAssignmentIdSchema,
  createFeeAssignmentSchema,
  bulkFeeAssignmentSchema,
  feeAssignmentQuerySchema,
  createDiscountSchema,
  discountDecisionSchema,
} from "../../validations/accountant/fee-assignment.validation";

import * as service from "../../services/fee-assignment.service";

// ==========================================
// AUTHENTICATED FINANCE ACTOR
// ==========================================

function getActor(
  req: Request
): service.FinanceActor {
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
// 1. CREATE INDIVIDUAL ASSIGNMENT
// ==========================================

export async function createFeeAssignmentController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createFeeAssignment(
      getActor(req),

      createFeeAssignmentSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      201,
      "Student fees assigned successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. BULK ASSIGNMENT
// ==========================================

export async function bulkFeeAssignmentController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.bulkFeeAssignment(
      getActor(req),

      bulkFeeAssignmentSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      201,
      "Bulk fee assignment successful",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. GET ASSIGNMENTS
// ==========================================

export async function getFeeAssignmentsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getFeeAssignments(
      getActor(req),

      feeAssignmentQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Fee assignments retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. GET ASSIGNMENT BY ID
// ==========================================

export async function getFeeAssignmentByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getFeeAssignmentById(
      getActor(req),

      feeAssignmentIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Fee assignment retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. REQUEST DISCOUNT
// ==========================================

export async function createDiscountController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createDiscount(
      getActor(req),

      feeAssignmentIdSchema.parse(req.params.id),

      createDiscountSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      201,
      "Discount request created",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. APPROVE OR REJECT DISCOUNT
// ==========================================

export async function decideDiscountController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.decideDiscount(
      getActor(req),

      feeAssignmentIdSchema.parse(
        req.params.discountId
      ),

      discountDecisionSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      "Discount decision saved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 7. CANCEL DISCOUNT REQUEST
// ==========================================

export async function cancelDiscountController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.cancelDiscount(
      getActor(req),

      feeAssignmentIdSchema.parse(
        req.params.discountId
      )
    );

    return sendSuccess(
      res,
      200,
      "Discount request cancelled",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}