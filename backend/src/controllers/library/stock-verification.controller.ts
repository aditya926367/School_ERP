import type {
  Request,
  Response,
} from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getLibraryActor,
} from "./category.controller";

import {
  stockVerificationIdSchema,
  createStockVerificationSchema,
  verifyStockItemSchema,
  stockVerificationDecisionSchema,
  stockVerificationQuerySchema,
} from "../../validations/library/stock-verification.validation";

import * as service
  from "../../services/stock-verification.service";

// ==========================================
// 1. CREATE VERIFICATION
// ==========================================

export async function createStockVerificationController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.createStockVerification(

        getLibraryActor(req),

        createStockVerificationSchema.parse(
          req.body
        )
      );

    return sendSuccess(
      res,
      201,
      "Stock verification started",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. VERIFY COPY
// ==========================================

export async function verifyStockItemController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.verifyStockItem(

        getLibraryActor(req),

        stockVerificationIdSchema.parse(
          req.params.id
        ),

        verifyStockItemSchema.parse(
          req.body
        )
      );

    return sendSuccess(
      res,
      200,
      "Book copy verified",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. GET VERIFICATIONS
// ==========================================

export async function getStockVerificationsController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getStockVerifications(

        getLibraryActor(req),

        stockVerificationQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Stock verifications retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. GET VERIFICATION DETAILS
// ==========================================

export async function getStockVerificationByIdController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getStockVerificationById(

        getLibraryActor(req),

        stockVerificationIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Stock verification retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. GET VERIFICATION ITEMS
// ==========================================

export async function getStockVerificationItemsController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getStockVerificationItems(

        getLibraryActor(req),

        stockVerificationIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Verification items retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. SUBMIT VERIFICATION
// ==========================================

export async function submitStockVerificationController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.submitStockVerification(

        getLibraryActor(req),

        stockVerificationIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Stock verification submitted for approval",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 7. APPROVE VERIFICATION
// ==========================================

export async function approveStockVerificationController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.approveStockVerification(

        getLibraryActor(req),

        stockVerificationIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Stock verification approved and inventory updated",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 8. REJECT VERIFICATION
// ==========================================

export async function rejectStockVerificationController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.rejectStockVerification(

        getLibraryActor(req),

        stockVerificationIdSchema.parse(
          req.params.id
        ),

        stockVerificationDecisionSchema.parse(
          req.body
        )
      );

    return sendSuccess(
      res,
      200,
      "Stock verification reopened",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 9. CANCEL VERIFICATION
// ==========================================

export async function cancelStockVerificationController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.cancelStockVerification(

        getLibraryActor(req),

        stockVerificationIdSchema.parse(
          req.params.id
        ),

        stockVerificationDecisionSchema.parse(
          req.body
        )
      );

    return sendSuccess(
      res,
      200,
      "Stock verification cancelled",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}